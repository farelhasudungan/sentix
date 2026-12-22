'use client';

import React, { useMemo, useState } from 'react';
import type { Option } from '@/types';
import { fmtStrike, fmtShortStrike, fmtMultiple, fmtUsdcPrecise } from '@/lib/format';

interface ChainStrategyPickerProps {
  asset: string;
  spotPrice: number;
  options: Option[];
  selectedOption: Option | null;
  onSelectOption: (option: Option) => void;
  showGreeks: boolean;
  onToggleGreeks: () => void;
}

export function ChainStrategyPicker({
  asset,
  spotPrice,
  options,
  selectedOption,
  onSelectOption,
  showGreeks,
  onToggleGreeks,
}: ChainStrategyPickerProps) {
  const [subTab, setSubTab] = useState<'vanilla' | 'multi'>('vanilla');
  const [showAllStrikes, setShowAllStrikes] = useState(false);

  const { rowsAboveSpot, rowsBelowSpot, rangeOptions, spreadOptions } = useMemo(() => {
    const vanillas = options.filter((o) => o.structure === 'Vanilla');
    const byStrike = new Map<number, { strike: number; call?: Option; put?: Option }>();

    for (const opt of vanillas) {
      const entry = byStrike.get(opt.strike) ?? { strike: opt.strike };
      if (opt.type === 'CALL') entry.call = opt;
      else entry.put = opt;
      byStrike.set(opt.strike, entry);
    }

    const sorted = Array.from(byStrike.values()).sort((a, b) => b.strike - a.strike);
    const above = sorted.filter((r) => r.strike >= spotPrice);
    const below = sorted.filter((r) => r.strike < spotPrice);

    const ranges = options
      .filter((o) => o.structure === 'Butterfly' || o.structure === 'Condor')
      .sort((a, b) => a.strikes[0] - b.strikes[0]);

    const spreads = options
      .filter((o) => o.structure === 'Spread')
      .sort((a, b) => a.strike - b.strike);

    return {
      rowsAboveSpot: above,
      rowsBelowSpot: below,
      rangeOptions: ranges,
      spreadOptions: spreads,
    };
  }, [options, spotPrice]);

  const vanillaCount = rowsAboveSpot.length + rowsBelowSpot.length;
  const multiCount = rangeOptions.length + spreadOptions.length;

  // Automatically surface Ranges & spreads when an expiry only lists multi-leg contracts
  const activeTab =
    subTab === 'vanilla' && vanillaCount === 0 && multiCount > 0 ? 'multi' : subTab;

  const visibleAbove = showAllStrikes ? rowsAboveSpot : rowsAboveSpot.slice(-5);
  const visibleBelow = showAllStrikes ? rowsBelowSpot : rowsBelowSpot.slice(0, 5);
  const hiddenCount =
    Math.max(0, rowsAboveSpot.length - visibleAbove.length) +
    Math.max(0, rowsBelowSpot.length - visibleBelow.length);

  const renderRow = (row: { strike: number; call?: Option; put?: Option }) => {
    const callSelected =
      row.call && selectedOption?.raw.signature === row.call.raw.signature;
    const putSelected =
      row.put && selectedOption?.raw.signature === row.put.raw.signature;
    const distPct =
      spotPrice > 0 ? ((row.strike - spotPrice) / spotPrice) * 100 : 0;

    return (
      <div
        key={row.strike}
        className="grid grid-cols-[1fr_76px_1fr] sm:grid-cols-[1fr_92px_1fr] items-center gap-1.5 sm:gap-2 py-1 px-0.5 sm:px-1 hover:bg-[var(--surface-2)]/60 rounded-[6px] transition-colors"
      >
        {/* Call Cell */}
        <div className="min-w-0">
          {row.call ? (
            <button
              type="button"
              onClick={() => onSelectOption(row.call!)}
              className={`w-full px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-[5px] border text-left flex items-center justify-between gap-1 transition-all cursor-pointer ${
                callSelected
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold shadow-sm'
                  : 'bg-[var(--positive-soft)] border-[var(--positive-border)] text-[var(--positive-ink)] hover:brightness-95'
              }`}
            >
              <span className="sx-mono text-[11px] sm:text-[11.5px] font-medium truncate">
                {fmtUsdcPrecise(row.call.pricePerContract)}
              </span>
              <span
                className={`sx-mono text-[10px] shrink-0 ${
                  callSelected ? 'text-white/85' : 'text-[var(--ink-3)]'
                }`}
              >
                {showGreeks && row.call.greeks
                  ? `Δ${row.call.greeks.delta.toFixed(2)}`
                  : `${Math.round(row.call.leverage)}×`}
              </span>
            </button>
          ) : (
            <div className="h-[34px] sm:h-[30px] flex items-center justify-center rounded-[5px] bg-[var(--surface-2)]/40 sx-mono text-[11px] text-[var(--ink-3)]/50">
              —
            </div>
          )}
        </div>

        {/* Center Strike + % Move */}
        <div className="text-center leading-tight">
          <div className="sx-mono text-[11.5px] sm:text-[12px] font-semibold text-[var(--ink)]">
            ${fmtStrike(row.strike)}
          </div>
          <div className="sx-mono text-[9.5px] text-[var(--ink-3)]">
            {distPct >= 0 ? '+' : ''}
            {distPct.toFixed(1)}%
          </div>
        </div>

        {/* Put Cell */}
        <div className="min-w-0">
          {row.put ? (
            <button
              type="button"
              onClick={() => onSelectOption(row.put!)}
              className={`w-full px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-[5px] border text-left flex items-center justify-between gap-1 transition-all cursor-pointer ${
                putSelected
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold shadow-sm'
                  : 'bg-[var(--negative-soft)] border-[var(--negative-border)] text-[var(--negative-ink)] hover:brightness-95'
              }`}
            >
              <span className="sx-mono text-[11px] sm:text-[11.5px] font-medium truncate">
                {fmtUsdcPrecise(row.put.pricePerContract)}
              </span>
              <span
                className={`sx-mono text-[10px] shrink-0 ${
                  putSelected ? 'text-white/85' : 'text-[var(--ink-3)]'
                }`}
              >
                {showGreeks && row.put.greeks
                  ? `Δ${row.put.greeks.delta.toFixed(2)}`
                  : `${Math.round(row.put.leverage)}×`}
              </span>
            </button>
          ) : (
            <div className="h-[34px] sm:h-[30px] flex items-center justify-center rounded-[5px] bg-[var(--surface-2)]/40 sx-mono text-[11px] text-[var(--ink-3)]/50">
              —
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Sub-tabs + Greeks toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3.5 border-b border-[var(--line)] flex-1">
          <button
            type="button"
            onClick={() => setSubTab('vanilla')}
            className={`relative pb-2 text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'vanilla' ? 'text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <span>Calls &amp; puts</span>
            <span className="sx-mono text-[10px] px-1.5 py-px rounded-[4px] bg-[var(--surface-2)] text-[var(--ink-3)]">
              {vanillaCount}
            </span>
            {activeTab === 'vanilla' && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[var(--accent)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('multi')}
            className={`relative pb-2 text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'multi' ? 'text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <span>Ranges &amp; spreads</span>
            <span className="sx-mono text-[10px] px-1.5 py-px rounded-[4px] bg-[var(--surface-2)] text-[var(--ink-3)]">
              {multiCount}
            </span>
            {activeTab === 'multi' && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[var(--accent)]" />
            )}
          </button>
        </div>

        {activeTab === 'vanilla' && (
          <button
            type="button"
            onClick={onToggleGreeks}
            className={`sx-mono text-[10px] px-2 py-1 rounded-[5px] border transition-colors cursor-pointer ${
              showGreeks
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] font-medium'
                : 'bg-[var(--surface-2)] border-[var(--line)] text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            {showGreeks ? 'Greeks ✓' : 'Greeks'}
          </button>
        )}
      </div>

      {activeTab === 'vanilla' ? (
        rowsAboveSpot.length === 0 && rowsBelowSpot.length === 0 ? (
          <div className="py-6 text-center text-[12px] text-[var(--ink-3)]">
            No vanilla calls or puts listed for this expiry.
          </div>
        ) : (
          <div>
            {/* Column Header */}
            <div className="grid grid-cols-[1fr_76px_1fr] sm:grid-cols-[1fr_92px_1fr] items-center gap-1.5 sm:gap-2 px-0.5 sm:px-1 pb-1.5 sx-eyebrow text-[9.5px]">
              <span className="text-[var(--positive-ink)]">
                Calls ▲<span className="hidden sm:inline"> (Cost / Lev)</span>
              </span>
              <span className="text-center">Strike</span>
              <span className="text-right text-[var(--negative-ink)]">
                ▼ Puts<span className="hidden sm:inline"> (Cost / Lev)</span>
              </span>
            </div>

            {/* Strikes above spot */}
            <div className="space-y-0.5">{visibleAbove.map(renderRow)}</div>

            {/* Spot Divider */}
            <div className="my-1.5 flex items-center gap-2">
              <div className="flex-1 h-px bg-[var(--accent)]/40" />
              <span className="px-2 py-0.5 rounded-[4px] bg-[var(--accent-soft)] border border-[var(--accent-border)] sx-mono text-[10.5px] font-semibold text-[var(--accent-text)]">
                {asset} now ${fmtStrike(spotPrice)}
              </span>
              <div className="flex-1 h-px bg-[var(--accent)]/40" />
            </div>

            {/* Strikes below spot */}
            <div className="space-y-0.5">{visibleBelow.map(renderRow)}</div>

            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllStrikes((prev) => !prev)}
                className="w-full mt-2 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] text-[11px] font-medium text-[var(--ink-2)] transition-colors cursor-pointer"
              >
                {showAllStrikes ? 'Show fewer strikes ↑' : `Show ${hiddenCount} more strikes ↓`}
              </button>
            )}
          </div>
        )
      ) : (
        <div className="space-y-3 max-h-[280px] overflow-y-auto p-0.5">
          {/* Ranges Table */}
          {rangeOptions.length > 0 && (
            <div>
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-2 pb-1 sx-eyebrow text-[9.5px]">
                <span>Range</span>
                <span className="text-right w-14 sm:w-16">Cost</span>
                <span className="text-right w-12 sm:w-14">Pays</span>
              </div>
              <div className="space-y-1">
                {rangeOptions.map((opt) => {
                  const sorted = [...opt.strikes].sort((a, b) => a - b);
                  const isSel = selectedOption?.raw.signature === opt.raw.signature;
                  return (
                    <button
                      key={opt.raw.signature}
                      type="button"
                      onClick={() => onSelectOption(opt)}
                      className={`w-full grid grid-cols-[1fr_auto_auto] items-center gap-2 px-2.5 py-2.5 sm:py-2 rounded-[6px] border text-left transition-all cursor-pointer ${
                        isSel
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent)]'
                          : 'bg-[var(--surface-2)]/50 border-[var(--line)] hover:border-[var(--line-strong)]'
                      }`}
                    >
                      <span className="sx-mono text-[11px] sm:text-[11.5px] font-medium text-[var(--ink)] truncate">
                        ${fmtShortStrike(sorted[0])}–${fmtShortStrike(sorted[sorted.length - 1])}{' '}
                        <span className="text-[10px] text-[var(--ink-3)]">{opt.structure}</span>
                      </span>
                      <span className="sx-mono text-[11px] text-[var(--ink-2)] text-right w-14 sm:w-16">
                        {fmtUsdcPrecise(opt.pricePerContract)}
                      </span>
                      <span className="sx-mono text-[11.5px] font-semibold text-[var(--accent-text)] text-right w-12 sm:w-14">
                        {fmtMultiple(opt.maxPayoutMultiple)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Spreads Table */}
          {spreadOptions.length > 0 && (
            <div>
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-2 pb-1 sx-eyebrow text-[9.5px]">
                <span>Spread</span>
                <span className="text-right w-14 sm:w-16">Cost</span>
                <span className="text-right w-12 sm:w-14">Pays</span>
              </div>
              <div className="space-y-1">
                {spreadOptions.map((opt) => {
                  const sorted = [...opt.strikes].sort((a, b) => a - b);
                  const isCall = opt.type === 'CALL';
                  const isSel = selectedOption?.raw.signature === opt.raw.signature;
                  return (
                    <button
                      key={opt.raw.signature}
                      type="button"
                      onClick={() => onSelectOption(opt)}
                      className={`w-full grid grid-cols-[1fr_auto_auto] items-center gap-2 px-2.5 py-2.5 sm:py-2 rounded-[6px] border text-left transition-all cursor-pointer ${
                        isSel
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent)]'
                          : 'bg-[var(--surface-2)]/50 border-[var(--line)] hover:border-[var(--line-strong)]'
                      }`}
                    >
                      <span className="sx-mono text-[11px] sm:text-[11.5px] font-medium text-[var(--ink)] truncate">
                        <span
                          className={`mr-1 ${
                            isCall ? 'text-[var(--positive-ink)]' : 'text-[var(--negative-ink)]'
                          }`}
                        >
                          {isCall ? '▲' : '▼'}
                        </span>
                        ${fmtStrike(sorted[0])} → ${fmtStrike(sorted[sorted.length - 1])}
                      </span>
                      <span className="sx-mono text-[11px] text-[var(--ink-2)] text-right w-14 sm:w-16">
                        {fmtUsdcPrecise(opt.pricePerContract)}
                      </span>
                      <span className="sx-mono text-[11.5px] font-semibold text-[var(--accent-text)] text-right w-12 sm:w-14">
                        {fmtMultiple(opt.maxPayoutMultiple)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {multiCount === 0 && (
            <div className="py-6 text-center text-[12px] text-[var(--ink-3)]">
              No ranges or spreads listed for this expiry.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
