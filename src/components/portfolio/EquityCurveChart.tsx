'use client';

import React, { useMemo, useState, useId } from 'react';
import type { EquityPoint } from '@/hooks/useEnrichedPositions';
import { fmtSignedUsd, fmtUsd } from '@/lib/format';

type RangeKey = '7D' | '30D' | 'ALL';

interface EquityCurveChartProps {
  series: EquityPoint[];
}

export function EquityCurveChart({ series }: EquityCurveChartProps) {
  const uid = useId().replace(/:/g, '');
  const [range, setRange] = useState<RangeKey>('ALL');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [nowSec] = useState<number>(() => Math.floor(Date.now() / 1000));

  const filtered = useMemo(() => {
    if (range === 'ALL') return series;
    const cutoffSec = nowSec - (range === '7D' ? 7 : 30) * 86400;
    const pts = series.filter((p) => p.timestamp >= cutoffSec);
    const rebased: EquityPoint[] = [];
    let running = 0;
    for (const p of pts) {
      running += p.tradePnl;
      rebased.push({ ...p, cumulativePnl: running });
    }
    return rebased;
  }, [series, range, nowSec]);

  const plotted = useMemo(() => {
    if (filtered.length === 0) return [];
    // Prefix a $0 starting baseline so single-trade histories still draw a clean curve
    return [
      {
        timestamp: filtered[0].timestamp - 3600,
        label: 'Start',
        cumulativePnl: 0,
        tradePnl: 0,
        asset: '',
      },
      ...filtered,
    ];
  }, [filtered]);

  const W = 760;
  const H = 220;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 26;

  const latest = plotted.length > 0 ? plotted[plotted.length - 1] : null;
  const hovered = hoverIdx !== null && plotted[hoverIdx] ? plotted[hoverIdx] : latest;

  const { minVal, maxVal, linePath, areaPath, zeroY, coords } = useMemo(() => {
    if (plotted.length < 2) {
      return {
        minVal: -10,
        maxVal: 10,
        linePath: '',
        areaPath: '',
        zeroY: H / 2,
        coords: [] as { x: number; y: number }[],
      };
    }

    const vals = plotted.map((p) => p.cumulativePnl);
    const min = Math.min(...vals, 0);
    const max = Math.max(...vals, 0);
    const pad = Math.max((max - min) * 0.14, 1);
    const lo = min - pad;
    const hi = max + pad;
    const span = hi - lo || 1;

    const getX = (i: number) =>
      padL + (i / (plotted.length - 1)) * (W - padL - padR);
    const getY = (v: number) =>
      padT + (1 - (v - lo) / span) * (H - padT - padB);

    const pts = plotted.map((p, i) => ({ x: getX(i), y: getY(p.cumulativePnl) }));
    const zY = getY(0);

    const line = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L${pts[pts.length - 1].x.toFixed(1)} ${zY.toFixed(1)} L${pts[0].x.toFixed(1)} ${zY.toFixed(1)} Z`;

    return {
      minVal: lo,
      maxVal: hi,
      linePath: line,
      areaPath: area,
      zeroY: zY,
      coords: pts,
    };
  }, [plotted]);

  const isPositiveNet = (hovered?.cumulativePnl ?? 0) >= 0;

  return (
    <div className="sx-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
            <span className="sx-eyebrow text-[10.5px]">Cumulative Settled PnL</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span
              className={`sx-display sx-mono text-[24px] sm:text-[28px] font-semibold ${
                hovered
                  ? isPositiveNet
                    ? 'text-[var(--positive-ink)]'
                    : 'text-[var(--negative-ink)]'
                  : 'text-[var(--ink)]'
              }`}
            >
              {hovered ? fmtSignedUsd(hovered.cumulativePnl) : '$0.00'}
            </span>
            {hovered && hovered.asset && (
              <span className="sx-mono text-[11.5px] text-[var(--ink-3)]">
                {hovered.label} · {hovered.asset} ({fmtSignedUsd(hovered.tradePnl)})
              </span>
            )}
          </div>
        </div>

        <div className="sx-segmented">
          {(['7D', '30D', 'ALL'] as RangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              data-active={range === key}
              onClick={() => {
                setRange(key);
                setHoverIdx(null);
              }}
              className="sx-segmented-item sx-mono text-[11px] px-2.5"
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {plotted.length < 2 ? (
        <div className="h-[200px] rounded-[8px] border border-dashed border-[var(--line)] sx-cross-grid flex flex-col items-center justify-center text-center px-4">
          <span className="sx-eyebrow mb-1">No Settled Curve Yet</span>
          <p className="text-[12.5px] text-[var(--ink-3)] max-w-sm">
            Your cumulative PnL curve populates automatically once your Base options settle.
          </p>
        </div>
      ) : (
        <div className="rounded-[8px] border border-[var(--line)] bg-[var(--bg)] sx-cross-grid p-2 overflow-hidden">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto select-none"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              {/* Signature Bayer Halftone Dot-Matrix Area Fill */}
              <pattern
                id={`sx-halftone-pos-${uid}`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="2" cy="2" r="1.15" fill="#306aff" fillOpacity="0.34" />
              </pattern>
              <pattern
                id={`sx-halftone-neg-${uid}`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="2" cy="2" r="1.05" fill="#ff354c" fillOpacity="0.28" />
              </pattern>

              <clipPath id={`eq-pos-${uid}`}>
                <rect x={padL} y={padT} width={W - padL - padR} height={Math.max(0, zeroY - padT)} />
              </clipPath>
              <clipPath id={`eq-neg-${uid}`}>
                <rect
                  x={padL}
                  y={zeroY}
                  width={W - padL - padR}
                  height={Math.max(0, H - padB - zeroY)}
                />
              </clipPath>
            </defs>

            {/* Horizontal grid ticks */}
            <line
              x1={padL}
              y1={zeroY}
              x2={W - padR}
              y2={zeroY}
              stroke="var(--line-strong)"
              strokeDasharray="4 4"
              strokeWidth="1"
            />

            {/* Halftone area fills */}
            <path
              d={areaPath}
              fill={`url(#sx-halftone-pos-${uid})`}
              clipPath={`url(#eq-pos-${uid})`}
            />
            <path
              d={areaPath}
              fill={`url(#sx-halftone-neg-${uid})`}
              clipPath={`url(#eq-neg-${uid})`}
            />

            {/* Equity line */}
            <path
              d={linePath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Interactive Hover Vertical & Point */}
            {hoverIdx !== null && coords[hoverIdx] && (
              <>
                <line
                  x1={coords[hoverIdx].x}
                  y1={padT}
                  x2={coords[hoverIdx].x}
                  y2={H - padB}
                  stroke="var(--accent)"
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={coords[hoverIdx].x}
                  cy={coords[hoverIdx].y}
                  r="4.5"
                  fill="var(--accent)"
                  stroke="var(--surface)"
                  strokeWidth="2"
                />
              </>
            )}

            {/* Invisible hit columns for smooth hover scrubbing */}
            {coords.map((pt, i) => {
              const colW = (W - padL - padR) / coords.length;
              return (
                <rect
                  key={i}
                  x={pt.x - colW / 2}
                  y={padT}
                  width={colW}
                  height={H - padT - padB}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                  onTouchStart={() => setHoverIdx(i)}
                  className="cursor-crosshair"
                />
              );
            })}

            {/* Y-axis labels */}
            <text
              x={padL - 8}
              y={padT + 4}
              fill="var(--ink-3)"
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              textAnchor="end"
            >
              {fmtUsd(maxVal, 0)}
            </text>
            <text
              x={padL - 8}
              y={zeroY + 3}
              fill="var(--ink-2)"
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              textAnchor="end"
            >
              $0
            </text>
            <text
              x={padL - 8}
              y={H - padB}
              fill="var(--ink-3)"
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              textAnchor="end"
            >
              {fmtUsd(minVal, 0)}
            </text>

            {/* X-axis start / end labels */}
            <text
              x={padL}
              y={H - 6}
              fill="var(--ink-3)"
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {plotted[1]?.label ?? ''}
            </text>
            <text
              x={W - padR}
              y={H - 6}
              fill="var(--ink-3)"
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              textAnchor="end"
            >
              {plotted[plotted.length - 1]?.label ?? ''}
            </text>
          </svg>
        </div>
      )}
    </div>
  );
}
