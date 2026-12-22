'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  createChart,
  CandlestickSeries,
  ColorType,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type IPriceLine,
  type Time,
} from 'lightweight-charts';
import { useTheme } from '@/context/ThemeContext';
import { useCandles } from '@/hooks/useQuotes';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { fmtPrice, fmtStrike, formatExpiryTabTitle } from '@/lib/format';
import type { CandleInterval, Option } from '@/types';

const INTERVALS: CandleInterval[] = ['1m', '5m', '15m', '30m', '1h'];

interface CandlestickChartProps {
  asset: string;
  spotPrice: number;
  interval: CandleInterval;
  onIntervalChange: (interval: CandleInterval) => void;
  selectedOption: Option | null;
  expiryTimestamp: number | null;
}

interface ProfitBandCoords {
  top: number;
  height: number;
  label: string;
  isRange: boolean;
}

export function CandlestickChart({
  asset,
  spotPrice,
  interval,
  onIntervalChange,
  selectedOption,
  expiryTimestamp,
}: CandlestickChartProps) {
  const { theme } = useTheme();
  const { data: candlePayload, isLoading } = useCandles(asset, interval);

  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);

  const [profitBand, setProfitBand] = useState<ProfitBandCoords | null>(null);

  const candles = useMemo(() => candlePayload?.candles ?? [], [candlePayload]);
  const latestCandlePrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
  const displaySpot = spotPrice > 0 ? spotPrice : latestCandlePrice;

  const computeProfitBand = useCallback(() => {
    const series = seriesRef.current;
    const container = containerRef.current;
    if (!series || !container || !selectedOption) {
      setProfitBand(null);
      return;
    }

    const h = container.clientHeight;
    if (h <= 0) {
      setProfitBand(null);
      return;
    }

    const sortedStrikes = [...selectedOption.strikes].sort((a, b) => a - b);
    const isCall = selectedOption.type === 'CALL';

    if (sortedStrikes.length === 1) {
      const y = series.priceToCoordinate(sortedStrikes[0]);
      if (y === null) {
        setProfitBand(null);
        return;
      }
      if (isCall) {
        const clamped = Math.max(0, Math.min(h, y));
        setProfitBand({
          top: 0,
          height: clamped,
          label: `▲ Profit above $${fmtStrike(sortedStrikes[0])}`,
          isRange: false,
        });
      } else {
        const clamped = Math.max(0, Math.min(h, y));
        setProfitBand({
          top: clamped,
          height: Math.max(0, h - clamped),
          label: `▼ Profit below $${fmtStrike(sortedStrikes[0])}`,
          isRange: false,
        });
      }
      return;
    }

    // Spread (2), Butterfly (3), or Condor (4) — highlight zone between outer profitable boundaries
    const lo = sortedStrikes[0];
    const hi = sortedStrikes[sortedStrikes.length - 1];
    const yHi = series.priceToCoordinate(hi);
    const yLo = series.priceToCoordinate(lo);
    if (yHi === null || yLo === null) {
      setProfitBand(null);
      return;
    }

    const top = Math.max(0, Math.min(yHi, yLo));
    const bottom = Math.min(h, Math.max(yHi, yLo));
    setProfitBand({
      top,
      height: Math.max(4, bottom - top),
      label:
        sortedStrikes.length >= 3
          ? `Zone $${fmtStrike(lo)} – $${fmtStrike(hi)}`
          : isCall
            ? `▲ Spread $${fmtStrike(lo)} → $${fmtStrike(hi)}`
            : `▼ Spread $${fmtStrike(hi)} → $${fmtStrike(lo)}`,
      isRange: sortedStrikes.length >= 3,
    });
  }, [selectedOption]);

  // Create chart instance once per container mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isDark = theme === 'dark';
    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: isDark ? '#74747c' : '#8a8a92',
        fontFamily: 'var(--font-geist-mono), ui-monospace, monospace',
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(17,17,20,0.05)' },
        horzLines: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(17,17,20,0.05)' },
      },
      crosshair: {
        vertLine: {
          color: isDark ? 'rgba(86,147,255,0.45)' : 'rgba(48,106,255,0.4)',
          style: LineStyle.Dashed,
          labelBackgroundColor: '#306aff',
        },
        horzLine: {
          color: isDark ? 'rgba(86,147,255,0.45)' : 'rgba(48,106,255,0.4)',
          style: LineStyle.Dashed,
          labelBackgroundColor: '#306aff',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#232428' : '#e6e6e9',
        scaleMargins: { top: 0.14, bottom: 0.14 },
      },
      timeScale: {
        borderColor: isDark ? '#232428' : '#e6e6e9',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 10,
      },
      handleScroll: true,
      handleScale: true,
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#00c85a',
      downColor: isDark ? '#ff5c6e' : '#ff354c',
      borderVisible: false,
      wickUpColor: '#00c85a',
      wickDownColor: isDark ? '#ff5c6e' : '#ff354c',
    });

    chartRef.current = chart;
    seriesRef.current = series;

    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        if (!el || !chartRef.current) return;
        chartRef.current.applyOptions({
          width: el.clientWidth,
          height: el.clientHeight,
        });
        computeProfitBand();
      });
    });
    ro.observe(el);

    chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      requestAnimationFrame(() => computeProfitBand());
    });

    return () => {
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      priceLinesRef.current = [];
    };
    // Re-create only on mount; theme updates happen in effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update chart colors when theme switches
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;

    const isDark = theme === 'dark';
    chart.applyOptions({
      layout: {
        textColor: isDark ? '#74747c' : '#8a8a92',
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(17,17,20,0.05)' },
        horzLines: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(17,17,20,0.05)' },
      },
      rightPriceScale: {
        borderColor: isDark ? '#232428' : '#e6e6e9',
      },
      timeScale: {
        borderColor: isDark ? '#232428' : '#e6e6e9',
      },
    });

    series.applyOptions({
      upColor: '#00c85a',
      downColor: isDark ? '#ff5c6e' : '#ff354c',
      wickUpColor: '#00c85a',
      wickDownColor: isDark ? '#ff5c6e' : '#ff354c',
    });
  }, [theme]);

  // Update candle series data
  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart) return;

    if (candles.length === 0) {
      series.setData([]);
      return;
    }

    series.setData(
      candles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    chart.timeScale().fitContent();
    // Recompute profit band on next animation frame after price scale settles
    requestAnimationFrame(() => computeProfitBand());
  }, [candles, computeProfitBand]);

  // Draw dynamic Strike & Spot price lines whenever selectedOption or spotPrice changes
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    // Clear previous price lines
    for (const line of priceLinesRef.current) {
      try {
        series.removePriceLine(line);
      } catch {
        // ignore
      }
    }
    priceLinesRef.current = [];

    const isDark = theme === 'dark';

    if (selectedOption) {
      const sortedStrikes = [...selectedOption.strikes].sort((a, b) => a - b);

      if (sortedStrikes.length === 1) {
        priceLinesRef.current.push(
          series.createPriceLine({
            price: sortedStrikes[0],
            color: '#306aff',
            lineWidth: 2,
            lineStyle: LineStyle.Solid,
            axisLabelVisible: true,
            title: 'Strike',
          })
        );
      } else {
        // Draw lower and upper zone boundaries
        priceLinesRef.current.push(
          series.createPriceLine({
            price: sortedStrikes[0],
            color: '#306aff',
            lineWidth: 1,
            lineStyle: LineStyle.Solid,
            axisLabelVisible: true,
            title: sortedStrikes.length >= 3 ? 'Zone Lo' : 'Strike Lo',
          })
        );
        priceLinesRef.current.push(
          series.createPriceLine({
            price: sortedStrikes[sortedStrikes.length - 1],
            color: '#306aff',
            lineWidth: 1,
            lineStyle: LineStyle.Solid,
            axisLabelVisible: true,
            title: sortedStrikes.length >= 3 ? 'Zone Hi' : 'Strike Hi',
          })
        );
      }

      if (selectedOption.breakEven > 0 && Math.abs(selectedOption.breakEven - sortedStrikes[0]) > 1e-6) {
        priceLinesRef.current.push(
          series.createPriceLine({
            price: selectedOption.breakEven,
            color: '#00c85a',
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: true,
            title: 'B/E',
          })
        );
      }
    } else if (displaySpot > 0) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price: displaySpot,
          color: isDark ? '#5693ff' : '#306aff',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: 'Spot',
        })
      );
    }

    requestAnimationFrame(() => computeProfitBand());
  }, [selectedOption, displaySpot, theme, computeProfitBand]);

  const expiryMeta = expiryTimestamp ? formatExpiryTabTitle(expiryTimestamp) : null;

  return (
    <div className="isolate z-0 flex flex-col flex-1 min-h-[260px] lg:min-h-0 bg-[var(--surface)] relative overflow-hidden">
      {/* Chart Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--line)]">
        <div className="flex items-baseline gap-2.5">
          <span className="sx-eyebrow text-[11px] text-[var(--ink-2)] font-semibold">
            {asset} / USD
          </span>
          <span className="sx-display sx-mono text-[22px] font-semibold text-[var(--ink)]">
            {displaySpot > 0 ? `$${fmtPrice(displaySpot)}` : '—'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--positive-ink)] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive)] animate-pulse" />
            <span className="sx-mono text-[10px] uppercase tracking-wider">live</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {expiryMeta && expiryTimestamp && (
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-[6px] border border-[var(--warning-border)] bg-[var(--warning-soft)]">
              <span className="sx-mono text-[10.5px] font-medium text-[var(--warning-ink)]">
                Closes {expiryMeta.title.toLowerCase()} {expiryMeta.subtitle.split('·')[1]?.trim()}
              </span>
              <span className="text-[var(--warning-ink)]/40">·</span>
              <CountdownTimer
                expiryTimestamp={expiryTimestamp}
                compact
                className="text-[var(--warning-ink)] text-[10.5px]"
              />
            </div>
          )}

          {/* Timeframe Switcher */}
          <div className="sx-segmented">
            {INTERVALS.map((tf) => (
              <button
                key={tf}
                type="button"
                data-active={interval === tf}
                onClick={() => onIntervalChange(tf)}
                className="sx-segmented-item sx-mono text-[11px] px-2 py-0.5"
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="relative flex-1 min-h-[240px] sx-cross-grid overflow-hidden">
        {/* Shaded Profit Zone Overlay */}
        {profitBand && (
          <div
            className="pointer-events-none absolute left-0 right-[68px] z-10 transition-all duration-150"
            style={{
              top: `${profitBand.top}px`,
              height: `${profitBand.height}px`,
              background:
                'linear-gradient(180deg, rgba(0,200,90,0.14) 0%, rgba(0,200,90,0.06) 100%)',
              borderTop: profitBand.top > 0 ? '1px solid rgba(0,200,90,0.35)' : undefined,
              borderBottom: '1px solid rgba(0,200,90,0.35)',
            }}
          >
            <span className="inline-flex items-center px-2 py-0.5 m-2 rounded-[4px] bg-[var(--surface)]/90 border border-[var(--positive-border)] sx-mono text-[10px] font-medium text-[var(--positive-ink)]">
              {profitBand.label}
            </span>
          </div>
        )}

        {/* Dashed Vertical Expiry Marker near right edge */}
        {expiryTimestamp && (
          <div
            className="pointer-events-none absolute top-0 bottom-7 right-[82px] z-10 border-l border-dashed border-[var(--warning)]/60"
            aria-hidden="true"
          />
        )}

        {/* lightweight-charts Mount */}
        <div ref={containerRef} className="w-full h-full" />

        {/* Loading / Empty State Overlay */}
        {isLoading && candles.length === 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[var(--surface)]/80 backdrop-blur-[2px]">
            <PixelLoader label={`Loading ${asset} ${interval} candles`} />
          </div>
        )}
        {!isLoading && candles.length === 0 && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center p-6">
            <span className="sx-eyebrow mb-1">Market Feed</span>
            <p className="text-[13px] text-[var(--ink-2)]">
              Candle stream temporarily unavailable — live spot quotes remain active.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
