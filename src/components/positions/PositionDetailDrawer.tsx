'use client';

import React from 'react';
import Link from 'next/link';
import { X, ExternalLink, ArrowUpRight } from 'lucide-react';
import type { EnrichedPosition } from '@/types';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import {
  fmtPercent,
  fmtPrice,
  fmtSignedUsd,
  fmtStrike,
  fmtUsd,
} from '@/lib/format';

interface PositionDetailDrawerProps {
  position: EnrichedPosition | null;
  onClose: () => void;
}

export function PositionDetailDrawer({
  position,
  onClose,
}: PositionDetailDrawerProps) {
  if (!position) return null;

  const isOpen = position.status === 'ACTIVE' || position.status === 'EXPIRED';
  const displayPnl = isOpen ? position.estimatedPnl : position.pnl;
  const displayPct = isOpen ? position.estimatedPnlPercent : position.pnlPercent;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-stretch sm:justify-end bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[88dvh] sm:max-h-none sm:h-full bg-[var(--surface)] border-t sm:border-t-0 sm:border-l border-[var(--line-strong)] rounded-t-[16px] sm:rounded-none flex flex-col overflow-hidden"
        style={{ boxShadow: 'var(--modal-shadow)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Bottom-Sheet Drag Indicator */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-[var(--line-strong)]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4 border-b border-[var(--line)] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
              <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                {position.asset} {position.type} · {position.structure}
              </h2>
            </div>
            <p className="sx-mono text-[11px] text-[var(--ink-3)] mt-0.5">
              Opened {position.createdDate} · Expires {position.expiry}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close position details"
            className="w-7 h-7 rounded-[6px] text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* PnL Hero Card */}
          <div className="rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="sx-eyebrow">
                {isOpen ? 'Estimated Mark-to-Market PnL' : 'Realized Settlement PnL'}
              </span>
              <span
                className={`sx-mono text-[10px] px-2 py-0.5 rounded-[4px] font-semibold ${
                  position.status === 'WON' || position.moneyness === 'ITM'
                    ? 'bg-[var(--positive-soft)] text-[var(--positive-ink)]'
                    : position.status === 'LOST'
                      ? 'bg-[var(--negative-soft)] text-[var(--negative-ink)]'
                      : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                }`}
              >
                {isOpen ? `${position.status} · ${position.moneyness}` : position.status}
              </span>
            </div>

            <div
              className={`sx-display sx-mono text-[28px] font-semibold mt-2 ${
                displayPnl >= 0
                  ? 'text-[var(--positive-ink)]'
                  : 'text-[var(--negative-ink)]'
              }`}
            >
              {fmtSignedUsd(displayPnl)}
            </div>
            <div className="sx-mono text-[12px] text-[var(--ink-2)] mt-0.5">
              {fmtPercent(displayPct)} ROI ·{' '}
              {isOpen
                ? `Est. payout ${fmtUsd(position.estimatedPayout)}`
                : `Settled payout ${fmtUsd(position.payout)}`}
            </div>
          </div>

          {/* Contract Specs Grid */}
          <div className="rounded-[10px] border border-[var(--line)] divide-y divide-[var(--line)] text-[12.5px]">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[var(--ink-3)]">Strike Price(s)</span>
              <span className="sx-mono font-semibold text-[var(--ink)]">
                {position.strikes.map((s) => `$${fmtStrike(s)}`).join(' → ')}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[var(--ink-3)]">
                {isOpen ? 'Current Spot' : 'Settlement Price'}
              </span>
              <span className="sx-mono font-semibold text-[var(--ink)]">
                {isOpen
                  ? position.spotPrice
                    ? `$${fmtPrice(position.spotPrice)}`
                    : '—'
                  : position.settlementPrice
                    ? `$${fmtPrice(position.settlementPrice)}`
                    : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[var(--ink-3)]">Break-Even</span>
              <span className="sx-mono font-semibold text-[var(--ink)]">
                ${fmtStrike(position.breakEven)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[var(--ink-3)]">Premium Paid</span>
              <span className="sx-mono font-semibold text-[var(--ink)]">
                {fmtUsd(position.premium)} USDC
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[var(--ink-3)]">Contracts</span>
              <span className="sx-mono font-semibold text-[var(--ink)]">
                {position.numContracts.toFixed(6)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[var(--ink-3)]">Expiry</span>
              <span className="sx-mono text-[var(--ink)]">
                {position.status === 'ACTIVE' ? (
                  <CountdownTimer expiryTimestamp={position.expiryTimestamp} />
                ) : (
                  position.expiry
                )}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[var(--ink-3)]">Option Contract</span>
              <a
                href={`https://basescan.org/address/${position.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="sx-mono text-[11.5px] text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
              >
                {position.id.slice(0, 8)}...{position.id.slice(-6)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* On-Chain Links */}
          <div className="space-y-2">
            <span className="sx-eyebrow block">On-Chain Transactions</span>
            <div className="flex flex-wrap gap-2">
              {position.entryTxHash && (
                <a
                  href={`https://basescan.org/tx/${position.entryTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sx-btn-secondary h-8 px-3 text-[12px]"
                >
                  <span>Entry Transaction</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {position.closeTxHash && (
                <a
                  href={`https://basescan.org/tx/${position.closeTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sx-btn-secondary h-8 px-3 text-[12px]"
                >
                  <span>Settlement Transaction</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 border-t border-[var(--line)] bg-[var(--surface-2)]/40 shrink-0">
          <Link
            href={`/trade?asset=${position.asset}`}
            onClick={onClose}
            className="sx-btn-accent w-full h-10"
          >
            <span>Trade {position.asset} Options</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
