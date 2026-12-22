'use client';

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  RefreshCw,
  Download,
  Wallet,
  ExternalLink,
  ArrowUpRight,
} from 'lucide-react';
import { useAccount } from 'wagmi';
import { useWalletModal } from '@/context/WalletModalContext';
import { useEnrichedPositions } from '@/hooks/useEnrichedPositions';
import { COIN_ICONS, SUPPORTED_ASSETS } from '@/lib/assets';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { PositionDetailDrawer } from '@/components/positions/PositionDetailDrawer';
import {
  fmtPercent,
  fmtPrice,
  fmtSignedUsd,
  fmtStrike,
  fmtUsd,
} from '@/lib/format';
import type { EnrichedPosition } from '@/types';

type StatusTab = 'all' | 'open' | 'expiring' | 'won' | 'lost';

export default function PositionsPage() {
  const { isConnected } = useAccount();
  const { openWalletModal } = useWalletModal();

  const {
    allPositions,
    openPositions,
    activeCount,
    expiredCount,
    wonCount,
    lostCount,
    estimatedActivePayout,
    isLoading,
    isFetching,
    refetch,
  } = useEnrichedPositions();

  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [assetFilter, setAssetFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'CALL' | 'PUT'>('ALL');
  const [selectedPosition, setSelectedPosition] = useState<EnrichedPosition | null>(null);
  const [nowSec, setNowSec] = useState<number>(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 60000);
    return () => clearInterval(id);
  }, []);

  const expiringSoonCount = useMemo(() => {
    return openPositions.filter(
      (p) => p.status === 'ACTIVE' && p.expiryTimestamp - nowSec <= 86400
    ).length;
  }, [openPositions, nowSec]);

  const filtered = useMemo(() => {
    return allPositions.filter((p) => {
      if (statusTab === 'open' && p.status !== 'ACTIVE' && p.status !== 'EXPIRED') {
        return false;
      }
      if (
        statusTab === 'expiring' &&
        !(p.status === 'ACTIVE' && p.expiryTimestamp - nowSec <= 86400)
      ) {
        return false;
      }
      if (statusTab === 'won' && p.status !== 'WON') return false;
      if (statusTab === 'lost' && p.status !== 'LOST') return false;
      if (assetFilter !== 'ALL' && p.asset !== assetFilter) return false;
      if (typeFilter !== 'ALL' && p.type !== typeFilter) return false;
      return true;
    });
  }, [allPositions, statusTab, assetFilter, typeFilter, nowSec]);

  const exportCsv = () => {
    if (filtered.length === 0) return;
    const headers = [
      'Date',
      'Asset',
      'Type',
      'Structure',
      'Strikes',
      'Premium_USDC',
      'Payout_USDC',
      'PnL_USDC',
      'Status',
      'Expiry',
      'Entry_Tx',
    ];
    const rows = filtered.map((p) => [
      p.createdDate,
      p.asset,
      p.type,
      p.structure,
      p.strikes.join(' / '),
      p.premium.toFixed(6),
      (p.status === 'ACTIVE' || p.status === 'EXPIRED'
        ? p.estimatedPayout
        : p.payout
      ).toFixed(6),
      (p.status === 'ACTIVE' || p.status === 'EXPIRED'
        ? p.estimatedPnl
        : p.pnl
      ).toFixed(6),
      p.status,
      p.expiry,
      p.entryTxHash || '',
    ]);
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentix-positions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isConnected) {
    return (
      <main className="max-w-5xl w-full mx-auto px-3.5 sm:px-4 lg:px-6 py-8 sm:py-12">
        <div className="sx-card p-6 sm:p-10 text-center sx-cross-grid">
          <span className="sx-eyebrow inline-flex items-center gap-1.5 mb-2">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Positions Console
          </span>
          <h1 className="sx-display text-[26px] sm:text-[32px] font-semibold text-[var(--ink)] mb-2">
            Connect your wallet
          </h1>
          <p className="text-[13.5px] sm:text-[14px] text-[var(--ink-2)] max-w-md mx-auto mb-6">
            Monitor live ITM/OTM status, spot-to-strike distance, countdowns, and full settlement history on Base.
          </p>
          <button
            type="button"
            onClick={openWalletModal}
            className="sx-btn-primary h-10 px-5 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            <span>Connect wallet</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl w-full mx-auto px-3.5 sm:px-4 lg:px-6 py-5 sm:py-7 space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <span className="sx-eyebrow inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Live Mark-to-Market &amp; Settlements
          </span>
          <h1 className="sx-display text-[26px] sm:text-[34px] font-semibold text-[var(--ink)] mt-1">
            Positions
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="sx-btn-secondary h-8 px-2.5 sm:px-3 cursor-pointer disabled:opacity-45"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
            <span className="sm:hidden">CSV</span>
          </button>
          <button
            type="button"
            onClick={refetch}
            disabled={isFetching}
            className="sx-btn-secondary h-8 px-2.5 sm:px-3 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link href="/trade" className="sx-btn-accent h-8 px-3 sm:px-3.5">
            <span>New trade</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Compact Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
        <div className="sx-card px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Active Open</div>
          <div className="sx-mono text-[18px] sm:text-[20px] font-semibold text-[var(--ink)] mt-1">
            {activeCount}
          </div>
        </div>
        <div className="sx-card px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Awaiting Settle</div>
          <div className="sx-mono text-[18px] sm:text-[20px] font-semibold text-[var(--ink-2)] mt-1">
            {expiredCount}
          </div>
        </div>
        <div className="sx-card px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Est. Open Payout</div>
          <div className="sx-mono text-[18px] sm:text-[20px] font-semibold text-[var(--accent-text)] mt-1 truncate">
            {fmtUsd(estimatedActivePayout)}
          </div>
        </div>
        <div className="sx-card px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Settled Won</div>
          <div className="sx-mono text-[18px] sm:text-[20px] font-semibold text-[var(--positive-ink)] mt-1">
            {wonCount}
          </div>
        </div>
        <div className="sx-card px-3 sm:px-4 py-2.5 sm:py-3 col-span-2 sm:col-span-1">
          <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Settled Lost</div>
          <div className="sx-mono text-[18px] sm:text-[20px] font-semibold text-[var(--negative-ink)] mt-1">
            {lostCount}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="sx-segmented overflow-x-auto max-w-full sx-no-scrollbar">
          {(
            [
              { id: 'all', label: `All (${allPositions.length})` },
              { id: 'open', label: `Open (${openPositions.length})` },
              { id: 'expiring', label: `<24h (${expiringSoonCount})` },
              { id: 'won', label: `Won (${wonCount})` },
              { id: 'lost', label: `Lost (${lostCount})` },
            ] as { id: StatusTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-active={statusTab === t.id}
              onClick={() => setStatusTab(t.id)}
              className="sx-segmented-item whitespace-nowrap"
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div className="sx-segmented overflow-x-auto max-w-full sx-no-scrollbar">
            {['ALL', ...SUPPORTED_ASSETS].map((asset) => (
              <button
                key={asset}
                type="button"
                data-active={assetFilter === asset}
                onClick={() => setAssetFilter(asset)}
                className="sx-segmented-item sx-mono text-[11px] px-2 whitespace-nowrap"
              >
                {asset}
              </button>
            ))}
          </div>

          <div className="sx-segmented">
            {(['ALL', 'CALL', 'PUT'] as const).map((t) => (
              <button
                key={t}
                type="button"
                data-active={typeFilter === t}
                onClick={() => setTypeFilter(t)}
                className="sx-segmented-item sx-mono text-[11px] px-2"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Positions Table */}
      <div className="sx-card overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex items-center justify-center">
            <PixelLoader label="Fetching on-chain positions" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <span className="sx-eyebrow block mb-1.5">No Matching Positions</span>
            <p className="text-[13px] text-[var(--ink-3)] mb-5">
              Adjust your filters or open a new position in the trading terminal.
            </p>
            <Link href="/trade" className="sx-btn-primary h-9 px-4">
              Go to Trade
            </Link>
          </div>
        ) : (
          <>
            {/* Mobile Position Cards */}
            <div className="md:hidden divide-y divide-[var(--line)]">
              {filtered.map((pos) => {
                const isOpen = pos.status === 'ACTIVE' || pos.status === 'EXPIRED';
                const displayPayout = isOpen ? pos.estimatedPayout : pos.payout;
                const displayPnl = isOpen ? pos.estimatedPnl : pos.pnl;
                const displayPct = isOpen ? pos.estimatedPnlPercent : pos.pnlPercent;
                const refSpot = isOpen ? pos.spotPrice : pos.settlementPrice;
                const distPct =
                  refSpot && pos.breakEven > 0
                    ? ((refSpot - pos.breakEven) / pos.breakEven) * 100
                    : null;
                const progressWidth =
                  pos.moneyness === 'ITM' || pos.status === 'WON'
                    ? 100
                    : distPct !== null
                      ? Math.max(8, Math.min(92, 100 - Math.abs(distPct) * 8))
                      : 25;

                return (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setSelectedPosition(pos)}
                    className="w-full text-left p-3.5 space-y-2.5 active:bg-[var(--surface-2)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {COIN_ICONS[pos.asset] && (
                          <Image
                            src={COIN_ICONS[pos.asset]}
                            alt={pos.asset}
                            width={18}
                            height={18}
                            className="object-contain shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[var(--ink)]">
                              {pos.asset}
                            </span>
                            <span
                              className={`sx-mono text-[10px] px-1.5 py-0.5 rounded-[4px] font-medium ${
                                pos.type === 'CALL'
                                  ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                                  : 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                              }`}
                            >
                              {pos.type}
                            </span>
                            <span className="sx-mono text-[10px] text-[var(--ink-3)]">
                              {pos.structure}
                            </span>
                          </div>
                          <div className="sx-mono text-[11px] text-[var(--ink-2)] mt-0.5 truncate">
                            {pos.strikes.length > 1
                              ? `$${fmtStrike(pos.strikes[0])} → $${fmtStrike(
                                  pos.strikes[pos.strikes.length - 1]
                                )}`
                              : `$${fmtStrike(pos.strike)}`}{' '}
                            · B/E ${fmtStrike(pos.breakEven)}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`sx-mono text-[13px] font-semibold ${
                            displayPnl >= 0
                              ? 'text-[var(--positive-ink)]'
                              : 'text-[var(--negative-ink)]'
                          }`}
                        >
                          {fmtSignedUsd(displayPnl)}
                        </div>
                        <div className="sx-mono text-[10px] text-[var(--ink-3)]">
                          {fmtPercent(displayPct)}
                        </div>
                      </div>
                    </div>

                    {/* Progress to Break-Even */}
                    <div>
                      <div className="flex items-center justify-between sx-mono text-[10.5px] mb-1">
                        <span className="text-[var(--ink-3)]">
                          {isOpen ? 'Spot' : 'Settled'}{' '}
                          <strong className="text-[var(--ink)] font-medium">
                            {refSpot ? `$${fmtPrice(refSpot)}` : '—'}
                          </strong>
                        </span>
                        <span className="text-[var(--ink-3)]">
                          {distPct !== null ? fmtPercent(distPct) : '—'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pos.moneyness === 'ITM' || pos.status === 'WON'
                              ? 'bg-[var(--positive)]'
                              : pos.moneyness === 'NEAR'
                                ? 'bg-[var(--warning)]'
                                : 'bg-[var(--accent)]/60'
                          }`}
                          style={{ width: `${progressWidth}%` }}
                        />
                      </div>
                    </div>

                    {/* Bottom Row: Cost / Payout / Expiry / Status */}
                    <div className="flex items-center justify-between gap-2 pt-0.5 sx-mono text-[11px]">
                      <span className="text-[var(--ink-3)]">
                        Cost <span className="text-[var(--ink-2)]">{fmtUsd(pos.premium)}</span> · Pay{' '}
                        <span className="text-[var(--ink)]">{fmtUsd(displayPayout)}</span>
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        {pos.status === 'ACTIVE' ? (
                          <CountdownTimer expiryTimestamp={pos.expiryTimestamp} compact />
                        ) : (
                          <span className="text-[var(--ink-3)]">{pos.expiry}</span>
                        )}
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-[4px] font-semibold ${
                            pos.status === 'WON' || pos.moneyness === 'ITM'
                              ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                              : pos.status === 'LOST'
                                ? 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                                : pos.moneyness === 'NEAR'
                                  ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                                  : 'bg-[var(--surface-2)] text-[var(--ink-2)]'
                          }`}
                        >
                          {isOpen ? pos.moneyness : pos.status}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-[12.5px] min-w-[820px]">
              <thead className="border-b border-[var(--line)] bg-[var(--surface-2)]/50">
                <tr className="sx-eyebrow text-[9.5px]">
                  <th className="px-4 py-3 font-medium">Contract</th>
                  <th className="px-3 py-3 font-medium">Strike(s)</th>
                  <th className="px-3 py-3 font-medium">Spot / Distance</th>
                  <th className="px-3 py-3 font-medium text-right">Premium</th>
                  <th className="px-3 py-3 font-medium text-right">Payout / Est.</th>
                  <th className="px-3 py-3 font-medium text-right">PnL</th>
                  <th className="px-3 py-3 font-medium text-right">Expiry</th>
                  <th className="px-4 py-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filtered.map((pos) => {
                  const isOpen = pos.status === 'ACTIVE' || pos.status === 'EXPIRED';
                  const displayPayout = isOpen ? pos.estimatedPayout : pos.payout;
                  const displayPnl = isOpen ? pos.estimatedPnl : pos.pnl;
                  const displayPct = isOpen ? pos.estimatedPnlPercent : pos.pnlPercent;

                  const refSpot = isOpen ? pos.spotPrice : pos.settlementPrice;
                  const distPct =
                    refSpot && pos.breakEven > 0
                      ? ((refSpot - pos.breakEven) / pos.breakEven) * 100
                      : null;

                  // Normalized progress toward break-even (0..100%)
                  const progressWidth =
                    pos.moneyness === 'ITM' || pos.status === 'WON'
                      ? 100
                      : distPct !== null
                        ? Math.max(8, Math.min(92, 100 - Math.abs(distPct) * 8))
                        : 25;

                  return (
                    <tr
                      key={pos.id}
                      onClick={() => setSelectedPosition(pos)}
                      className="hover:bg-[var(--surface-2)]/65 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          {COIN_ICONS[pos.asset] && (
                            <Image
                              src={COIN_ICONS[pos.asset]}
                              alt={pos.asset}
                              width={18}
                              height={18}
                              className="object-contain shrink-0"
                            />
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[var(--ink)]">{pos.asset}</span>
                              <span
                                className={`sx-mono text-[10px] px-1.5 py-0.5 rounded-[4px] font-medium ${
                                  pos.type === 'CALL'
                                    ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                                    : 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                                }`}
                              >
                                {pos.type}
                              </span>
                            </div>
                            <div className="sx-mono text-[10.5px] text-[var(--ink-3)] mt-0.5">
                              {pos.structure} · {pos.createdDate}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 sx-mono text-[var(--ink)]">
                        <div>
                          {pos.strikes.length > 1
                            ? `$${fmtStrike(pos.strikes[0])} → $${fmtStrike(
                                pos.strikes[pos.strikes.length - 1]
                              )}`
                            : `$${fmtStrike(pos.strike)}`}
                        </div>
                        <div className="text-[10px] text-[var(--ink-3)] mt-0.5">
                          B/E ${fmtStrike(pos.breakEven)}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="w-36">
                          <div className="flex items-center justify-between sx-mono text-[11px]">
                            <span className="text-[var(--ink)]">
                              {refSpot ? `$${fmtPrice(refSpot)}` : '—'}
                            </span>
                            {distPct !== null && (
                              <span className="text-[10px] text-[var(--ink-3)]">
                                {fmtPercent(distPct)}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                pos.moneyness === 'ITM' || pos.status === 'WON'
                                  ? 'bg-[var(--positive)]'
                                  : pos.moneyness === 'NEAR'
                                    ? 'bg-[var(--warning)]'
                                    : 'bg-[var(--accent)]/60'
                              }`}
                              style={{ width: `${progressWidth}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-right sx-mono text-[var(--ink-2)]">
                        {fmtUsd(pos.premium)}
                      </td>

                      <td className="px-3 py-3.5 text-right sx-mono font-medium text-[var(--ink)]">
                        {fmtUsd(displayPayout)}
                      </td>

                      <td className="px-3 py-3.5 text-right sx-mono">
                        <div
                          className={`font-semibold ${
                            displayPnl >= 0
                              ? 'text-[var(--positive-ink)]'
                              : 'text-[var(--negative-ink)]'
                          }`}
                        >
                          {fmtSignedUsd(displayPnl)}
                        </div>
                        <div className="text-[10px] text-[var(--ink-3)]">
                          {fmtPercent(displayPct)}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-right">
                        {pos.status === 'ACTIVE' ? (
                          <CountdownTimer expiryTimestamp={pos.expiryTimestamp} compact />
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="sx-mono text-[11px] text-[var(--ink-3)]">
                              {pos.expiry}
                            </span>
                            {(pos.closeTxHash || pos.entryTxHash) && (
                              <a
                                href={`https://basescan.org/tx/${pos.closeTxHash || pos.entryTxHash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[var(--accent-text)] hover:opacity-80"
                                title="View on BaseScan"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <span
                          className={`sx-mono text-[10px] px-2 py-0.5 rounded-[4px] font-semibold ${
                            pos.status === 'WON' || pos.moneyness === 'ITM'
                              ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                              : pos.status === 'LOST'
                                ? 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                                : pos.moneyness === 'NEAR'
                                  ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                                  : 'bg-[var(--surface-2)] text-[var(--ink-2)]'
                          }`}
                        >
                          {isOpen ? `${pos.moneyness}` : pos.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Position Detail Slide-Over Drawer */}
      <PositionDetailDrawer
        position={selectedPosition}
        onClose={() => setSelectedPosition(null)}
      />
    </main>
  );
}
