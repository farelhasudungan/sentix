'use client';

import { useMemo } from 'react';
import { useAccount } from 'wagmi';
import { useQuery } from '@tanstack/react-query';
import { fetchUserPositions, fetchUserHistory, formatPosition } from '@/lib/api/positions';
import { useQuotes } from '@/hooks/useQuotes';
import type { EnrichedPosition, OptionStructure } from '@/types';

export interface AssetBreakdown {
  asset: string;
  trades: number;
  volume: number;
  wins: number;
  settled: number;
  winRate: number;
  netPnl: number;
}

export interface StructureBreakdown {
  structure: OptionStructure;
  trades: number;
  volume: number;
  wins: number;
  settled: number;
  winRate: number;
  netPnl: number;
}

export interface EquityPoint {
  timestamp: number;
  label: string;
  cumulativePnl: number;
  tradePnl: number;
  asset: string;
}

export function useEnrichedPositions() {
  const { address, isConnected } = useAccount();
  const { data: quotesData } = useQuotes();

  const openQuery = useQuery({
    queryKey: ['user-positions', address],
    queryFn: () => fetchUserPositions(address || ''),
    enabled: Boolean(isConnected && address),
    refetchInterval: 30000,
  });

  const historyQuery = useQuery({
    queryKey: ['user-history', address],
    queryFn: () => fetchUserHistory(address || ''),
    enabled: Boolean(isConnected && address),
    refetchInterval: 30000,
  });

  const computed = useMemo(() => {
    const marketData = quotesData?.marketData ?? {};
    const openRaw = openQuery.data ?? [];
    const historyRaw = historyQuery.data ?? [];

    const openPositions: EnrichedPosition[] = openRaw
      .map((p) => formatPosition(p, marketData))
      .sort((a, b) => a.expiryTimestamp - b.expiryTimestamp);

    const historyPositions: EnrichedPosition[] = historyRaw
      .map((p) => formatPosition(p, marketData))
      .sort((a, b) => b.entryTimestamp - a.entryTimestamp);

    const allPositions = [...openPositions, ...historyPositions].sort(
      (a, b) => b.entryTimestamp - a.entryTimestamp
    );

    const activePositions = openPositions.filter((p) => p.status === 'ACTIVE');
    const expiredPositions = openPositions.filter((p) => p.status === 'EXPIRED');
    const wonPositions = historyPositions.filter((p) => p.status === 'WON');
    const lostPositions = historyPositions.filter((p) => p.status === 'LOST');

    const netSettledPnl = historyPositions.reduce((s, p) => s + p.pnl, 0);
    const activeExposure = openPositions.reduce((s, p) => s + p.premium, 0);
    const estimatedActivePayout = openPositions.reduce((s, p) => s + p.estimatedPayout, 0);
    const estimatedActivePnl = openPositions.reduce((s, p) => s + p.estimatedPnl, 0);
    const totalVolume = allPositions.reduce((s, p) => s + p.premium, 0);

    const settledCount = wonPositions.length + lostPositions.length;
    const winRate = settledCount > 0 ? (wonPositions.length / settledCount) * 100 : 0;

    const grossProfit = wonPositions.reduce((s, p) => s + Math.max(0, p.pnl), 0);
    const grossLoss = lostPositions.reduce((s, p) => s + Math.abs(Math.min(0, p.pnl)), 0);
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

    const bestTradeRoi =
      historyPositions.length > 0
        ? Math.max(...historyPositions.map((p) => p.pnlPercent))
        : 0;

    const firstTradeTimestamp =
      allPositions.length > 0
        ? Math.min(...allPositions.map((p) => p.entryTimestamp))
        : null;

    // Breakdown by asset
    const assetMap = new Map<string, AssetBreakdown>();
    for (const p of allPositions) {
      const existing = assetMap.get(p.asset) ?? {
        asset: p.asset,
        trades: 0,
        volume: 0,
        wins: 0,
        settled: 0,
        winRate: 0,
        netPnl: 0,
      };
      existing.trades += 1;
      existing.volume += p.premium;
      if (p.status === 'WON' || p.status === 'LOST') {
        existing.settled += 1;
        if (p.status === 'WON') existing.wins += 1;
        existing.netPnl += p.pnl;
      }
      existing.winRate = existing.settled > 0 ? (existing.wins / existing.settled) * 100 : 0;
      assetMap.set(p.asset, existing);
    }
    const byAsset = Array.from(assetMap.values()).sort((a, b) => b.volume - a.volume);

    // Breakdown by structure
    const structMap = new Map<OptionStructure, StructureBreakdown>();
    for (const p of allPositions) {
      const existing = structMap.get(p.structure) ?? {
        structure: p.structure,
        trades: 0,
        volume: 0,
        wins: 0,
        settled: 0,
        winRate: 0,
        netPnl: 0,
      };
      existing.trades += 1;
      existing.volume += p.premium;
      if (p.status === 'WON' || p.status === 'LOST') {
        existing.settled += 1;
        if (p.status === 'WON') existing.wins += 1;
        existing.netPnl += p.pnl;
      }
      existing.winRate = existing.settled > 0 ? (existing.wins / existing.settled) * 100 : 0;
      structMap.set(p.structure, existing);
    }
    const byStructure = Array.from(structMap.values()).sort((a, b) => b.trades - a.trades);

    // Chronological cumulative PnL series
    const sortedSettled = [...historyPositions].sort(
      (a, b) => a.expiryTimestamp - b.expiryTimestamp
    );
    const equitySeries: EquityPoint[] = [];
    let running = 0;
    for (const p of sortedSettled) {
      running += p.pnl;
      equitySeries.push({
        timestamp: p.expiryTimestamp,
        label: p.expiry,
        cumulativePnl: running,
        tradePnl: p.pnl,
        asset: p.asset,
      });
    }

    const preferredAsset = byAsset[0]?.asset ?? null;

    return {
      openPositions,
      historyPositions,
      allPositions,
      activeCount: activePositions.length,
      expiredCount: expiredPositions.length,
      wonCount: wonPositions.length,
      lostCount: lostPositions.length,
      settledCount,
      netSettledPnl,
      activeExposure,
      estimatedActivePayout,
      estimatedActivePnl,
      totalVolume,
      winRate,
      profitFactor,
      bestTradeRoi,
      firstTradeTimestamp,
      preferredAsset,
      byAsset,
      byStructure,
      equitySeries,
    };
  }, [openQuery.data, historyQuery.data, quotesData?.marketData]);

  return {
    ...computed,
    isLoading: openQuery.isLoading || historyQuery.isLoading,
    isFetching: openQuery.isFetching || historyQuery.isFetching,
    refetch: () => {
      openQuery.refetch();
      historyQuery.refetch();
    },
  };
}
