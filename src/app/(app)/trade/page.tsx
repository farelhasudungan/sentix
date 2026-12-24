'use client';

import React, { useState, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, ExternalLink, X } from 'lucide-react';
import { DEFAULT_ASSETS } from '@/lib/assets';
import { useQuotes } from '@/hooks/useQuotes';
import { useEnrichedPositions } from '@/hooks/useEnrichedPositions';
import { AssetTickerBar } from '@/components/trade/AssetTickerBar';
import { CandlestickChart } from '@/components/trade/CandlestickChart';
import { TradePositionsPanel } from '@/components/trade/TradePositionsPanel';
import { TradeBuilder } from '@/components/trade/TradeBuilder';
import { TerminalStatusBar } from '@/components/layout/TerminalStatusBar';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { fmtUsd } from '@/lib/format';
import type { CandleInterval, Option } from '@/types';

function TradeTerminalContent() {
  const searchParams = useSearchParams();

  const {
    data: quotesPayload,
    isLoading: quotesLoading,
    isError: quotesError,
    refetch: refetchQuotes,
  } = useQuotes();

  const {
    openPositions,
    historyPositions,
    isLoading: positionsLoading,
    refetch: refetchPositions,
  } = useEnrichedPositions();

  const paramAssetRaw = (
    searchParams.get('asset') ||
    searchParams.get('filter') ||
    ''
  ).toUpperCase();
  const urlAsset = /^[A-Z0-9]{1,12}$/.test(paramAssetRaw) ? paramAssetRaw : null;
  const urlSignature = searchParams.get('signature');

  const [manualAsset, setManualAsset] = useState<string | null>(null);
  const [manualExpiry, setManualExpiry] = useState<number | null>(null);
  const [manualSelection, setManualSelection] = useState<{
    signature: string;
    key: string;
  } | null | 'CLEARED'>(null);
  const [interval, setInterval] = useState<CandleInterval>('15m');

  const getOptionMatchKey = (o: Option) =>
    `${o.asset}|${o.expiryTimestamp}|${o.side}|${o.structure}|${o.type}|${o.strikes.join(',')}|${o.collateralAddress.toLowerCase()}`;

  const [toast, setToast] = useState<{
    hash: string;
    asset: string;
    type: string;
    amount: number;
  } | null>(null);

  const availableAssets = useMemo(
    () => (quotesPayload?.assets?.length ? quotesPayload.assets : [...DEFAULT_ASSETS]),
    [quotesPayload]
  );

  const selectedAsset = manualAsset ?? urlAsset ?? availableAssets[0] ?? 'BTC';

  const options = useMemo(() => quotesPayload?.options ?? [], [quotesPayload]);
  const marketData = useMemo(() => quotesPayload?.marketData ?? {}, [quotesPayload]);
  const spotPrice = marketData[selectedAsset] ?? 0;

  const optionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of options) {
      counts[o.asset] = (counts[o.asset] || 0) + 1;
    }
    return counts;
  }, [options]);

  const assetOptions = useMemo(
    () => options.filter((o) => o.asset === selectedAsset),
    [options, selectedAsset]
  );

  const expiries = useMemo(() => {
    const map = new Map<number, number>();
    for (const o of assetOptions) {
      map.set(o.expiryTimestamp, (map.get(o.expiryTimestamp) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([timestamp, count]) => ({ timestamp, count }));
  }, [assetOptions]);

  const selectedExpiry = useMemo(() => {
    if (expiries.length === 0) return null;
    if (manualExpiry && expiries.some((e) => e.timestamp === manualExpiry)) {
      return manualExpiry;
    }
    // If deep-linked via signature, match that contract's expiry
    if (!manualAsset && !manualExpiry && urlSignature) {
      const linked = assetOptions.find((o) => o.raw.signature === urlSignature);
      if (linked) return linked.expiryTimestamp;
    }
    return expiries[0].timestamp;
  }, [expiries, manualExpiry, manualAsset, urlSignature, assetOptions]);

  const optionsForExpiry = useMemo(() => {
    if (!selectedExpiry) return assetOptions;
    return assetOptions.filter((o) => o.expiryTimestamp === selectedExpiry);
  }, [assetOptions, selectedExpiry]);

  const selectedOption = useMemo(() => {
    if (manualSelection === 'CLEARED') return null;

    if (manualSelection) {
      const exactMatch =
        optionsForExpiry.find((o) => o.raw.signature === manualSelection.signature) ??
        assetOptions.find((o) => o.raw.signature === manualSelection.signature);
      if (exactMatch) return exactMatch;

      // Preserve selection seamlessly across 20s quote refreshes when maker re-signs with a new nonce
      const keyMatch =
        optionsForExpiry.find((o) => getOptionMatchKey(o) === manualSelection.key) ??
        assetOptions.find((o) => getOptionMatchKey(o) === manualSelection.key);
      if (keyMatch) return keyMatch;
    }

    const targetSig = !manualAsset && !manualSelection ? urlSignature : null;
    if (targetSig) {
      const match =
        optionsForExpiry.find((o) => o.raw.signature === targetSig) ??
        assetOptions.find((o) => o.raw.signature === targetSig);
      if (match) return match;
    }

    if (optionsForExpiry.length === 0) return null;
    const buys = optionsForExpiry.filter((o) => o.side === 'BUY');
    const pool = buys.length > 0 ? buys : optionsForExpiry;
    return (
      pool.find(
        (o) => o.structure === 'Vanilla' && o.type === 'CALL' && o.strike >= spotPrice
      ) ??
      pool.find((o) => o.structure === 'Binary') ??
      pool.find(
        (o) => o.structure === 'Spread' && o.type === 'CALL' && o.strike >= spotPrice * 0.99
      ) ??
      pool.find((o) => o.structure === 'Condor' || o.structure === 'Butterfly') ??
      pool[0]
    );
  }, [manualSelection, manualAsset, urlSignature, optionsForExpiry, assetOptions, spotPrice]);

  const handleSelectAsset = (nextAsset: string) => {
    setManualAsset(nextAsset);
    setManualExpiry(null);
    setManualSelection(null);
  };

  const handleSelectExpiry = (ts: number) => {
    setManualExpiry(ts);
    setManualSelection(null);
    const hoursLeft = (ts * 1000 - Date.now()) / 3600000;
    setInterval(hoursLeft <= 4 ? '5m' : hoursLeft <= 26 ? '15m' : hoursLeft <= 96 ? '1h' : '4h');
  };

  const handleTradeSuccess = (txHash: string, opt: Option, amount: number) => {
    setToast({ hash: txHash, asset: opt.asset, type: opt.type, amount });
    refetchPositions();
    refetchQuotes();
    setTimeout(() => setToast(null), 9000);
  };

  return (
    <div className="flex-1 flex flex-col lg:h-[calc(100vh-56px)] lg:max-h-[calc(100vh-56px)] lg:overflow-hidden">
      {/* Main Terminal Grid: Mobile stacks Chart → Builder → Positions; Desktop locks 2-col */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_460px] xl:grid-cols-[minmax(0,1fr)_500px] lg:grid-rows-[minmax(0,1fr)_210px] min-h-0 lg:overflow-hidden">
        {/* Top-Left: Asset Ticker Bar + Live Candlestick Chart */}
        <div className="flex flex-col min-h-0 min-w-0 lg:col-start-1 lg:row-start-1 bg-[var(--surface)]">
          <AssetTickerBar
            assets={availableAssets}
            selectedAsset={selectedAsset}
            onSelectAsset={handleSelectAsset}
            marketData={marketData}
            optionCounts={optionCounts}
            assetStats={quotesPayload?.assetStats}
          />

          <CandlestickChart
            asset={selectedAsset}
            spotPrice={spotPrice}
            interval={interval}
            onIntervalChange={setInterval}
            selectedOption={selectedOption}
            expiryTimestamp={selectedExpiry}
          />
        </div>

        {/* Right Column (Desktop) / Second Section (Mobile): Options Chain Builder & Order Ticket */}
        <div className="min-h-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:h-full lg:overflow-hidden border-t lg:border-t-0 border-[var(--line)]">
          <TradeBuilder
            asset={selectedAsset}
            spotPrice={spotPrice}
            expiries={expiries}
            selectedExpiry={selectedExpiry}
            onSelectExpiry={handleSelectExpiry}
            optionsForExpiry={optionsForExpiry}
            selectedOption={selectedOption}
            onSelectOption={(opt) =>
              setManualSelection(
                opt ? { signature: opt.raw.signature, key: getOptionMatchKey(opt) } : 'CLEARED'
              )
            }
            onTradeSuccess={handleTradeSuccess}
            isLoading={quotesLoading}
          />
        </div>

        {/* Bottom-Left (Desktop) / Third Section (Mobile): Positions & History */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2 lg:h-full lg:overflow-hidden">
          <TradePositionsPanel
            openPositions={openPositions}
            historyPositions={historyPositions}
            isLoading={positionsLoading}
            onSelectAsset={handleSelectAsset}
          />
        </div>
      </div>

      {/* Bottom Terminal Status Bar */}
      <TerminalStatusBar
        isLive={options.length > 0 && !quotesError}
        isLoading={quotesLoading}
        onRetry={() => refetchQuotes()}
        totalLiquidityUsd={quotesPayload?.totalLiquidityUsd ?? 0}
        latencyMs={quotesPayload?.latencyMs ?? 0}
        optionCount={options.length}
      />

      {/* Order Confirmation Toast */}
      {toast && (
        <div
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-10 inset-x-3 sm:inset-x-auto sm:right-4 z-50 sm:w-80 bg-[var(--surface)] border border-[var(--positive-border)] rounded-[10px] p-3.5"
          style={{ boxShadow: 'var(--modal-shadow)' }}
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--positive)] mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-semibold text-[var(--ink)]">
                Order Filled
              </div>
              <p className="text-[12px] text-[var(--ink-2)] mt-0.5">
                {toast.asset} {toast.type} · {fmtUsd(toast.amount)} USDC
              </p>
              <a
                href={`https://basescan.org/tx/${toast.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-1.5 sx-mono text-[11px] text-[var(--accent-text)] hover:underline"
              >
                View on BaseScan
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] rounded-[4px] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TradePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-24">
          <PixelLoader label="Loading terminal" />
        </div>
      }
    >
      <TradeTerminalContent />
    </Suspense>
  );
}
