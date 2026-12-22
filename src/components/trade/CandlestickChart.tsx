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
import { Check, ChevronDown } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { fetchCandlesPage, useCandles } from '@/hooks/useQuotes';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { fmtPrice, fmtStrike, formatExpiryTabTitle } from '@/lib/format';
import type { Candle, CandleInterval, Option } from '@/types';

const INTRADAY_INTERVALS: { id: CandleInterval; label: string }[] = [
  { id: '1m', label: '1m' },
  { id: '5m', label: '5m' },
  { id: '15m', label: '15m' },
  { id: '30m', label: '30m' },
  { id: '1h', label: '1h' },
  { id: '4h', label: '4h' },
];

const MACRO_INTERVALS: { id: CandleInterval; label: string; hint: string }[] = [
  { id: '1d', label: '1d', hint: 'Daily' },
  { id: '1w', label: '1w', hint: 'Full history' },
];

const EMPTY_CANDLES: Candle[] = [];
const BACKFILL_EDGE_BARS = 25;
const BACKFILL_CHUNK_LIMIT = 500;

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

interface HistoryCacheEntry {
  olderCandles: Candle[];
  hasMore: boolean;
  isLoadingOlder: boolean;
}

function getDefaultVisibleBars(interval: CandleInterval): number {
  return interval === '1w' ? 150 : 110;
}

