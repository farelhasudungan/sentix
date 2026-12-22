import { NextRequest, NextResponse } from 'next/server';
import type { Candle, CandleInterval } from '@/types';

const VALID_ASSETS = new Set(['BTC', 'ETH', 'SOL', 'BNB', 'XRP']);
const VALID_INTERVALS = new Set<CandleInterval>([
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '4h',
  '1d',
  '1w',
]);

const GATE_INTERVAL_MAP: Record<CandleInterval, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1h': '1h',
  '4h': '4h',
  '1d': '1d',
  '1w': '7d',
};

const COINBASE_GRANULARITY: Record<CandleInterval, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '30m': 900,
  '1h': 3600,
  '4h': 3600,
  '1d': 86400,
  '1w': 86400,
};

const INTERVAL_SECONDS: Record<CandleInterval, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '30m': 1800,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
  '1w': 604800,
};

interface ProviderCandleResult {
  candles: Candle[];
  hasMore: boolean;
}

function normalizeCandles(raw: Candle[], to?: number): Candle[] {
  const byTime = new Map<number, Candle>();
  for (const c of raw) {
    if (
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close)
    ) {
      continue;
    }
    if (to !== undefined && c.time > to) continue;
    byTime.set(c.time, c);
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

function aggregateCandles(candles: Candle[], bucketSeconds: number, weekAlign = false): Candle[] {
  const buckets = new Map<number, Candle>();
  // Unix epoch (1970-01-01) was a Thursday; Monday offset is 4 days (345600s)
  const offset = weekAlign ? 345600 : 0;

  for (const c of candles) {
    const bucketTime =
      Math.floor((c.time - offset) / bucketSeconds) * bucketSeconds + offset;
    const prev = buckets.get(bucketTime);
    if (!prev) {
      buckets.set(bucketTime, { ...c, time: bucketTime });
    } else {
      prev.high = Math.max(prev.high, c.high);
      prev.low = Math.min(prev.low, c.low);
      prev.close = c.close;
      prev.volume = (prev.volume || 0) + (c.volume || 0);
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

// Gate.io v4 spot candlesticks: [timestampSec, quoteVol, close, high, low, open, baseVol, isClosed]
async function fetchGateCandles(
  symbol: string,
  interval: CandleInterval,
  limit: number,
  to?: number
): Promise<ProviderCandleResult | null> {
  try {
    const gateInterval = GATE_INTERVAL_MAP[interval];
    const params = new URLSearchParams({
      currency_pair: `${symbol}_USDT`,
      interval: gateInterval,
      limit: String(limit),
    });
    if (to !== undefined) {
      params.set('to', String(to));
    }

    const res = await fetch(
      `https://api.gateio.ws/api/v4/spot/candlesticks?${params.toString()}`,
      {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: to !== undefined ? 300 : 15 },
      }
    );

    if (!res.ok) return null;
    const raw = (await res.json()) as unknown[];
    if (!Array.isArray(raw)) return null;
    if (raw.length === 0) {
      // Valid empty response when paginating past token listing date
      return to !== undefined ? { candles: [], hasMore: false } : null;
    }

    const parsed = raw.map((row) => {
      const k = row as string[];
      return {
        time: parseInt(k[0], 10),
        close: parseFloat(k[2]),
        high: parseFloat(k[3]),
        low: parseFloat(k[4]),
        open: parseFloat(k[5]),
        volume: parseFloat(k[6] || '0'),
      };
    });

    const candles = normalizeCandles(parsed, to);
    // Gate returns fewer than `limit` bars once we hit the earliest listing bar
    const hasMore = raw.length >= Math.min(limit, 1000) && candles.length > 0;
    return { candles, hasMore };
  } catch {
    return null;
  }
}

async function fetchBinanceKlines(
  baseUrl: string,
  symbol: string,
  interval: CandleInterval,
  limit: number,
  to?: number
): Promise<ProviderCandleResult | null> {
  try {
    const params = new URLSearchParams({
      symbol: `${symbol}USDT`,
      interval,
      limit: String(limit),
    });
    if (to !== undefined) {
      params.set('endTime', String(to * 1000));
    }

    const res = await fetch(`${baseUrl}/api/v3/klines?${params.toString()}`, {
      signal: AbortSignal.timeout(to !== undefined ? 2500 : 4000),
      next: { revalidate: to !== undefined ? 300 : 15 },
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as unknown[];
    if (!Array.isArray(raw)) return null;
    if (raw.length === 0) {
      return to !== undefined ? { candles: [], hasMore: false } : null;
    }

    const parsed = raw.map((row) => {
      const k = row as [number, string, string, string, string, string];
      return {
        time: Math.floor(k[0] / 1000),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5]),
      };
    });

    const candles = normalizeCandles(parsed, to);
    const hasMore = raw.length >= Math.min(limit, 1000) && candles.length > 0;
    return { candles, hasMore };
  } catch {
    return null;
  }
}

async function fetchCoinbaseCandles(
  symbol: string,
  interval: CandleInterval,
  limit: number,
  to?: number
): Promise<ProviderCandleResult | null> {
  try {
    const granularity = COINBASE_GRANULARITY[interval];
    const params = new URLSearchParams({
      granularity: String(granularity),
    });

    if (to !== undefined) {
      const endSec = to;
      const startSec = Math.max(0, endSec - granularity * 299);
      params.set('start', new Date(startSec * 1000).toISOString());
      params.set('end', new Date(endSec * 1000).toISOString());
    }

    const res = await fetch(
      `https://api.exchange.coinbase.com/products/${symbol}-USD/candles?${params.toString()}`,
      {
        headers: { 'User-Agent': 'Sentix/2.0' },
        signal: AbortSignal.timeout(to !== undefined ? 2500 : 4000),
        next: { revalidate: to !== undefined ? 300 : 15 },
      }
    );
    if (!res.ok) return null;
    const raw = (await res.json()) as unknown[];
    if (!Array.isArray(raw)) return null;
    if (raw.length === 0) {
      return to !== undefined ? { candles: [], hasMore: false } : null;
    }

    const parsed: Candle[] = raw.map((row) => {
      const c = row as [number, number, number, number, number, number];
      return {
        time: c[0],
        low: c[1],
        high: c[2],
        open: c[3],
        close: c[4],
        volume: c[5],
      };
    });

    let normalized = normalizeCandles(parsed, to);
    if (interval === '30m' || interval === '4h' || interval === '1w') {
      normalized = aggregateCandles(
        normalized,
        INTERVAL_SECONDS[interval],
        interval === '1w'
      );
    }

    const sliced = normalized.slice(-limit);
    const hasMore = raw.length >= 250 && sliced.length > 0;
    return { candles: sliced, hasMore };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const asset = (request.nextUrl.searchParams.get('asset') || 'BTC').toUpperCase();
  const intervalParam = (request.nextUrl.searchParams.get('interval') || '15m') as CandleInterval;
  const toParam = request.nextUrl.searchParams.get('to');
  const limitParam = request.nextUrl.searchParams.get('limit');

  if (!VALID_ASSETS.has(asset)) {
    return NextResponse.json({ error: 'Unsupported asset' }, { status: 400 });
  }
  const interval: CandleInterval = VALID_INTERVALS.has(intervalParam) ? intervalParam : '15m';

  let to: number | undefined;
  if (toParam !== null && toParam !== '') {
    const parsedTo = Number.parseInt(toParam, 10);
    if (Number.isFinite(parsedTo) && parsedTo > 0) {
      to = parsedTo;
    }
  }

  const defaultLimit = interval === '1w' && to === undefined ? 1000 : 500;
  let limit = defaultLimit;
  if (limitParam !== null && limitParam !== '') {
    const parsedLimit = Number.parseInt(limitParam, 10);
    if (Number.isFinite(parsedLimit) && parsedLimit > 0) {
      limit = Math.max(10, Math.min(1000, parsedLimit));
    }
  }

  const startedAt = Date.now();

  let result = await fetchGateCandles(asset, interval, limit, to);
  let source = 'gate';

  if (!result) {
    result = await fetchBinanceKlines('https://api.binance.com', asset, interval, limit, to);
    source = 'binance';
  }

  if (!result) {
    result = await fetchBinanceKlines('https://api.binance.us', asset, interval, limit, to);
    source = 'binance-us';
  }

  if (!result) {
    result = await fetchCoinbaseCandles(asset, interval, limit, to);
    source = 'coinbase';
  }

  // If paginating far into the past and all upstream windows are exhausted, return empty cleanly
  if (!result && to !== undefined) {
    return NextResponse.json({
      asset,
      interval,
      source: 'exhausted',
      latencyMs: Date.now() - startedAt,
      candles: [],
      hasMore: false,
    });
  }

  return NextResponse.json({
    asset,
    interval,
    source: result ? source : 'unavailable',
    latencyMs: Date.now() - startedAt,
    candles: result?.candles ?? [],
    hasMore: result?.hasMore ?? false,
  });
}
