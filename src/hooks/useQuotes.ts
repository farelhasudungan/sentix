'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchQuotesPayload } from '@/lib/api/quotes';
import type { Candle, CandleInterval, QuotesPayload } from '@/types';

export function useQuotes() {
  return useQuery<QuotesPayload>({
    queryKey: ['thetanuts-quotes-v2'],
    queryFn: fetchQuotesPayload,
    refetchInterval: 20000,
    staleTime: 10000,
  });
}

interface CandlesResponse {
  asset: string;
  interval: CandleInterval;
  source: string;
  latencyMs: number;
  candles: Candle[];
}

export function useCandles(asset: string, interval: CandleInterval) {
  return useQuery<CandlesResponse>({
    queryKey: ['candles', asset, interval],
    queryFn: async () => {
      const res = await fetch(
        `/api/candles?asset=${encodeURIComponent(asset)}&interval=${encodeURIComponent(interval)}`
      );
      if (!res.ok) throw new Error('Failed to fetch candles');
      return res.json();
    },
    refetchInterval: 20000,
    staleTime: 10000,
    enabled: Boolean(asset),
  });
}
