'use client';

import React from 'react';
import Image from 'next/image';
import { COIN_ICONS } from '@/lib/assets';
import { fmtSignedUsd, fmtUsd } from '@/lib/format';
import type { AssetBreakdown, StructureBreakdown } from '@/hooks/useEnrichedPositions';

interface PerformanceBreakdownProps {
  byAsset: AssetBreakdown[];
  byStructure: StructureBreakdown[];
}

export function PerformanceBreakdown({
  byAsset,
  byStructure,
}: PerformanceBreakdownProps) {
  const maxAssetVol = Math.max(...byAsset.map((a) => a.volume), 1);
  const maxStructTrades = Math.max(...byStructure.map((s) => s.trades), 1);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Breakdown by Asset */}
      <div className="sx-card p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
            <h2 className="sx-eyebrow text-[10.5px]">Exposure &amp; PnL by Asset</h2>
          </div>
          <span className="sx-mono text-[11px] text-[var(--ink-3)]">
            {byAsset.length} markets
          </span>
        </div>

        {byAsset.length === 0 ? (
          <p className="text-[12.5px] text-[var(--ink-3)] py-6 text-center">
            No market activity recorded yet.
          </p>
        ) : (
          <div className="space-y-3.5">
            {byAsset.map((row) => {
              const barPct = Math.max(4, (row.volume / maxAssetVol) * 100);
              return (
                <div key={row.asset} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[12px] sm:text-[12.5px]">
                    <div className="flex items-center gap-2 min-w-0">
                      {COIN_ICONS[row.asset] && (
                        <Image
                          src={COIN_ICONS[row.asset]}
                          alt={row.asset}
                          width={16}
                          height={16}
                          className="object-contain shrink-0"
                        />
                      )}
                      <span className="font-semibold text-[var(--ink)]">{row.asset}</span>
                      <span className="sx-mono text-[10.5px] sm:text-[11px] text-[var(--ink-3)] truncate">
                        {row.trades} {row.trades === 1 ? 'trade' : 'trades'} ·{' '}
                        {row.settled > 0 ? `${row.winRate.toFixed(0)}% win` : 'open'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 sm:gap-3 sx-mono text-[11.5px] sm:text-[12px] shrink-0">
                      <span className="text-[var(--ink-2)]">{fmtUsd(row.volume)}</span>
                      <span
                        className={`font-semibold sm:w-20 text-right ${
                          row.netPnl >= 0
                            ? 'text-[var(--positive-ink)]'
                            : 'text-[var(--negative-ink)]'
                        }`}
                      >
                        {fmtSignedUsd(row.netPnl)}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Breakdown by Option Structure */}
      <div className="sx-card p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
            <h2 className="sx-eyebrow text-[10.5px]">Performance by Structure</h2>
          </div>
          <span className="sx-mono text-[11px] text-[var(--ink-3)]">
            {byStructure.length} types
          </span>
        </div>

        {byStructure.length === 0 ? (
          <p className="text-[12.5px] text-[var(--ink-3)] py-6 text-center">
            Trade Vanilla, Spread, Butterfly, or Condor contracts to compare performance.
          </p>
        ) : (
          <div className="space-y-3.5">
            {byStructure.map((row) => {
              const barPct = Math.max(4, (row.trades / maxStructTrades) * 100);
              return (
                <div key={row.structure} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[12px] sm:text-[12.5px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-[var(--ink)]">{row.structure}</span>
                      <span className="sx-mono text-[10.5px] sm:text-[11px] text-[var(--ink-3)] truncate">
                        {row.trades} {row.trades === 1 ? 'trade' : 'trades'} ·{' '}
                        {row.settled > 0 ? `${row.winRate.toFixed(0)}% win` : 'unsettled'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 sm:gap-3 sx-mono text-[11.5px] sm:text-[12px] shrink-0">
                      <span className="text-[var(--ink-2)]">{fmtUsd(row.volume)}</span>
                      <span
                        className={`font-semibold sm:w-20 text-right ${
                          row.netPnl >= 0
                            ? 'text-[var(--positive-ink)]'
                            : 'text-[var(--negative-ink)]'
                        }`}
                      >
                        {fmtSignedUsd(row.netPnl)}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
