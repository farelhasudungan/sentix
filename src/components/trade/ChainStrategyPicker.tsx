'use client';

import React, { useMemo, useState } from 'react';
import type { Option, OrderSide } from '@/types';
import {
  fmtStrike,
  fmtShortStrike,
  fmtMultiple,
  fmtUsdcPrecise,
  fmtTokenAmount,
} from '@/lib/format';

interface ChainStrategyPickerProps {
  asset: string;
  spotPrice: number;
  options: Option[];
  selectedOption: Option | null;
  onSelectOption: (option: Option) => void;
  showGreeks: boolean;
  onToggleGreeks: () => void;
}

type BuyCategory = 'vanilla' | 'binary' | 'multi';

export function ChainStrategyPicker({
  asset,
  spotPrice,
  options,
  selectedOption,
  onSelectOption,
  showGreeks,
  onToggleGreeks,
}: ChainStrategyPickerProps) {
  const [sidePref, setSidePref] = useState<OrderSide>('BUY');
  const [buyTabPref, setBuyTabPref] = useState<BuyCategory>('vanilla');
  const [showAllStrikes, setShowAllStrikes] = useState(false);

  const {
    buyOptions,
    sellOptions,
    rowsAboveSpot,
    rowsBelowSpot,
    binaryOptions,
    multiByStructure,
    multiCount,
    sellCalls,
    sellPuts,
  } = useMemo(() => {
    const buys = options.filter((o) => o.side === 'BUY');
    const sells = options.filter((o) => o.side === 'SELL');

    const vanillas = buys.filter((o) => o.structure === 'Vanilla');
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

    const binaries = buys
      .filter((o) => o.structure === 'Binary')
      .sort((a, b) => {
        const at = a.type === 'CALL' ? 0 : 1;
        const bt = b.type === 'CALL' ? 0 : 1;
        if (at !== bt) return at - bt;
        return a.strike - b.strike;
      });

    const multis = buys.filter(
      (o) => o.structure !== 'Vanilla' && o.structure !== 'Binary'
    );
    const groupedMulti = new Map<string, Option[]>();
    for (const opt of multis) {
      const arr = groupedMulti.get(opt.structure) ?? [];
      arr.push(opt);
      groupedMulti.set(opt.structure, arr);
    }
    for (const arr of groupedMulti.values()) {
      arr.sort((a, b) => (a.strikes[0] ?? a.strike) - (b.strikes[0] ?? b.strike));
    }

    const structurePriority = ['Spread', 'Butterfly', 'Condor'];
    const orderedGroups = Array.from(groupedMulti.entries()).sort(([a], [b]) => {
      const ai = structurePriority.indexOf(a);
      const bi = structurePriority.indexOf(b);
      if (ai !== -1 && bi !== -1) return ai - bi;
      if (ai !== -1) return -1;
      if (bi !== -1) return 1;
      return a.localeCompare(b);
    });

    const callsToSell = sells
      .filter((o) => o.type === 'CALL')
      .sort((a, b) => a.strike - b.strike);
    const putsToSell = sells
      .filter((o) => o.type === 'PUT')
      .sort((a, b) => b.strike - a.strike);

    return {
      buyOptions: buys,
      sellOptions: sells,
      rowsAboveSpot: above,
      rowsBelowSpot: below,
      binaryOptions: binaries,
      multiByStructure: orderedGroups,
      multiCount: multis.length,
      sellCalls: callsToSell,
      sellPuts: putsToSell,
    };
  }, [options, spotPrice]);

  // Derive active side automatically when selected expiry only lists one side
  const activeSide: OrderSide =
    sidePref === 'BUY' && buyOptions.length === 0 && sellOptions.length > 0
      ? 'SELL'
      : sidePref === 'SELL' && sellOptions.length === 0 && buyOptions.length > 0
        ? 'BUY'
        : sidePref;

  const vanillaCount = rowsAboveSpot.length + rowsBelowSpot.length;
  const binaryCount = binaryOptions.length;

  const hasAllThree = vanillaCount > 0 && binaryCount > 0 && multiCount > 0;
  const availableBuyTabs = (
    [
      { id: 'vanilla' as const, label: hasAllThree ? 'Calls' : 'Calls & puts', count: vanillaCount },
      { id: 'binary' as const, label: 'Binaries', count: binaryCount },
      { id: 'multi' as const, label: hasAllThree ? 'Spreads' : 'Spreads & ranges', count: multiCount },
    ] satisfies { id: BuyCategory; label: string; count: number }[]
  ).filter((t) => t.count > 0);

  const activeBuyTab: BuyCategory = availableBuyTabs.some((t) => t.id === buyTabPref)
    ? buyTabPref
    : availableBuyTabs[0]?.id ?? 'vanilla';

  const visibleAbove = showAllStrikes ? rowsAboveSpot : rowsAboveSpot.slice(-5);
  const visibleBelow = showAllStrikes ? rowsBelowSpot : rowsBelowSpot.slice(0, 5);
  const hiddenCount =
    Math.max(0, rowsAboveSpot.length - visibleAbove.length) +
    Math.max(0, rowsBelowSpot.length - visibleBelow.length);

  const handleSelectOption = (opt: Option) => {
    setSidePref(opt.side);
    onSelectOption(opt);
  };

  const renderVanillaRow = (row: { strike: number; call?: Option; put?: Option }) => {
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
              onClick={() => handleSelectOption(row.call!)}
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
              onClick={() => handleSelectOption(row.put!)}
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

  const renderSellRow = (opt: Option) => {
    const isSel = selectedOption?.raw.signature === opt.raw.signature;
    const isCall = opt.type === 'CALL';
    const distPct = spotPrice > 0 ? ((opt.strike - spotPrice) / spotPrice) * 100 : 0;
    const apr = opt.aprPct ?? 0;
    const yieldPct = opt.yieldPct ?? 0;

    return (
      <button
        key={opt.raw.signature}
        type="button"
        onClick={() => handleSelectOption(opt)}
        className={`w-full grid grid-cols-[1fr_auto_auto] items-center gap-2 px-2.5 py-2.5 sm:py-2 rounded-[6px] border text-left transition-all cursor-pointer ${
          isSel
            ? 'bg-[var(--accent-soft)] border-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent)]'
            : 'bg-[var(--surface-2)]/50 border-[var(--line)] hover:border-[var(--line-strong)]'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`sx-mono text-[11.5px] font-semibold ${
                isCall ? 'text-[var(--positive-ink)]' : 'text-[var(--negative-ink)]'
              }`}
            >
              {isCall ? '▲' : '▼'}
            </span>
            <span className="sx-mono text-[11.5px] font-semibold text-[var(--ink)]">
              ${fmtStrike(opt.strike)}
            </span>
            <span className="sx-mono text-[9.5px] text-[var(--ink-3)]">
              {distPct >= 0 ? '+' : ''}
              {distPct.toFixed(1)}%
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="sx-mono text-[9.5px] px-1.5 py-px rounded-[4px] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-2)]">
              {opt.collateralSymbol}
            </span>
            <span className="sx-mono text-[9.5px] text-[var(--ink-3)] truncate">
              {fmtTokenAmount(opt.maxCollateral, opt.collateralSymbol, opt.collateralIsUsd)} max
            </span>
          </div>
        </div>

        <div className="text-right shrink-0 w-16">
          <div className="sx-mono text-[11px] font-medium text-[var(--positive-ink)]">
            +{yieldPct.toFixed(2)}%
          </div>
          <div className="sx-mono text-[9.5px] text-[var(--ink-3)]">yield</div>
        </div>

        <div className="text-right shrink-0 w-16">
          <div className="sx-mono text-[11.5px] font-semibold text-[var(--accent-text)]">
            {apr >= 1000 ? `${Math.round(apr).toLocaleString()}%` : `${apr.toFixed(1)}%`}
          </div>
          <div className="sx-mono text-[9.5px] text-[var(--ink-3)]">APR</div>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Side Switcher (Buy Options vs Write / Earn Yield) when both exist */}
      {buyOptions.length > 0 && sellOptions.length > 0 && (
        <div className="grid grid-cols-2 p-0.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
          <button
            type="button"
            onClick={() => setSidePref('BUY')}
            className={`h-7 rounded-[6px] text-[11.5px] font-semibold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              activeSide === 'BUY'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm border border-[var(--line)]'
                : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <span>Buy options</span>
            <span className="sx-mono text-[10px] text-[var(--ink-3)]">{buyOptions.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSidePref('SELL')}
            className={`h-7 rounded-[6px] text-[11.5px] font-semibold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              activeSide === 'SELL'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm border border-[var(--line)]'
                : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <span>Write · Yield</span>
            <span className="sx-mono text-[10px] text-[var(--positive-ink)]">
              {sellOptions.length}
            </span>
          </button>
        </div>
      )}

      {activeSide === 'SELL' ? (
        <div className="space-y-3 max-h-[290px] overflow-y-auto p-0.5">
          {sellCalls.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-1 pb-1.5 sx-eyebrow text-[9.5px]">
                <span className="text-[var(--positive-ink)]">Covered Calls (Earn Yield)</span>
                <span>{sellCalls.length}</span>
              </div>
              <div className="space-y-1">{sellCalls.map(renderSellRow)}</div>
            </div>
          )}

          {sellPuts.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-1 pb-1.5 sx-eyebrow text-[9.5px]">
                <span className="text-[var(--negative-ink)]">Cash-Secured Puts</span>
                <span>{sellPuts.length}</span>
              </div>
              <div className="space-y-1">{sellPuts.map(renderSellRow)}</div>
            </div>
          )}

          {sellOptions.length === 0 && (
            <div className="py-6 text-center text-[12px] text-[var(--ink-3)]">
              No writer yield orders listed for this expiry.
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Dynamic Buy Category Sub-tabs + Greeks toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 sm:gap-3.5 border-b border-[var(--line)] flex-1 overflow-x-auto sx-no-scrollbar">
              {availableBuyTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBuyTabPref(t.id)}
                  className={`relative pb-2 text-[11.5px] sm:text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    activeBuyTab === t.id
                      ? 'text-[var(--ink)]'
                      : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="sx-mono text-[10px] px-1.5 py-px rounded-[4px] bg-[var(--surface-2)] text-[var(--ink-3)]">
                    {t.count}
                  </span>
                  {activeBuyTab === t.id && (
                    <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[var(--accent)]" />
                  )}
                </button>
              ))}
            </div>

            {activeBuyTab === 'vanilla' && (
              <button
                type="button"
                onClick={onToggleGreeks}
                className={`sx-mono text-[10px] px-2 py-1 rounded-[5px] border transition-colors cursor-pointer shrink-0 ${
                  showGreeks
                    ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] font-medium'
                    : 'bg-[var(--surface-2)] border-[var(--line)] text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                {showGreeks ? 'Greeks ✓' : 'Greeks'}
              </button>
            )}
          </div>

          {availableBuyTabs.length === 0 ? (
            <div className="py-6 text-center text-[12px] text-[var(--ink-3)]">
              No active contracts listed for this expiry.
            </div>
          ) : activeBuyTab === 'vanilla' ? (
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
              <div className="space-y-0.5">{visibleAbove.map(renderVanillaRow)}</div>

              {/* Spot Divider */}
              <div className="my-1.5 flex items-center gap-2">
                <div className="flex-1 h-px bg-[var(--accent)]/40" />
                <span className="px-2 py-0.5 rounded-[4px] bg-[var(--accent-soft)] border border-[var(--accent-border)] sx-mono text-[10.5px] font-semibold text-[var(--accent-text)]">
                  {asset} now ${fmtStrike(spotPrice)}
                </span>
                <div className="flex-1 h-px bg-[var(--accent)]/40" />
              </div>

              {/* Strikes below spot */}
              <div className="space-y-0.5">{visibleBelow.map(renderVanillaRow)}</div>

              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllStrikes((prev) => !prev)}
                  className="w-full mt-2 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] text-[11px] font-medium text-[var(--ink-2)] transition-colors cursor-pointer"
                >
                  {showAllStrikes
                    ? 'Show fewer strikes ↑'
                    : `Show ${hiddenCount} more strikes ↓`}
                </button>
              )}
            </div>
          ) : activeBuyTab === 'binary' ? (
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto p-0.5">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-2 pb-0.5 sx-eyebrow text-[9.5px]">
                <span>Binary Target</span>
                <span className="text-right w-14 sm:w-16">Cost</span>
                <span className="text-right w-12 sm:w-14">Pays</span>
              </div>
              {binaryOptions.map((opt) => {
                const isCall = opt.type === 'CALL';
                const isSel = selectedOption?.raw.signature === opt.raw.signature;
                const sorted = [...opt.strikes].sort((a, b) => a - b);
                const targetStrike = isCall ? sorted[sorted.length - 1] : sorted[0];

                return (
                  <button
                    key={opt.raw.signature}
                    type="button"
                    onClick={() => handleSelectOption(opt)}
                    className={`w-full grid grid-cols-[1fr_auto_auto] items-center gap-2 px-2.5 py-2.5 sm:py-2 rounded-[6px] border text-left transition-all cursor-pointer ${
                      isSel
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent)]'
                        : 'bg-[var(--surface-2)]/50 border-[var(--line)] hover:border-[var(--line-strong)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="sx-mono text-[11.5px] font-semibold text-[var(--ink)] truncate">
                        <span
                          className={`mr-1 ${
                            isCall ? 'text-[var(--positive-ink)]' : 'text-[var(--negative-ink)]'
                          }`}
                        >
                          {isCall ? '▲ UP' : '▼ DOWN'}
                        </span>
                        ${fmtStrike(targetStrike)}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="sx-mono text-[9.5px] text-[var(--ink-3)] truncate">
                          {opt.productLabel || opt.displayTicker}
                        </span>
                        {opt.collateralSymbol !== 'USDC' && (
                          <span className="sx-mono text-[9px] px-1 py-px rounded-[3px] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-2)]">
                            {opt.collateralSymbol}
                          </span>
                        )}
                      </div>
                    </div>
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
          ) : (
            <div className="space-y-3 max-h-[280px] overflow-y-auto p-0.5">
              {multiByStructure.map(([structureName, groupOpts]) => (
                <div key={structureName}>
                  <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-2 pb-1 sx-eyebrow text-[9.5px]">
                    <span>
                      {structureName} ({groupOpts.length})
                    </span>
                    <span className="text-right w-14 sm:w-16">Cost</span>
                    <span className="text-right w-12 sm:w-14">Pays</span>
                  </div>
                  <div className="space-y-1">
                    {groupOpts.map((opt) => {
                      const sorted = [...opt.strikes].sort((a, b) => a - b);
                      const isCall = opt.type === 'CALL';
                      const isSel = selectedOption?.raw.signature === opt.raw.signature;
                      const isRange = sorted.length >= 3;

                      return (
                        <button
                          key={opt.raw.signature}
                          type="button"
                          onClick={() => handleSelectOption(opt)}
                          className={`w-full grid grid-cols-[1fr_auto_auto] items-center gap-2 px-2.5 py-2.5 sm:py-2 rounded-[6px] border text-left transition-all cursor-pointer ${
                            isSel
                              ? 'bg-[var(--accent-soft)] border-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent)]'
                              : 'bg-[var(--surface-2)]/50 border-[var(--line)] hover:border-[var(--line-strong)]'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                            <span className="sx-mono text-[11px] sm:text-[11.5px] font-medium text-[var(--ink)] truncate">
                              {!isRange && (
                                <span
                                  className={`mr-1 ${
                                    isCall
                                      ? 'text-[var(--positive-ink)]'
                                      : 'text-[var(--negative-ink)]'
                                  }`}
                                >
                                  {isCall ? '▲' : '▼'}
                                </span>
                              )}
                              {isRange
                                ? `$${fmtShortStrike(sorted[0])}–$${fmtShortStrike(
                                    sorted[sorted.length - 1]
                                  )}`
                                : `$${fmtStrike(sorted[0])} → $${fmtStrike(
                                    sorted[sorted.length - 1]
                                  )}`}
                            </span>
                            {opt.collateralSymbol !== 'USDC' && (
                              <span className="sx-mono text-[9px] px-1 py-px rounded-[3px] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-2)] shrink-0">
                                {opt.collateralSymbol}
                              </span>
                            )}
                          </div>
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
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
