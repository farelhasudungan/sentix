'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, ExternalLink, Wallet } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useWalletModal } from '@/context/WalletModalContext';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { fmtStrike, fmtSignedUsd, fmtUsd, fmtPercent } from '@/lib/format';
import type { EnrichedPosition } from '@/types';

interface TradePositionsPanelProps {
  openPositions: EnrichedPosition[];
  historyPositions: EnrichedPosition[];
  isLoading: boolean;
  onSelectAsset?: (asset: string) => void;
}

export function TradePositionsPanel({
  openPositions,
  historyPositions,
  isLoading,
  onSelectAsset,
}: TradePositionsPanelProps) {
  const [tab, setTab] = useState<'positions' | 'history'>('positions');
  const { isConnected } = useAccount();
  const { openWalletModal } = useWalletModal();

  const rows = tab === 'positions' ? openPositions : historyPositions;

  return (
    <div className="flex flex-col min-h-[190px] lg:min-h-0 lg:h-full border-t border-[var(--line)] bg-[var(--surface)] shrink-0">
      {/* Header Tabs */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 h-10 border-b border-[var(--line)] shrink-0">
        <div className="flex items-center gap-3.5 sm:gap-5 h-full">
          <button
            type="button"
            onClick={() => setTab('positions')}
            className={`relative h-full inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
              tab === 'positions' ? 'text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <span>Positions</span>
            {openPositions.length > 0 && (
              <span className="sx-mono text-[10px] px-1.5 py-px rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                {openPositions.length}
              </span>
            )}
            {tab === 'positions' && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[var(--accent)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('history')}
            className={`relative h-full inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
              tab === 'history' ? 'text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <span>History</span>
            {historyPositions.length > 0 && (
              <span className="sx-mono text-[10px] text-[var(--ink-3)]">
                ({historyPositions.length})
              </span>
            )}
            {tab === 'history' && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[var(--accent)]" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <Link
            href="/positions"
            className="text-[11.5px] text-[var(--ink-3)] hover:text-[var(--ink)] inline-flex items-center gap-0.5 transition-colors"
          >
            <span className="hidden sm:inline">All positions</span>
            <span className="sm:hidden">All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/portfolio"
            className="text-[11.5px] text-[var(--accent-text)] hover:underline inline-flex items-center gap-0.5 font-medium"
          >
            <span>Portfolio</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {!isConnected ? (
          <div className="h-full min-h-[140px] flex flex-col items-center justify-center px-4 py-6 text-center">
            <p className="text-[12.5px] text-[var(--ink-2)] mb-2">
              Connect a wallet to view your {tab === 'positions' ? 'open positions' : 'trade history'}.
            </p>
            <button
              type="button"
              onClick={openWalletModal}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Connect wallet</span>
            </button>
          </div>
        ) : isLoading ? (
          <div className="h-full min-h-[140px] flex items-center justify-center">
            <PixelLoader size="sm" label="Syncing positions" />
          </div>
        ) : rows.length === 0 ? (
          <div className="h-full min-h-[140px] flex flex-col items-center justify-center px-4 py-6 text-center">
            <span className="sx-eyebrow mb-1">
              {tab === 'positions' ? 'No Open Positions' : 'No Settled History'}
            </span>
            <p className="text-[12px] text-[var(--ink-3)] max-w-xs">
              {tab === 'positions'
                ? 'Select an expiry and strategy above to open your first Base option.'
                : 'Completed and settled options will appear here with realized PnL.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Compact Card List */}
            <div className="md:hidden divide-y divide-[var(--line)]">
              {rows.slice(0, 10).map((pos) => {
                const pnlVal = tab === 'positions' ? pos.estimatedPnl : pos.pnl;
                const pnlPct = tab === 'positions' ? pos.estimatedPnlPercent : pos.pnlPercent;
                const isProfit = pnlVal >= 0;
                const strikeLabel =
                  pos.strikes.length > 1
                    ? `$${fmtStrike(pos.strikes[0])} → $${fmtStrike(pos.strikes[pos.strikes.length - 1])}`
                    : `$${fmtStrike(pos.strike)}`;

                return (
                  <div
                    key={pos.id}
                    onClick={() => onSelectAsset?.(pos.asset)}
                    className="px-3.5 py-3 flex items-center justify-between gap-3 active:bg-[var(--surface-2)] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-[var(--ink)]">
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
                        {strikeLabel} · {fmtUsd(pos.premium)}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`sx-mono text-[12.5px] font-semibold ${
                          isProfit ? 'text-[var(--positive-ink)]' : 'text-[var(--negative-ink)]'
                        }`}
                      >
                        {fmtSignedUsd(pnlVal)}{' '}
                        <span className="text-[10px] font-normal text-[var(--ink-3)]">
                          ({fmtPercent(pnlPct)})
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-end gap-1.5">
                        {tab === 'positions' && pos.status === 'ACTIVE' && (
                          <CountdownTimer expiryTimestamp={pos.expiryTimestamp} compact />
                        )}
                        <span
                          className={`sx-mono text-[9.5px] px-1.5 py-0.5 rounded-[4px] font-medium ${
                            pos.moneyness === 'ITM' || pos.status === 'WON'
                              ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                              : pos.status === 'LOST'
                                ? 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                                : pos.moneyness === 'NEAR'
                                  ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                                  : 'bg-[var(--surface-2)] text-[var(--ink-3)]'
                          }`}
                        >
                          {tab === 'positions' ? pos.moneyness : pos.status}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <table className="hidden md:table w-full text-left text-[12px] min-w-[560px]">
            <thead className="sticky top-0 bg-[var(--surface)] border-b border-[var(--line)] z-10">
              <tr className="sx-eyebrow text-[9.5px]">
                <th className="px-4 py-2 font-medium">Contract</th>
                <th className="px-3 py-2 font-medium">Strike(s)</th>
                <th className="px-3 py-2 font-medium text-right">Cost</th>
                <th className="px-3 py-2 font-medium text-right">
                  {tab === 'positions' ? 'Est. PnL (Live)' : 'Realized PnL'}
                </th>
                <th className="px-3 py-2 font-medium text-right">Status</th>
                <th className="px-4 py-2 font-medium text-right">
                  {tab === 'positions' ? 'Expiry' : 'Tx'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {rows.slice(0, 12).map((pos) => {
                const pnlVal = tab === 'positions' ? pos.estimatedPnl : pos.pnl;
                const pnlPct = tab === 'positions' ? pos.estimatedPnlPercent : pos.pnlPercent;
                const isProfit = pnlVal >= 0;
                const strikeLabel =
                  pos.strikes.length > 1
                    ? `$${fmtStrike(pos.strikes[0])} → $${fmtStrike(pos.strikes[pos.strikes.length - 1])}`
                    : `$${fmtStrike(pos.strike)}`;

                return (
                  <tr
                    key={pos.id}
                    onClick={() => onSelectAsset?.(pos.asset)}
                    className="hover:bg-[var(--surface-2)]/70 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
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
                        <span className="sx-mono text-[10px] text-[var(--ink-3)]">
                          {pos.structure}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 sx-mono text-[var(--ink)]">{strikeLabel}</td>
                    <td className="px-3 py-2.5 text-right sx-mono text-[var(--ink-2)]">
                      {fmtUsd(pos.premium)}
                    </td>
                    <td className="px-3 py-2.5 text-right sx-mono">
                      <span
                        className={`font-medium ${
                          isProfit ? 'text-[var(--positive-ink)]' : 'text-[var(--negative-ink)]'
                        }`}
                      >
                        {fmtSignedUsd(pnlVal)}
                      </span>
                      <span className="text-[10px] text-[var(--ink-3)] ml-1.5">
                        ({fmtPercent(pnlPct)})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {tab === 'positions' ? (
                        <span
                          className={`sx-mono text-[10px] px-1.5 py-0.5 rounded-[4px] font-medium ${
                            pos.moneyness === 'ITM'
                              ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                              : pos.moneyness === 'NEAR'
                                ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                                : 'bg-[var(--surface-2)] text-[var(--ink-3)]'
                          }`}
                        >
                          {pos.moneyness}
                        </span>
                      ) : (
                        <span
                          className={`sx-mono text-[10px] px-1.5 py-0.5 rounded-[4px] font-medium ${
                            pos.status === 'WON'
                              ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                              : 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                          }`}
                        >
                          {pos.status}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {tab === 'positions' ? (
                        pos.status === 'ACTIVE' ? (
                          <CountdownTimer expiryTimestamp={pos.expiryTimestamp} compact />
                        ) : (
                          <span className="sx-mono text-[10.5px] text-[var(--warning-ink)]">
                            Settling
                          </span>
                        )
                      ) : pos.closeTxHash || pos.entryTxHash ? (
                        <a
                          href={`https://basescan.org/tx/${pos.closeTxHash || pos.entryTxHash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 sx-mono text-[10.5px] text-[var(--accent-text)] hover:underline"
                        >
                          <span>Tx</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[var(--ink-3)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        )}
      </div>
    </div>
  );
}
