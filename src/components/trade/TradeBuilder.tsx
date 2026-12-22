'use client';

import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import type { Option } from '@/types';
import { usePreferences } from '@/context/PreferencesContext';
import { ExpiryTabs, type ExpiryBucket } from '@/components/trade/ExpiryTabs';
import { ChainStrategyPicker } from '@/components/trade/ChainStrategyPicker';
import { OrderTicket } from '@/components/trade/OrderTicket';
import { PixelLoader } from '@/components/ui/PixelLoader';

interface TradeBuilderProps {
  asset: string;
  spotPrice: number;
  expiries: ExpiryBucket[];
  selectedExpiry: number | null;
  onSelectExpiry: (timestamp: number) => void;
  optionsForExpiry: Option[];
  selectedOption: Option | null;
  onSelectOption: (option: Option | null) => void;
  onTradeSuccess: (txHash: string, option: Option, amount: number) => void;
  isLoading: boolean;
}

function StepDot({
  step,
  completed,
  active,
}: {
  step: number;
  completed: boolean;
  active: boolean;
}) {
  return (
    <div
      className={`w-5 h-5 rounded-full flex items-center justify-center sx-mono text-[10px] font-semibold shrink-0 transition-colors ${
        completed
          ? 'bg-[var(--accent)] text-white'
          : active
            ? 'bg-[var(--surface)] border-2 border-[var(--accent)] text-[var(--accent-text)]'
            : 'bg-[var(--surface-2)] border border-[var(--line-strong)] text-[var(--ink-3)]'
      }`}
    >
      {completed ? <Check className="w-3 h-3 stroke-[2.5]" /> : step}
    </div>
  );
}

export function TradeBuilder({
  asset,
  spotPrice,
  expiries,
  selectedExpiry,
  onSelectExpiry,
  optionsForExpiry,
  selectedOption,
  onSelectOption,
  onTradeSuccess,
  isLoading,
}: TradeBuilderProps) {
  const { showGreeks, setShowGreeks } = usePreferences();

  const siblings = useMemo(() => {
    if (!selectedOption) return [];
    return optionsForExpiry
      .filter(
        (o) =>
          o.structure === selectedOption.structure &&
          (selectedOption.structure === 'Butterfly' ||
          selectedOption.structure === 'Condor'
            ? true
            : o.type === selectedOption.type)
      )
      .sort((a, b) => a.strike - b.strike);
  }, [optionsForExpiry, selectedOption]);

  const step1Done = selectedExpiry !== null;
  const step2Done = selectedOption !== null;

  return (
    <aside className="flex flex-col h-full bg-[var(--bg)] lg:border-l border-[var(--line)] overflow-y-auto">
      <div className="p-4 lg:p-5 flex-1 flex flex-col">
        {/* Builder Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <h1 className="sx-display text-[19px] font-semibold text-[var(--ink)]">
            Where will {asset} close?
          </h1>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] sx-mono text-[10.5px] font-medium text-[var(--ink-2)]">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Options Chain
          </span>
        </div>

        {/* Loading State */}
        {isLoading && optionsForExpiry.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-20 sx-card">
            <PixelLoader label={`Scanning ${asset} OptionBook`} />
          </div>
        ) : (
          /* Vertical 3-Section Stepper Card */
          <div className="sx-card p-4 space-y-5">
            {/* Step 1: Expiry */}
            <div className="grid grid-cols-[20px_1fr] gap-3">
              <div className="flex flex-col items-center">
                <StepDot step={1} completed={step1Done} active={!step1Done} />
                <div className="w-px flex-1 bg-[var(--line-strong)] mt-1.5 min-h-[16px]" />
              </div>
              <div className="min-w-0 pb-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="sx-eyebrow text-[10px]">Settles</span>
                  <span className="sx-mono text-[10px] text-[var(--ink-3)]">
                    08:00 UTC Settlement
                  </span>
                </div>
                <ExpiryTabs
                  expiries={expiries}
                  selectedExpiry={selectedExpiry}
                  onSelectExpiry={onSelectExpiry}
                />
              </div>
            </div>

            {/* Step 2: Options Chain */}
            <div className="grid grid-cols-[20px_1fr] gap-3">
              <div className="flex flex-col items-center">
                <StepDot step={2} completed={step2Done} active={step1Done && !step2Done} />
                <div className="w-px flex-1 bg-[var(--line-strong)] mt-1.5 min-h-[16px]" />
              </div>
              <div className="min-w-0 pb-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="sx-eyebrow text-[10px]">Select contract</span>
                  <span className="sx-mono text-[10px] text-[var(--ink-3)]">
                    {optionsForExpiry.length} listed
                  </span>
                </div>

                <ChainStrategyPicker
                  asset={asset}
                  spotPrice={spotPrice}
                  options={optionsForExpiry}
                  selectedOption={selectedOption}
                  onSelectOption={(opt) => onSelectOption(opt)}
                  showGreeks={showGreeks}
                  onToggleGreeks={() => setShowGreeks(!showGreeks)}
                />
              </div>
            </div>

            {/* Step 3: Order Ticket, Payoff Simulator & Execute */}
            <div className="grid grid-cols-[20px_1fr] gap-3">
              <div className="flex flex-col items-center">
                <StepDot step={3} completed={false} active={step2Done} />
              </div>
              <div className="min-w-0">
                <OrderTicket
                  option={selectedOption}
                  siblings={siblings}
                  onSelectOption={(opt) => onSelectOption(opt)}
                  onClear={() => onSelectOption(null)}
                  onTradeSuccess={onTradeSuccess}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
