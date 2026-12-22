import { NextRequest, NextResponse } from 'next/server';
import type { Candle, CandleInterval } from '@/types';

const VALID_ASSETS = new Set(['BTC', 'ETH', 'SOL', 'BNB', 'XRP']);
const VALID_INTERVALS = new Set<CandleInterval>(['1m', '5m', '15m', '30m', '1h']);

const COINBASE_GRANULARITY: Record<CandleInterval, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '30m': 900,
  '1h': 3600,
};

// Gate.io v4 spot candlesticks: [timestampSec, quoteVol, close, high, low, open, baseVol, isClosed]
async function fetchGateCandles(
  symbol: string,
  interval: CandleInterval,
  limit = 160
): Promise<Candle[] | null> {
  try {
    const res = await fetch(
      `https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${symbol}_USDT&interval=${interval}&limit=${limit}`,
      {
        signal: AbortSignal.timeout(4500),
        next: { revalidate: 15 },
      }
    );
    if (!res.ok) return null;
    const raw = (await res.json()) as unknown[];
    if (!Array.isArray(raw) || raw.length === 0) return null;

    return raw
      .map((row) => {
        const k = row as string[];
        return {
          time: parseInt(k[0], 10),
          close: parseFloat(k[2]),
          high: parseFloat(k[3]),
          low: parseFloat(k[4]),
          open: parseFloat(k[5]),
          volume: parseFloat(k[6] || '0'),
        };
      })
      .filter((c) => Number.isFinite(c.time) && Number.isFinite(c.open) && Number.isFinite(c.close))
      .sort((a, b) => a.time - b.time);
  } catch {
    return null;
  }
}

async function fetchBinanceKlines(
  baseUrl: string,
  symbol: string,
  interval: CandleInterval,
  limit = 160
): Promise<Candle[] | null> {
  try {
    const res = await fetch(
      `${baseUrl}/api/v3/klines?symbol=${symbol}USDT&interval=${interval}&limit=${limit}`,
      {
        signal: AbortSignal.timeout(4000),
        next: { revalidate: 15 },
      }
    );
    if (!res.ok) return null;
    const raw = (await res.json()) as unknown[];
    if (!Array.isArray(raw) || raw.length === 0) return null;

    return raw.map((row) => {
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
  } catch {
    return null;
  }
}

async function fetchCoinbaseCandles(
  symbol: string,
  interval: CandleInterval
): Promise<Candle[] | null> {
  try {
    const granularity = COINBASE_GRANULARITY[interval];
    const res = await fetch(
      `https://api.exchange.coinbase.com/products/${symbol}-USD/candles?granularity=${granularity}`,
      {
        headers: { 'User-Agent': 'Sentix/2.0' },
        signal: AbortSignal.timeout(4000),
        next: { revalidate: 15 },
      }
    );
    if (!res.ok) return null;
    const raw = (await res.json()) as unknown[];
    if (!Array.isArray(raw) || raw.length === 0) return null;

    const ascending: Candle[] = raw
      .map((row) => {
        const c = row as [number, number, number, number, number, number];
        return {
          time: c[0],
          low: c[1],
          high: c[2],
          open: c[3],
          close: c[4],
          volume: c[5],
        };
      })
      .sort((a, b) => a.time - b.time);

    if (interval === '30m') {
      const buckets = new Map<number, Candle>();
      for (const c of ascending) {
        const bucketTime = Math.floor(c.time / 1800) * 1800;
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
      return Array.from(buckets.values()).slice(-160);
    }

    return ascending.slice(-160);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const asset = (request.nextUrl.searchParams.get('asset') || 'BTC').toUpperCase();
  const intervalParam = (request.nextUrl.searchParams.get('interval') || '15m') as CandleInterval;

  if (!VALID_ASSETS.has(asset)) {
    return NextResponse.json({ error: 'Unsupported asset' }, { status: 400 });
  }
  const interval: CandleInterval = VALID_INTERVALS.has(intervalParam) ? intervalParam : '15m';

  const startedAt = Date.now();

  let candles = await fetchGateCandles(asset, interval);
  let source = 'gate';

  if (!candles) {
    candles = await fetchBinanceKlines('https://api.binance.com', asset, interval);
    source = 'binance';
  }

  if (!candles) {
    candles = await fetchBinanceKlines('https://api.binance.us', asset, interval);
    source = 'binance-us';
  }

  if (!candles) {
    candles = await fetchCoinbaseCandles(asset, interval);
    source = 'coinbase';
  }

  return NextResponse.json({
    asset,
    interval,
    source: candles ? source : 'unavailable',
    latencyMs: Date.now() - startedAt,
    candles: candles ?? [],
  });
}
