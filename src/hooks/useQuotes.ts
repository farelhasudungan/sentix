'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchQuotesPayload } from '@/lib/api/quotes';
import type { Candle, CandleInterval, QuotesPayload } from '@/types';

export function useQuotes() {
  return useQuery<QuotesPayload>({
    queryKey: ['thetanuts-quotes-v2'],
    queryFn: fetchQuotesPayload,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchOnMount: 'always',
    staleTime: 5000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });
}

export interface CandlesResponse {
  asset: string;
  interval: CandleInterval;
  source: string;
  latencyMs: number;
  candles: Candle[];
  hasMore: boolean;
}

export async function fetchCandlesPage(params: {
  asset: string;
  interval: CandleInterval;
  to?: number;
  limit?: number;
}): Promise<CandlesResponse> {
  const qs = new URLSearchParams({
    asset: params.asset,
    interval: params.interval,
  });
  if (params.to !== undefined) {
    qs.set('to', String(Math.floor(params.to)));
  }
  if (params.limit !== undefined) {
    qs.set('limit', String(params.limit));
  }
  const res = await fetch(`/api/candles?${qs.toString()}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to fetch candles');
  return res.json();
}

export function useCandles(asset: string, interval: CandleInterval) {
  return useQuery<CandlesResponse>({
    queryKey: ['candles', asset, interval],
    queryFn: () => fetchCandlesPage({ asset, interval }),
    refetchInterval: 20000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    staleTime: 10000,
    retry: 2,
    enabled: Boolean(asset),
  });
}
