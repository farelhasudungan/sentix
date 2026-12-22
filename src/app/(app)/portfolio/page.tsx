'use client';

import React from 'react';
import Link from 'next/link';
import { RefreshCw, ArrowUpRight, Wallet, ChevronRight } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useWalletModal } from '@/context/WalletModalContext';
import { useEnrichedPositions } from '@/hooks/useEnrichedPositions';
import { useUsdcBalance } from '@/hooks/useUsdcBalance';
import { EquityCurveChart } from '@/components/portfolio/EquityCurveChart';
import { PerformanceBreakdown } from '@/components/portfolio/PerformanceBreakdown';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { fmtPercent, fmtSignedUsd, fmtStrike, fmtUsd } from '@/lib/format';

export default function PortfolioPage() {
  const { isConnected } = useAccount();
  const { openWalletModal } = useWalletModal();
  const { usdcFormatted } = useUsdcBalance();

  const {
    openPositions,
    historyPositions,
    activeCount,
    wonCount,
    lostCount,
    settledCount,
    netSettledPnl,
    activeExposure,
    estimatedActivePayout,
    estimatedActivePnl,
    totalVolume,
    winRate,
    profitFactor,
    byAsset,
    byStructure,
    equitySeries,
    isLoading,
    isFetching,
    refetch,
  } = useEnrichedPositions();

  if (!isConnected) {
    return (
      <main className="max-w-5xl w-full mx-auto px-3.5 sm:px-4 lg:px-6 py-8 sm:py-12">
        <div className="sx-card p-6 sm:p-10 text-center sx-cross-grid">
          <span className="sx-eyebrow inline-flex items-center gap-1.5 mb-2">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Portfolio Analytics
          </span>
          <h1 className="sx-display text-[26px] sm:text-[32px] font-semibold text-[var(--ink)] mb-2">
            Connect your wallet
          </h1>
          <p className="text-[13.5px] sm:text-[14px] text-[var(--ink-2)] max-w-md mx-auto mb-6">
            Track realized PnL curves, active Base options exposure, win rate, and per-structure performance.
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
    <main className="max-w-6xl w-full mx-auto px-3.5 sm:px-4 lg:px-6 py-5 sm:py-7 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <span className="sx-eyebrow inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Account Overview · Base Network
          </span>
          <h1 className="sx-display text-[26px] sm:text-[34px] font-semibold text-[var(--ink)] mt-1">
            Portfolio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-2.5 sm:px-3 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[12px]">
            <span className="text-[var(--ink-3)] mr-1.5 sm:mr-2">Wallet</span>
            <span className="sx-mono font-semibold text-[var(--ink)]">${usdcFormatted}</span>
            <span className="sx-mono text-[10px] text-[var(--ink-3)] ml-1">USDC</span>
          </div>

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
            <span>Open trade</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="sx-card py-24 flex items-center justify-center">
          <PixelLoader label="Syncing portfolio telemetry" />
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {/* Net Settled PnL */}
            <div className="sx-card p-3.5 sm:p-4">
              <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Net Settled PnL</div>
              <div
                className={`sx-display sx-mono text-[20px] sm:text-[26px] font-semibold mt-1.5 sm:mt-2 truncate ${
                  netSettledPnl >= 0
                    ? 'text-[var(--positive-ink)]'
                    : 'text-[var(--negative-ink)]'
                }`}
              >
                {fmtSignedUsd(netSettledPnl)}
              </div>
              <div className="sx-mono text-[10.5px] sm:text-[11px] text-[var(--ink-3)] mt-1.5">
                {settledCount} settled · {wonCount}W / {lostCount}L
              </div>
            </div>

            {/* Active Exposure */}
            <div className="sx-card p-3.5 sm:p-4">
              <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Active Exposure</div>
              <div className="sx-display sx-mono text-[20px] sm:text-[26px] font-semibold text-[var(--ink)] mt-1.5 sm:mt-2 truncate">
                {fmtUsd(activeExposure)}
              </div>
              <div className="sx-mono text-[10.5px] sm:text-[11px] text-[var(--ink-3)] mt-1.5 flex flex-wrap items-center justify-between gap-1">
                <span>{activeCount} open</span>
                <span
                  className={
                    estimatedActivePnl >= 0
                      ? 'text-[var(--positive-ink)]'
                      : 'text-[var(--ink-2)]'
                  }
                >
                  Est. {fmtUsd(estimatedActivePayout)}
                </span>
              </div>
            </div>

            {/* Win Rate */}
            <div className="sx-card p-3.5 sm:p-4">
              <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Win Rate</div>
              <div className="sx-display sx-mono text-[20px] sm:text-[26px] font-semibold text-[var(--ink)] mt-1.5 sm:mt-2">
                {settledCount > 0 ? `${winRate.toFixed(1)}%` : '—'}
              </div>
              <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${Math.min(100, winRate)}%` }}
                />
              </div>
            </div>

            {/* Volume & Profit Factor */}
            <div className="sx-card p-3.5 sm:p-4">
              <div className="sx-eyebrow text-[9.5px] sm:text-[10px]">Premium Deployed</div>
              <div className="sx-display sx-mono text-[20px] sm:text-[26px] font-semibold text-[var(--ink)] mt-1.5 sm:mt-2 truncate">
                {fmtUsd(totalVolume)}
              </div>
              <div className="sx-mono text-[10.5px] sm:text-[11px] text-[var(--ink-3)] mt-1.5">
                PF:{' '}
                <span className="text-[var(--ink)] font-medium">
                  {profitFactor === Infinity
                    ? '∞'
                    : profitFactor > 0
                      ? profitFactor.toFixed(2)
                      : '—'}
                </span>
              </div>
            </div>
          </section>

          {/* Cumulative PnL Curve */}
          <EquityCurveChart series={equitySeries} />

          {/* Asset & Structure Breakdown */}
          <PerformanceBreakdown byAsset={byAsset} byStructure={byStructure} />

          {/* Recent Settlements & Open Contracts Quick List */}
          <section className="sx-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-[var(--line)]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
                <h2 className="sx-eyebrow text-[10.5px]">Recent Activity</h2>
              </div>
              <Link
                href="/positions"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-text)] hover:underline shrink-0"
              >
                <span className="hidden sm:inline">Inspect all positions</span>
                <span className="sm:hidden">All positions</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {openPositions.length === 0 && historyPositions.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <p className="text-[13px] text-[var(--ink-2)] mb-3">
                  No options trades found for this wallet on Sentix yet.
                </p>
                <Link href="/trade" className="sx-btn-primary h-9 px-4">
                  Go to Trading Terminal
                </Link>
              </div>
            ) : (
              <>
                {/* Mobile Recent Activity Cards */}
                <div className="md:hidden divide-y divide-[var(--line)]">
                  {[...openPositions, ...historyPositions].slice(0, 8).map((p) => {
                    const isOpen = p.status === 'ACTIVE' || p.status === 'EXPIRED';
                    const displayPnl = isOpen ? p.estimatedPnl : p.pnl;
                    const displayPct = isOpen ? p.estimatedPnlPercent : p.pnlPercent;
                    const strikesStr =
                      p.strikes.length > 1
                        ? `$${fmtStrike(p.strikes[0])} → $${fmtStrike(
                            p.strikes[p.strikes.length - 1]
                          )}`
                        : `$${fmtStrike(p.strike)}`;

                    return (
                      <Link
                        key={p.id}
                        href="/positions"
                        className="px-4 py-3 flex items-center justify-between gap-3 active:bg-[var(--surface-2)]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-[var(--ink)]">
                              {p.asset}
                            </span>
                            <span
                              className={`sx-mono text-[10px] px-1.5 py-0.5 rounded-[4px] ${
                                p.type === 'CALL'
                                  ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                                  : 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                              }`}
                            >
                              {p.type}
                            </span>
                            <span className="sx-mono text-[10px] text-[var(--ink-3)]">
                              {p.structure}
                            </span>
                          </div>
                          <div className="sx-mono text-[11px] text-[var(--ink-2)] mt-0.5 truncate">
                            {strikesStr} · {p.createdDate}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`sx-mono text-[12.5px] font-semibold ${
                              displayPnl >= 0
                                ? 'text-[var(--positive-ink)]'
                                : 'text-[var(--negative-ink)]'
                            }`}
                          >
                            {fmtSignedUsd(displayPnl)}{' '}
                            <span className="text-[10px] font-normal text-[var(--ink-3)]">
                              ({fmtPercent(displayPct)})
                            </span>
                          </div>
                          <span
                            className={`inline-block mt-0.5 sx-mono text-[9.5px] px-1.5 py-0.5 rounded-[4px] font-medium ${
                              p.status === 'WON' || p.moneyness === 'ITM'
                                ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                                : p.status === 'LOST'
                                  ? 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                                  : p.status === 'ACTIVE'
                                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                    : 'bg-[var(--surface-2)] text-[var(--ink-3)]'
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-[12.5px] min-w-[640px]">
                  <thead className="border-b border-[var(--line)] bg-[var(--surface-2)]/40">
                    <tr className="sx-eyebrow text-[9.5px]">
                      <th className="px-5 py-2.5 font-medium">Date</th>
                      <th className="px-3 py-2.5 font-medium">Contract</th>
                      <th className="px-3 py-2.5 font-medium">Strike(s)</th>
                      <th className="px-3 py-2.5 font-medium text-right">Premium</th>
                      <th className="px-3 py-2.5 font-medium text-right">PnL / Est.</th>
                      <th className="px-5 py-2.5 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {[...openPositions, ...historyPositions].slice(0, 8).map((p) => {
                      const isOpen = p.status === 'ACTIVE' || p.status === 'EXPIRED';
                      const displayPnl = isOpen ? p.estimatedPnl : p.pnl;
                      const displayPct = isOpen ? p.estimatedPnlPercent : p.pnlPercent;
                      const strikesStr =
                        p.strikes.length > 1
                          ? `$${fmtStrike(p.strikes[0])} → $${fmtStrike(
                              p.strikes[p.strikes.length - 1]
                            )}`
                          : `$${fmtStrike(p.strike)}`;

                      return (
                        <tr key={p.id} className="hover:bg-[var(--surface-2)]/60">
                          <td className="px-5 py-3 sx-mono text-[11.5px] text-[var(--ink-3)]">
                            {p.createdDate}
                          </td>
                          <td className="px-3 py-3">
                            <span className="font-semibold text-[var(--ink)] mr-2">{p.asset}</span>
                            <span
                              className={`sx-mono text-[10px] px-1.5 py-0.5 rounded-[4px] ${
                                p.type === 'CALL'
                                  ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                                  : 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                              }`}
                            >
                              {p.type}
                            </span>
                            <span className="sx-mono text-[10.5px] text-[var(--ink-3)] ml-2">
                              {p.structure}
                            </span>
                          </td>
                          <td className="px-3 py-3 sx-mono text-[var(--ink)]">{strikesStr}</td>
                          <td className="px-3 py-3 text-right sx-mono text-[var(--ink-2)]">
                            {fmtUsd(p.premium)}
                          </td>
                          <td className="px-3 py-3 text-right sx-mono">
                            <span
                              className={`font-semibold ${
                                displayPnl >= 0
                                  ? 'text-[var(--positive-ink)]'
                                  : 'text-[var(--negative-ink)]'
                              }`}
                            >
                              {fmtSignedUsd(displayPnl)}
                            </span>
                            <span className="text-[10.5px] text-[var(--ink-3)] ml-1.5">
                              ({fmtPercent(displayPct)})
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span
                              className={`sx-mono text-[10px] px-2 py-0.5 rounded-[4px] font-medium ${
                                p.status === 'WON' || p.moneyness === 'ITM'
                                  ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                                  : p.status === 'LOST'
                                    ? 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                                    : p.status === 'ACTIVE'
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                      : 'bg-[var(--surface-2)] text-[var(--ink-3)]'
                              }`}
                            >
                              {p.status}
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
          </section>
        </>
      )}
    </main>
  );
}