function mergeCandlesAscending(older: Candle[], live: Candle[]): Candle[] {
  if (older.length === 0) return live;
  if (live.length === 0) return older;
  const byTime = new Map<number, Candle>();
  for (const c of older) {
    byTime.set(c.time, c);
  }
  for (const c of live) {
    byTime.set(c.time, c);
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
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

  const seriesKey = `${asset}:${interval}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const timeframeMenuRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);

  // Viewport & lazy-backfill coordination refs (updated via effects/handlers only)
  const appliedSeriesKeyRef = useRef<string>('');
  const prevFirstTimeRef = useRef<number | null>(null);
  const prevCountRef = useRef<number>(0);
  const loadingKeyRef = useRef<string | null>(null);
  const lastFailedAtRef = useRef<number>(0);
  const suppressBackfillUntilRef = useRef<number>(0);

  const [profitBand, setProfitBand] = useState<ProfitBandCoords | null>(null);
  const [tfMenuOpen, setTfMenuOpen] = useState(false);
  const [historyByKey, setHistoryByKey] = useState<Record<string, HistoryCacheEntry>>({});
  const [scrollViewState, setScrollViewState] = useState<{ key: string; scrolled: boolean }>({
    key: '',
    scrolled: false,
  });

  // Dismiss timeframe dropdown on outside click or Escape
  useEffect(() => {
    if (!tfMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (timeframeMenuRef.current && !timeframeMenuRef.current.contains(e.target as Node)) {
        setTfMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTfMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [tfMenuOpen]);

  const historyEntry = historyByKey[seriesKey];
  const activeOlderCandles = historyEntry?.olderCandles ?? EMPTY_CANDLES;
  const isLoadingOlder = historyEntry?.isLoadingOlder ?? false;
  const hasMoreHistory =
    historyEntry !== undefined ? historyEntry.hasMore : (candlePayload?.hasMore ?? true);
  const isScrolledBack = scrollViewState.key === seriesKey ? scrollViewState.scrolled : false;

  const candles = useMemo(() => {
    const live = candlePayload?.candles ?? EMPTY_CANDLES;
    return mergeCandlesAscending(activeOlderCandles, live);
  }, [activeOlderCandles, candlePayload]);

  const oldestTime = candles.length > 0 ? candles[0].time : null;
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
    const isSell = selectedOption.side === 'SELL';

    if (sortedStrikes.length === 1) {
      const y = series.priceToCoordinate(sortedStrikes[0]);
      if (y === null) {
        setProfitBand(null);
        return;
      }
      const clamped = Math.max(0, Math.min(h, y));
      const profitAbove = isSell ? !isCall : isCall;
      if (profitAbove) {
        setProfitBand({
          top: 0,
          height: clamped,
          label: isSell
            ? `Keep premium ≥ $${fmtStrike(sortedStrikes[0])}`
            : `▲ Profit above $${fmtStrike(sortedStrikes[0])}`,
          isRange: false,
        });
      } else {
        setProfitBand({
          top: clamped,
          height: Math.max(0, h - clamped),
          label: isSell
            ? `Keep premium ≤ $${fmtStrike(sortedStrikes[0])}`
            : `▼ Profit below $${fmtStrike(sortedStrikes[0])}`,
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

  const loadOlderHistory = useCallback(
    async (
      targetKey: string,
      targetAsset: string,
      targetInterval: CandleInterval,
      cursorOldestTime: number
    ) => {
      if (loadingKeyRef.current !== null) return;
      if (Date.now() - lastFailedAtRef.current < 4000) return;

      loadingKeyRef.current = targetKey;
      setHistoryByKey((prev) => {
        const existing = prev[targetKey];
        return {
          ...prev,
          [targetKey]: {
            olderCandles: existing?.olderCandles ?? EMPTY_CANDLES,
            hasMore: existing?.hasMore ?? true,
            isLoadingOlder: true,
          },
        };
      });

      try {
        const page = await fetchCandlesPage({
          asset: targetAsset,
          interval: targetInterval,
          to: cursorOldestTime - 1,
          limit: BACKFILL_CHUNK_LIMIT,
        });

        const strictlyOlder = page.candles.filter((c) => c.time < cursorOldestTime);

        setHistoryByKey((prev) => {
          const existing = prev[targetKey];
          const mergedOlder = mergeCandlesAscending(
            strictlyOlder,
            existing?.olderCandles ?? EMPTY_CANDLES
          );
          return {
            ...prev,
            [targetKey]: {
              olderCandles: mergedOlder,
              hasMore: strictlyOlder.length > 0 && page.hasMore,
              isLoadingOlder: false,
            },
          };
        });
      } catch {
        lastFailedAtRef.current = Date.now();
        setHistoryByKey((prev) => {
          const existing = prev[targetKey];
          return {
            ...prev,
            [targetKey]: {
              olderCandles: existing?.olderCandles ?? EMPTY_CANDLES,
              hasMore: existing?.hasMore ?? true,
              isLoadingOlder: false,
            },
          };
        });
      } finally {
        if (loadingKeyRef.current === targetKey) {
          loadingKeyRef.current = null;
        }
      }
    },
    []
  );

  // Keep latest callbacks/context in refs for chart event subscriptions
  const computeProfitBandRef = useRef(computeProfitBand);
  const loadOlderHistoryRef = useRef(loadOlderHistory);
  const backfillCtxRef = useRef({
    seriesKey,
    asset,
    interval,
    oldestTime,
    totalCount: candles.length,
    hasMore: hasMoreHistory,
  });

  useEffect(() => {
    computeProfitBandRef.current = computeProfitBand;
  }, [computeProfitBand]);

  useEffect(() => {
    loadOlderHistoryRef.current = loadOlderHistory;
  }, [loadOlderHistory]);

  useEffect(() => {
    backfillCtxRef.current = {
      seriesKey,
      asset,
      interval,
      oldestTime,
      totalCount: candles.length,
      hasMore: hasMoreHistory,
    };
  }, [seriesKey, asset, interval, oldestTime, candles.length, hasMoreHistory]);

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
        timeVisible: interval !== '1d' && interval !== '1w',
        secondsVisible: false,
        rightOffset: 10,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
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
        computeProfitBandRef.current();
      });
    });
    ro.observe(el);

    chart.timeScale().subscribeVisibleLogicalRangeChange((logicalRange) => {
      requestAnimationFrame(() => computeProfitBandRef.current());

      if (!logicalRange) return;
      const ctx = backfillCtxRef.current;

      if (ctx.totalCount > 0) {
        const visibleSpan = logicalRange.to - logicalRange.from;
        const defaultSpan = getDefaultVisibleBars(ctx.interval) + 35;
        const scrolled =
          logicalRange.to < ctx.totalCount - 6 ||
          (ctx.totalCount > defaultSpan && visibleSpan > defaultSpan + 40);

        setScrollViewState((prev) =>
          prev.key === ctx.seriesKey && prev.scrolled === scrolled
            ? prev
            : { key: ctx.seriesKey, scrolled }
        );
      }

      if (
        logicalRange.from < BACKFILL_EDGE_BARS &&
        Date.now() > suppressBackfillUntilRef.current &&
        ctx.oldestTime !== null &&
        ctx.hasMore &&
        loadingKeyRef.current === null &&
        appliedSeriesKeyRef.current === ctx.seriesKey
      ) {
        void loadOlderHistoryRef.current(
          ctx.seriesKey,
          ctx.asset,
          ctx.interval,
          ctx.oldestTime
        );
      }
    });

    return () => {
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      priceLinesRef.current = [];
      appliedSeriesKeyRef.current = '';
      prevFirstTimeRef.current = null;
      prevCountRef.current = 0;
    };
    // Re-create only on mount; theme & timeframe updates happen in dedicated effects below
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

  // Adjust time-axis labels for daily/weekly vs intraday timeframes
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      timeScale: {
        timeVisible: interval !== '1d' && interval !== '1w',
        secondsVisible: false,
      },
    });
  }, [interval]);

  const jumpToLatest = useCallback(() => {
    const chart = chartRef.current;
    const total = prevCountRef.current;
    if (!chart || total <= 0) return;

    suppressBackfillUntilRef.current = Date.now() + 350;
    const defaultBars = getDefaultVisibleBars(interval);
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, total - defaultBars),
      to: total + 10,
    });
    setScrollViewState({ key: seriesKey, scrolled: false });
    requestAnimationFrame(() => computeProfitBandRef.current());
  }, [interval, seriesKey]);

  const handleSelectInterval = (tf: CandleInterval) => {
    setTfMenuOpen(false);
    if (tf === interval && isScrolledBack) {
      jumpToLatest();
    } else {
      onIntervalChange(tf);
    }
  };

  // Sync candle data while preserving viewport during live refreshes & left-edge backfill
  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart) return;

    if (candles.length === 0) {
      series.setData([]);
      appliedSeriesKeyRef.current = '';
      prevFirstTimeRef.current = null;
      prevCountRef.current = 0;
      return;
    }

    const formatted = candles.map((c) => ({
      time: c.time as Time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const isNewSeries = appliedSeriesKeyRef.current !== seriesKey;
    const prevFirst = prevFirstTimeRef.current;
    const prevCount = prevCountRef.current;
    const prevRange = isNewSeries ? null : chart.timeScale().getVisibleLogicalRange();

    series.setData(formatted);

    if (isNewSeries) {
      const defaultBars = getDefaultVisibleBars(interval);
      const total = formatted.length;
      suppressBackfillUntilRef.current = Date.now() + 300;
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, total - defaultBars),
        to: total + 10,
      });
    } else if (prevFirst !== null && candles[0].time < prevFirst && prevRange) {
      // Historical backfill prepended candles on the left — shift logical window so viewport never jumps
      const prependedCount = candles.findIndex((c) => c.time === prevFirst);
      if (prependedCount > 0) {
        chart.timeScale().setVisibleLogicalRange({
          from: prevRange.from + prependedCount,
          to: prevRange.to + prependedCount,
        });
      }
    } else if (prevRange) {
      // Live 20s poll update — keep exact user zoom/pan, only advancing right edge if following live
      const addedRight = formatted.length - prevCount;
      const wasFollowingLive = prevRange.to >= prevCount - 3;
      if (wasFollowingLive && addedRight > 0) {
        chart.timeScale().setVisibleLogicalRange({
          from: prevRange.from + addedRight,
          to: prevRange.to + addedRight,
        });
      } else {
        chart.timeScale().setVisibleLogicalRange(prevRange);
      }
    }

    appliedSeriesKeyRef.current = seriesKey;
    prevFirstTimeRef.current = candles[0].time;
    prevCountRef.current = formatted.length;

    // Recompute profit band on next animation frame after price scale settles
    requestAnimationFrame(() => computeProfitBandRef.current());
  }, [candles, interval, seriesKey]);

  // Draw dynamic Strike & Spot price lines whenever selectedOption or spotPrice changes
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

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

      if (
        selectedOption.breakEven > 0 &&
        Math.abs(selectedOption.breakEven - sortedStrikes[0]) > 1e-6
      ) {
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

    requestAnimationFrame(() => computeProfitBandRef.current());
  }, [selectedOption, displaySpot, theme]);

  const expiryMeta = expiryTimestamp ? formatExpiryTabTitle(expiryTimestamp) : null;

  return (
    <div className="isolate z-0 flex flex-col flex-1 min-h-[300px] sm:min-h-[350px] lg:min-h-0 bg-[var(--surface)] relative">
      {/* Chart Header */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 border-b border-[var(--line)] relative z-30">
        <div className="flex items-baseline gap-2 sm:gap-2.5 min-w-0">
          <span className="sx-eyebrow text-[10px] sm:text-[11px] text-[var(--ink-2)] font-semibold shrink-0">
            {asset} / USD
          </span>
          <span className="sx-display sx-mono text-[18px] sm:text-[22px] font-semibold text-[var(--ink)] truncate">
            {displaySpot > 0 ? `$${fmtPrice(displaySpot)}` : '—'}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[var(--positive-ink)] font-medium shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive)] animate-pulse" />
            <span className="sx-mono text-[10px] uppercase tracking-wider">live</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {expiryMeta && expiryTimestamp && (
            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-[6px] border border-[var(--warning-border)] bg-[var(--warning-soft)]">
              <span className="sx-mono text-[10.5px] font-medium text-[var(--warning-ink)]">
                {expiryMeta.isHourly
                  ? `Closes ${expiryMeta.subtitle}`
                  : `Closes ${expiryMeta.title.toLowerCase()} ${expiryMeta.subtitle.split('·')[1]?.trim()}`}
              </span>
              <span className="text-[var(--warning-ink)]/40">·</span>
              <CountdownTimer
                expiryTimestamp={expiryTimestamp}
                compact
                className="text-[var(--warning-ink)] text-[10.5px]"
              />
            </div>
          )}

          {/* Compact Timeframe Dropdown */}
          <div className="relative" ref={timeframeMenuRef}>
            <button
              type="button"
              onClick={() => setTfMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={tfMenuOpen}
              aria-label={`Chart timeframe ${interval}`}
              className={`h-8 sm:h-7 px-2.5 rounded-[7px] border inline-flex items-center gap-1.5 sx-mono text-[11.5px] font-semibold transition-colors cursor-pointer ${
                tfMenuOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--line-strong)] bg-[var(--surface-2)] hover:border-[var(--ink-3)] text-[var(--ink)]'
              }`}
            >
              <span>{interval}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[var(--ink-3)] transition-transform duration-150 ${
                  tfMenuOpen ? 'rotate-180 text-[var(--accent-text)]' : ''
                }`}
              />
            </button>

            {tfMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+6px)] w-56 max-w-[calc(100vw-24px)] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] p-2 z-50"
                style={{ boxShadow: 'var(--modal-shadow)' }}
              >
                <div className="px-1.5 pb-1.5 sx-eyebrow text-[9.5px]">Intraday</div>
                <div className="grid grid-cols-3 gap-1">
                  {INTRADAY_INTERVALS.map((tf) => {
                    const active = interval === tf.id;
                    return (
                      <button
                        key={tf.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => handleSelectInterval(tf.id)}
                        className={`h-9 sm:h-8 rounded-[6px] sx-mono text-[11.5px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent)] text-white font-semibold'
                            : 'bg-[var(--surface-2)]/70 hover:bg-[var(--surface-3)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {tf.label}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 pt-2 border-t border-[var(--line)]">
                  <div className="px-1.5 pb-1.5 sx-eyebrow text-[9.5px]">Higher Timeframe</div>
                  <div className="space-y-1">
                    {MACRO_INTERVALS.map((tf) => {
                      const active = interval === tf.id;
                      return (
                        <button
                          key={tf.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => handleSelectInterval(tf.id)}
                          className={`w-full h-9 sm:h-8 px-2.5 rounded-[6px] flex items-center justify-between transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                              : 'hover:bg-[var(--surface-2)] text-[var(--ink)]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className="sx-mono text-[11.5px] font-semibold">{tf.label}</span>
                            <span
                              className={`text-[11px] ${
                                active ? 'text-[var(--accent-text)]/80' : 'text-[var(--ink-3)]'
                              }`}
                            >
                              {tf.hint}
                            </span>
                          </span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="isolate z-0 relative flex-1 min-h-[250px] sm:min-h-[290px] lg:min-h-0 sx-cross-grid overflow-hidden">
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

        {/* Dashed Vertical Expiry Marker near right edge (visible when viewing live window) */}
        {expiryTimestamp && !isScrolledBack && (
          <div
            className="pointer-events-none absolute top-0 bottom-7 right-[82px] z-10 border-l border-dashed border-[var(--warning)]/60"
            aria-hidden="true"
          />
        )}

        {/* Lazy Historical Backfill Indicator */}
        {isLoadingOlder && (
          <div className="pointer-events-none absolute bottom-9 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--surface)]/92 border border-[var(--line)] shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
            <span className="sx-mono text-[10px] text-[var(--ink-2)]">
              Loading earlier history…
            </span>
          </div>
        )}

        {/* Return-to-Live Jump Button when panned/zoomed into history */}
        {isScrolledBack && candles.length > 0 && (
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute bottom-9 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[var(--surface)]/95 border border-[var(--accent)]/40 hover:border-[var(--accent)] text-[var(--accent)] sx-mono text-[10.5px] font-medium shadow-sm transition-colors cursor-pointer"
          >
            Latest →
          </button>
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
