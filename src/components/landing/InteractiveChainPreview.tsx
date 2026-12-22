'use client';

import React, { useMemo, useState, useId } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DEFAULT_ASSETS, PRIORITY_ASSET_ORDER } from '@/lib/assets';
import { AssetIcon } from '@/components/ui/AssetIcon';
import { payoutAtPrice } from '@/lib/api/payouts';
import {
  fmtMultiple,
  fmtPrice,
  fmtStrike,
  fmtUsd,
  fmtUsdcPrecise,
} from '@/lib/format';
import type { Option } from '@/types';

interface InteractiveChainPreviewProps {
  options: Option[];
  marketData: Record<string, number>;
}

export function InteractiveChainPreview({
  options,
  marketData,
}: InteractiveChainPreviewProps) {
  const uid = useId().replace(/:/g, '');
  const [asset, setAsset] = useState<string>('BTC');
  const [selectedSig, setSelectedSig] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const previewAssets = useMemo(() => {
    const activeSet = new Set<string>();
    for (const o of options) {
      if (o.side === 'BUY') activeSet.add(o.asset);
    }
    if (activeSet.size === 0) {
      return [...DEFAULT_ASSETS];
    }
    const priority = PRIORITY_ASSET_ORDER as readonly string[];
    return Array.from(activeSet).sort((a, b) => {
      const ai = priority.indexOf(a);
      const bi = priority.indexOf(b);
      if (ai !== -1 && bi !== -1) return ai - bi;
      if (ai !== -1) return -1;
      if (bi !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [options]);

  const activeAsset = previewAssets.includes(asset) ? asset : previewAssets[0] ?? 'BTC';
  const spot = marketData[activeAsset] || (activeAsset === 'ETH' ? 1480 : 45000);

  const assetBuyOptions = useMemo(() => {
    return options.filter((o) => o.asset === activeAsset && o.side === 'BUY');
  }, [options, activeAsset]);

  const assetVanillas = useMemo(() => {
    return assetBuyOptions
      .filter((o) => o.structure === 'Vanilla')
      .sort((a, b) => b.strike - a.strike);
  }, [assetBuyOptions]);

  const fallbackMulti = useMemo(() => {
    if (assetVanillas.length > 0) return [];
    return assetBuyOptions
      .sort((a, b) => (a.strikes[0] ?? a.strike) - (b.strikes[0] ?? b.strike))
      .slice(0, 6);
  }, [assetBuyOptions, assetVanillas.length]);

  const ladderRows = useMemo(() => {
    const byStrike = new Map<number, { strike: number; call?: Option; put?: Option }>();
    for (const o of assetVanillas) {
      const row = byStrike.get(o.strike) ?? { strike: o.strike };
      if (o.type === 'CALL') row.call = o;
      else row.put = o;
      byStrike.set(o.strike, row);
    }
    const sorted = Array.from(byStrike.values()).sort((a, b) => b.strike - a.strike);
    const above = sorted.filter((r) => r.strike >= spot).slice(-3);
    const below = sorted.filter((r) => r.strike < spot).slice(0, 3);
    return { above, below };
  }, [assetVanillas, spot]);

  const activeOption = useMemo(() => {
    if (selectedSig) {
      const found = assetBuyOptions.find((o) => o.raw.signature === selectedSig);
      if (found) return found;
    }
    return (
      assetVanillas.find((o) => o.type === 'CALL' && o.strike >= spot) ??
      assetVanillas[0] ??
      assetBuyOptions[0] ??
      null
    );
  }, [assetBuyOptions, assetVanillas, selectedSig, spot]);

  const stake = 25;
  const contracts =
    activeOption && activeOption.pricePerContract > 0
      ? stake / activeOption.pricePerContract
      : 0;

  // Build payoff preview curve for activeOption
  const curve = useMemo(() => {
    if (!activeOption) return null;
    const lo = Math.min(spot, activeOption.strike) * 0.92;
    const hi = Math.max(spot, activeOption.strike) * 1.08;
    const W = 440;
    const H = 150;
    const padL = 36;
    const padR = 12;
    const padT = 14;
    const padB = 20;

    const pts = Array.from({ length: 70 }, (_, i) => {
      const p = lo + ((hi - lo) * i) / 69;
      const pnl =
        payoutAtPrice(
          activeOption.raw.order.strikes,
          activeOption.type === 'CALL',
          contracts,
          p
        ) - stake;
      return { p, pnl };
    });

    const maxY = Math.max(...pts.map((d) => d.pnl), stake);
    const minY = Math.min(-stake, -maxY * 0.28);
    const spanY = maxY - minY || 1;
    const toX = (p: number) => padL + ((p - lo) / (hi - lo)) * (W - padL - padR);
    const toY = (v: number) => padT + (1 - (v - minY) / spanY) * (H - padT - padB);
    const zY = toY(0);

    const line = pts
      .map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(d.p).toFixed(1)} ${toY(d.pnl).toFixed(1)}`)
      .join(' ');
    const area = `${line} L${toX(hi).toFixed(1)} ${zY.toFixed(1)} L${toX(lo).toFixed(1)} ${zY.toFixed(1)} Z`;

    return { W, H, padL, padR, padT, padB, lo, hi, maxY, zY, line, area, beX: toX(activeOption.breakEven) };
  }, [activeOption, spot, contracts]);

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 3.5, ry: nx * 4.5 });
  };

  return (
    <div
      onMouseMove={handlePointerMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="sx-perspective"
    >
      <div
        className="sx-card overflow-hidden transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
          boxShadow: 'var(--elevated-shadow)',
        }}
      >
        {/* Console Window Chrome */}
        <div className="min-h-[44px] py-2 px-3 sm:px-4 border-b border-[var(--line)] bg-[var(--surface-2)]/65 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline-block w-2.5 h-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] shrink-0" />
            <span className="hidden sm:inline-block w-2.5 h-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] shrink-0" />
            <span className="hidden sm:inline-block w-2.5 h-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] shrink-0" />
            <span className="sm:ml-2 sx-mono text-[10.5px] sm:text-[11px] text-[var(--ink-3)] truncate">
              Options Chain Preview · Base Mainnet
            </span>
          </div>

          {/* Live Asset Switcher inside Console */}
          <div className="flex items-center gap-1 overflow-x-auto sx-no-scrollbar max-w-full">
            {previewAssets.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setAsset(a);
                  setSelectedSig(null);
                }}
                className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1 rounded-[5px] text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                  activeAsset === a
                    ? 'bg-[var(--surface)] border border-[var(--accent)] text-[var(--ink)]'
                    : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <AssetIcon asset={a} size={13} />
                <span>{a}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Interactive Chain + Live Payoff */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] divide-y lg:divide-y-0 lg:divide-x divide-[var(--line)] bg-[var(--surface)]">
          {/* Left: Clickable Options Chain Strike Ladder */}
          <div className="p-3.5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <span className="sx-eyebrow">Click Any Contract Cell</span>
                <div className="text-[15px] font-semibold text-[var(--ink)] mt-0.5">
                  {activeAsset} Options Chain
                </div>
              </div>
              <span className="sx-mono text-[11px] text-[var(--positive-ink)] inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive)]" />
                Spot ${fmtPrice(spot)}
              </span>
            </div>

            {ladderRows.above.length === 0 &&
            ladderRows.below.length === 0 &&
            fallbackMulti.length === 0 ? (
              <div className="py-12 text-center sx-mono text-[12px] text-[var(--ink-3)]">
                Syncing live {activeAsset} OptionBook strikes...
              </div>
            ) : ladderRows.above.length === 0 && ladderRows.below.length === 0 ? (
              <div className="space-y-1.5">
                {fallbackMulti.map((opt) => {
                  const sel = activeOption?.raw.signature === opt.raw.signature;
                  return (
                    <button
                      key={opt.raw.signature}
                      type="button"
                      onClick={() => setSelectedSig(opt.raw.signature)}
                      className={`w-full px-3 py-2 rounded-[6px] border flex items-center justify-between gap-2 text-left cursor-pointer ${
                        sel
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold'
                          : 'bg-[var(--surface-2)]/60 border-[var(--line)] text-[var(--ink)] hover:border-[var(--line-strong)]'
                      }`}
                    >
                      <span className="sx-mono text-[11.5px] truncate">
                        {opt.structure} · {opt.type} ${fmtStrike(opt.strike)}
                      </span>
                      <span className="sx-mono text-[11px] shrink-0">
                        {fmtUsdcPrecise(opt.pricePerContract)} · {fmtMultiple(opt.maxPayoutMultiple)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-[1fr_72px_1fr] sm:grid-cols-[1fr_84px_1fr] items-center gap-1.5 sm:gap-2 px-0.5 sm:px-1 pb-1.5 sx-eyebrow text-[9.5px]">
                  <span className="text-[var(--positive-ink)]">Calls ▲</span>
                  <span className="text-center">Strike</span>
                  <span className="text-right text-[var(--negative-ink)]">▼ Puts</span>
                </div>

                {[...ladderRows.above, { strike: -1 }, ...ladderRows.below].map((row, i) => {
                  if (row.strike === -1) {
                    return (
                      <div key="spot-divider" className="my-1.5 flex items-center gap-2">
                        <div className="flex-1 h-px bg-[var(--accent)]/35" />
                        <span className="px-2 py-0.5 rounded-[4px] bg-[var(--accent-soft)] border border-[var(--accent-border)] sx-mono text-[10px] font-semibold text-[var(--accent-text)]">
                          {activeAsset} now ${fmtStrike(spot)}
                        </span>
                        <div className="flex-1 h-px bg-[var(--accent)]/35" />
                      </div>
                    );
                  }

                  const r = row as { strike: number; call?: Option; put?: Option };
                  const callSel = r.call && activeOption?.raw.signature === r.call.raw.signature;
                  const putSel = r.put && activeOption?.raw.signature === r.put.raw.signature;

                  return (
                    <div
                      key={`${r.strike}-${i}`}
                      className="grid grid-cols-[1fr_72px_1fr] sm:grid-cols-[1fr_84px_1fr] items-center gap-1.5 sm:gap-2 py-1"
                    >
                      <div className="min-w-0">
                        {r.call ? (
                          <button
                            type="button"
                            onClick={() => setSelectedSig(r.call!.raw.signature)}
                            className={`w-full px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-[5px] border flex items-center justify-between gap-1 transition-all cursor-pointer ${
                              callSel
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold'
                                : 'bg-[var(--positive-soft)] border-[var(--positive-border)] text-[var(--positive-ink)] hover:brightness-95'
                            }`}
                          >
                            <span className="sx-mono text-[11px] truncate">
                              {fmtUsdcPrecise(r.call.pricePerContract)}
                            </span>
                            <span className="sx-mono text-[10px] opacity-80 shrink-0">
                              {Math.round(r.call.leverage)}×
                            </span>
                          </button>
                        ) : (
                          <div className="h-8 sm:h-7 flex items-center justify-center sx-mono text-[11px] text-[var(--ink-3)]/40">
                            —
                          </div>
                        )}
                      </div>

                      <div className="text-center sx-mono text-[11px] sm:text-[11.5px] font-semibold text-[var(--ink)]">
                        ${fmtStrike(r.strike)}
                      </div>

                      <div className="min-w-0">
                        {r.put ? (
                          <button
                            type="button"
                            onClick={() => setSelectedSig(r.put!.raw.signature)}
                            className={`w-full px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-[5px] border flex items-center justify-between gap-1 transition-all cursor-pointer ${
                              putSel
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold'
                                : 'bg-[var(--negative-soft)] border-[var(--negative-border)] text-[var(--negative-ink)] hover:brightness-95'
                            }`}
                          >
                            <span className="sx-mono text-[11px] truncate">
                              {fmtUsdcPrecise(r.put.pricePerContract)}
                            </span>
                            <span className="sx-mono text-[10px] opacity-80 shrink-0">
                              {Math.round(r.put.leverage)}×
                            </span>
                          </button>
                        ) : (
                          <div className="h-8 sm:h-7 flex items-center justify-center sx-mono text-[11px] text-[var(--ink-3)]/40">
                            —
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Live Reacting Payoff & Order Preview */}
          <div className="p-3.5 sm:p-6 sx-cross-grid flex flex-col justify-between gap-4">
            {activeOption && curve ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="sx-eyebrow">Selected Contract Preview ($25 Stake)</span>
                    <div className="text-[16px] font-semibold text-[var(--ink)] mt-0.5">
                      {activeOption.type === 'CALL' ? '▲' : '▼'} {activeOption.asset}{' '}
                      {activeOption.type} ${fmtStrike(activeOption.strike)}
                    </div>
                  </div>
                  <span className="sx-mono text-[11px] px-2 py-0.5 rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold">
                    {Math.round(activeOption.leverage)}× Leverage
                  </span>
                </div>

                <svg viewBox={`0 0 ${curve.W} ${curve.H}`} className="w-full h-auto">
                  <defs>
                    <pattern
                      id={`preview-dots-${uid}`}
                      width="5"
                      height="5"
                      patternUnits="userSpaceOnUse"
                    >
                      <circle cx="1.5" cy="1.5" r="1" fill="#00c85a" fillOpacity="0.45" />
                    </pattern>
                    <clipPath id={`p-pos-${uid}`}>
                      <rect x={curve.padL} y={0} width={curve.W - curve.padL - curve.padR} height={Math.max(0, curve.zY)} />
                    </clipPath>
                  </defs>
                  <line
                    x1={curve.padL}
                    y1={curve.zY}
                    x2={curve.W - curve.padR}
                    y2={curve.zY}
                    stroke="var(--line-strong)"
                    strokeDasharray="3 3"
                  />
                  <path d={curve.area} fill={`url(#preview-dots-${uid})`} clipPath={`url(#p-pos-${uid})`} />
                  <path d={curve.line} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
                  <circle
                    cx={Math.max(curve.padL, Math.min(curve.W - curve.padR, curve.beX))}
                    cy={curve.zY}
                    r="4"
                    fill="var(--surface)"
                    stroke="var(--positive)"
                    strokeWidth="2"
                  />
                  <text
                    x={curve.padL - 5}
                    y={curve.padT + 4}
                    fill="var(--positive-ink)"
                    fontSize="9.5"
                    fontFamily="var(--font-geist-mono), monospace"
                    textAnchor="end"
                  >
                    +{fmtUsd(curve.maxY, 0)}
                  </text>
                  <text
                    x={curve.padL - 5}
                    y={curve.H - curve.padB}
                    fill="var(--negative-ink)"
                    fontSize="9.5"
                    fontFamily="var(--font-geist-mono), monospace"
                    textAnchor="end"
                  >
                    -$25
                  </text>
                </svg>

                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-[11.5px] p-2.5 rounded-[7px] border border-[var(--line)] bg-[var(--surface)]">
                    <div>
                      <div className="sx-eyebrow text-[9px]">Cost</div>
                      <div className="sx-mono font-semibold text-[var(--ink)]">
                        {fmtUsdcPrecise(activeOption.pricePerContract)}
                      </div>
                    </div>
                    <div>
                      <div className="sx-eyebrow text-[9px]">Breakeven</div>
                      <div className="sx-mono font-semibold text-[var(--ink)]">
                        ${fmtStrike(activeOption.breakEven)}
                      </div>
                    </div>
                    <div>
                      <div className="sx-eyebrow text-[9px]">Expiry</div>
                      <div className="sx-mono font-semibold text-[var(--ink)]">
                        {activeOption.expiry}
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/trade?asset=${activeOption.asset}&signature=${encodeURIComponent(
                      activeOption.raw.signature
                    )}`}
                    className="sx-btn-accent w-full h-10"
                  >
                    <span>Load Contract in Terminal</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </>
            ) : (
              <div className="py-12 text-center sx-mono text-[12px] text-[var(--ink-3)]">
                Select any strike from the chain on the left to inspect its payoff.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
