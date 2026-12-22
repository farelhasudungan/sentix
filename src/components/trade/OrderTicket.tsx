'use client';

import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Wallet,
} from 'lucide-react';
import { useAccount } from 'wagmi';
import type { Option } from '@/types';
import { usePreferences } from '@/context/PreferencesContext';
import { useNotifications } from '@/context/NotificationContext';
import { useWalletModal } from '@/context/WalletModalContext';
import { useTokenBalance } from '@/hooks/useTokenBalance';
import { useThetanutsTrade } from '@/hooks/useThetanutsTrade';
import { NeuSwitch } from '@/components/ui/NeuToggle';
import { PayoffSimulator } from '@/components/trade/PayoffSimulator';
import {
  calculateMaxNetProfit,
  calculateMaxPayout,
  getBreakEvens,
} from '@/lib/api/payouts';
import {
  fmtMultiple,
  fmtStrike,
  fmtShortStrike,
  fmtTokenAmount,
  fmtUsd,
  fmtUsdcPrecise,
} from '@/lib/format';

interface OrderTicketProps {
  option: Option | null;
  siblings: Option[];
  onSelectOption: (option: Option) => void;
  onClear: () => void;
  onTradeSuccess: (txHash: string, option: Option, amount: number) => void;
}

function getAmountPresets(option: Option): number[] {
  if (option.collateralIsUsd) return [1, 10, 25, 50];
  const sym = option.collateralSymbol.toUpperCase();
  if (sym.includes('BTC')) return [0.005, 0.01, 0.05, 0.1];
  return [0.01, 0.05, 0.1, 0.5];
}

export function OrderTicket({
  option,
  siblings,
  onSelectOption,
  onClear,
  onTradeSuccess,
}: OrderTicketProps) {
  const { isConnected } = useAccount();
  const { openWalletModal } = useWalletModal();
  const { defaultAmount, exactApproval, setExactApproval, showGreeks } = usePreferences();
  const { addNotification } = useNotifications();
  const {
    balance: tokenBalance,
    formatted: tokenBalanceFormatted,
    refetch: refetchBalance,
  } = useTokenBalance(
    option?.collateralAddress,
    option?.collateralDecimals,
    option?.collateralSymbol
  );
  const { executeTrade, phase, isBusy, errorMessage, lastTxHash, resetPhase } =
    useThetanutsTrade();

  const currentSig = option?.raw.signature ?? null;
  const computedDefaultAmount = useMemo(() => {
    if (!option) return defaultAmount || '25';
    if (!option.collateralIsUsd) {
      const sym = option.collateralSymbol.toUpperCase();
      const baseDefault = sym.includes('BTC') ? 0.01 : 0.05;
      const capped = option.premium > 0 ? Math.min(baseDefault, option.premium) : baseDefault;
      return capped > 0 ? Number(capped.toFixed(6)).toString() : '0.01';
    }
    const preferred = parseFloat(defaultAmount) || 25;
    const capped = option.premium > 0 ? Math.min(preferred, option.premium) : preferred;
    const rounded = Math.floor(capped * 1e6) / 1e6;
    return rounded > 0 ? rounded.toString() : '10';
  }, [option, defaultAmount]);

  const [amountState, setAmountState] = useState<{ sig: string | null; value: string }>({
    sig: null,
    value: defaultAmount || '25',
  });

  const amount =
    amountState.sig === currentSig ? amountState.value : computedDefaultAmount;

  const setAmount = (val: string) => {
    setAmountState({ sig: currentSig, value: val });
  };

  const handleSelectSibling = (nextOpt: Option) => {
    resetPhase();
    onSelectOption(nextOpt);
  };

  const handleClear = () => {
    resetPhase();
    onClear();
  };

  const siblingIdx = useMemo(() => {
    if (!option) return -1;
    return siblings.findIndex((s) => s.raw.signature === option.raw.signature);
  }, [option, siblings]);

  if (!option) {
    return (
      <div className="rounded-[8px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-2)]/35 px-4 py-6 text-center">
        <span className="sx-eyebrow">Step 3 · Configure Size</span>
        <p className="text-[12.5px] text-[var(--ink-2)] mt-1">
          Select a strike, binary, spread, range, or yield contract above to simulate payoff and execute.
        </p>
      </div>
    );
  }

  const isSell = option.side === 'SELL';
  const isCoveredCall = isSell && option.type === 'CALL' && !option.collateralIsUsd;
  const presets = getAmountPresets(option);
  const investment = parseFloat(amount) || 0;

  const numContracts = isSell
    ? isCoveredCall
      ? investment
      : option.strike > 0
        ? investment / option.strike
        : 0
    : option.pricePerContract > 0
      ? investment / option.pricePerContract
      : 0;

  const isBounded = !isSell && option.strikes.length > 1;
  const maxGrossPayout = isBounded
    ? calculateMaxPayout(option.strikeWidth, numContracts)
    : Infinity;
  const maxNetProfit = isSell
    ? numContracts * option.pricePerContract
    : calculateMaxNetProfit(option.raw.order.strikes, numContracts, investment);

  const usdPricePerContract = isCoveredCall
    ? option.pricePerContract * option.currentPrice
    : option.pricePerContract;

  const breakEvens = getBreakEvens(
    option.raw.order.strikes,
    option.type === 'CALL',
    usdPricePerContract,
    option.currentPrice
  );

  const sortedStrikes = [...option.strikes].sort((a, b) => a - b);
  const strategyTitle = isSell
    ? `Write ${option.asset} ${option.type} $${fmtStrike(option.strike)}`
    : option.structure === 'Binary'
      ? `${option.type === 'CALL' ? '▲ UP' : '▼ DOWN'} ${option.asset} $${fmtStrike(
          option.type === 'CALL' ? sortedStrikes[sortedStrikes.length - 1] : sortedStrikes[0]
        )}`
      : option.structure === 'Butterfly' || option.structure === 'Condor'
        ? `${option.asset} between $${fmtShortStrike(sortedStrikes[0])}–$${fmtShortStrike(
            sortedStrikes[sortedStrikes.length - 1]
          )}`
        : option.structure === 'Spread'
          ? `${option.type === 'CALL' ? '▲' : '▼'} ${option.asset} $${fmtStrike(
              sortedStrikes[0]
            )} → $${fmtStrike(sortedStrikes[sortedStrikes.length - 1])}`
          : `${option.type === 'CALL' ? '▲' : '▼'} ${option.asset} ${
              option.type === 'CALL' ? 'above' : 'below'
            } $${fmtStrike(option.strike)}`;

  const availCap = isSell ? option.maxCollateral : option.premium;
  const maxAllowed =
    isConnected && tokenBalance > 0 ? Math.min(tokenBalance, availCap) : availCap;

  const exceedsLiquidity = investment > availCap && availCap > 0;
  const exceedsBalance = isConnected && investment > tokenBalance;
  const isInvalidAmount = investment <= 0 || exceedsLiquidity;

  const handleSubmit = async () => {
    if (!isConnected) {
      openWalletModal();
      return;
    }
    if (isInvalidAmount || isBusy) return;

    const result = await executeTrade(option, amount, { exactApproval });
    if (result.status === 'success' && result.hash) {
      refetchBalance();
      addNotification({
        type: 'trade_success',
        title: `${option.asset} ${isSell ? 'Write ' : ''}${option.type} Executed`,
        message: `${strategyTitle} · ${fmtTokenAmount(
          investment,
          option.collateralSymbol,
          option.collateralIsUsd
        )}`,
        tx_hash: result.hash,
      });
      onTradeSuccess(result.hash, option, investment);
    }
  };

  const displayOrderSize = fmtTokenAmount(
    investment,
    option.collateralSymbol,
    option.collateralIsUsd
  );

  const ctaLabel = () => {
    if (!isConnected) return 'Connect wallet to trade';
    if (phase === 'switching_chain') return 'Switching to Base...';
    if (phase === 'approving') return `Approving ${option.collateralSymbol} (1/2)...`;
    if (phase === 'signing') return 'Confirm order in wallet (2/2)...';
    if (phase === 'confirming') return 'Confirming on Base...';
    if (exceedsBalance) {
      return `Insufficient ${option.collateralSymbol} (${tokenBalanceFormatted})`;
    }
    if (exceedsLiquidity) return 'Exceeds available liquidity';
    if (isSell) return `Write ${option.type} · Lock ${displayOrderSize}`;
    const verb =
      option.structure === 'Binary' ? (option.type === 'CALL' ? 'UP' : 'DOWN') : option.type;
    return `Buy ${verb} · ${displayOrderSize}`;
  };

  return (
    <div className="space-y-3">
      {/* Selected Strategy Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span className="text-[13px] sm:text-[13.5px] font-semibold text-[var(--ink)] truncate">
            {strategyTitle}
          </span>
          {isSell ? (
            <span className="sx-mono text-[10px] px-1.5 py-0.5 rounded-[4px] bg-[var(--positive-soft)] text-[var(--positive-ink)] font-semibold shrink-0">
              {option.aprPct
                ? `${option.aprPct >= 1000 ? Math.round(option.aprPct).toLocaleString() : option.aprPct.toFixed(1)}% APR`
                : 'Yield'}
            </span>
          ) : (
            <span className="sx-mono text-[10.5px] px-1.5 py-0.5 rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold shrink-0">
              {isBounded
                ? `${fmtMultiple(option.maxPayoutMultiple)} max`
                : `${Math.round(option.leverage)}× lev`}
            </span>
          )}
          {option.collateralSymbol !== 'USDC' && (
            <span className="sx-mono text-[9.5px] px-1.5 py-0.5 rounded-[4px] border border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--ink-2)] shrink-0">
              {option.collateralSymbol}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={siblingIdx <= 0}
            onClick={() => siblingIdx > 0 && handleSelectSibling(siblings[siblingIdx - 1])}
            title="Previous strike"
            className="w-7 h-7 sm:w-6 sm:h-6 rounded-[5px] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={siblingIdx < 0 || siblingIdx >= siblings.length - 1}
            onClick={() =>
              siblingIdx >= 0 &&
              siblingIdx < siblings.length - 1 &&
              handleSelectSibling(siblings[siblingIdx + 1])
            }
            title="Next strike"
            className="w-7 h-7 sm:w-6 sm:h-6 rounded-[5px] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="h-7 sm:h-6 px-2.5 sm:px-2 rounded-[5px] border border-[var(--line)] bg-[var(--surface-2)] text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Amount Input & Presets */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sentix-amount-input" className="sx-eyebrow text-[10px]">
            {isSell ? 'Collateral to Lock' : 'Amount'}
          </label>
          <span className="sx-mono text-[10.5px] text-[var(--ink-3)] truncate">
            {isConnected ? `Bal ${tokenBalanceFormatted}` : option.collateralSymbol} · Avail{' '}
            {fmtTokenAmount(availCap, option.collateralSymbol, option.collateralIsUsd)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[7px] border border-[var(--line-strong)] bg-[var(--surface)] focus-within:border-[var(--accent)] focus-within:shadow-[0_0_0_2px_var(--accent-soft)] transition-all">
          {option.collateralIsUsd && (
            <span className="sx-mono text-[14px] text-[var(--ink-3)]">$</span>
          )}
          <input
            id="sentix-amount-input"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '' || /^[0-9]*\.?[0-9]*$/.test(val)) {
                setAmount(val);
              }
            }}
            onBlur={() => {
              const parsed = parseFloat(amount);
              if (!isNaN(parsed) && parsed >= 0) {
                const factor = Math.pow(10, Math.min(option.collateralDecimals, 6));
                setAmount((Math.floor(parsed * factor) / factor).toString());
              }
            }}
            placeholder="0.00"
            className="flex-1 min-w-0 bg-transparent sx-mono text-[16px] sm:text-[15px] font-semibold text-[var(--ink)] outline-none"
          />
          <span className="sx-mono text-[11px] text-[var(--ink-3)] shrink-0">
            {option.collateralSymbol}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {presets.map((preset) => {
            const active = Math.abs(investment - preset) < 1e-7;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={`py-2 sm:py-1.5 sx-mono text-[11px] ${
                  active ? 'sx-btn-primary' : 'sx-btn-secondary'
                }`}
              >
                {option.collateralIsUsd ? `$${preset}` : preset}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              const factor = option.collateralIsUsd ? 100 : 10000;
              const floored = Math.floor(maxAllowed * factor) / factor;
              if (floored > 0) setAmount(floored.toString());
            }}
            className="py-2 sm:py-1.5 sx-btn-secondary sx-mono text-[11px]"
          >
            Max
          </button>
        </div>

        {(exceedsLiquidity || exceedsBalance) && (
          <p className="text-[11px] text-[var(--negative-ink)] flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>
              {exceedsLiquidity
                ? `Exceeds quote capacity (${fmtTokenAmount(
                    availCap,
                    option.collateralSymbol,
                    option.collateralIsUsd
                  )} max)`
                : `Exceeds your ${option.collateralSymbol} balance (${tokenBalanceFormatted})`}
            </span>
          </p>
        )}
      </div>

      {/* Interactive Payoff Simulator */}
      <PayoffSimulator key={option.raw.signature} option={option} investment={investment} />

      {/* 2x3 Key Metrics Summary Grid */}
      {isSell ? (
        <div className="grid grid-cols-2 gap-x-3 sm:gap-x-4 gap-y-2.5 px-3 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-[11.5px]">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] text-[var(--ink-3)]">Collateral locked</span>
            <span className="sx-mono font-semibold text-[var(--ink)] text-[11.5px]">
              {displayOrderSize}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] text-[var(--ink-3)]">Upfront premium</span>
            <span className="sx-mono font-semibold text-[var(--positive-ink)] text-[11.5px]">
              +
              {fmtTokenAmount(
                maxNetProfit,
                option.collateralSymbol,
                option.collateralIsUsd
              )}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] text-[var(--ink-3)]">Yield / APR</span>
            <span className="sx-mono font-semibold text-[var(--accent-text)]">
              {(option.yieldPct ?? 0).toFixed(2)}% / {(option.aprPct ?? 0).toFixed(0)}%
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] text-[var(--ink-3)]">Assignment strike</span>
            <span className="sx-mono font-semibold text-[var(--ink)]">
              ${fmtStrike(option.strike)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] text-[var(--ink-3)]">Delivery token</span>
            <span className="sx-mono font-semibold text-[var(--ink)]">
              {option.deliveryTokenSymbol || option.collateralSymbol}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] text-[var(--ink-3)]">Contracts</span>
            <span className="sx-mono font-semibold text-[var(--ink)]">
              {numContracts > 0 ? numContracts.toFixed(4) : '0.0000'}
            </span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 sm:gap-x-4 gap-y-2.5 sm:gap-y-2 px-3 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-[11.5px]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0">
            <span className="text-[10.5px] sm:text-[11.5px] text-[var(--ink-3)]">
              Price / contract
            </span>
            <span className="sx-mono font-semibold text-[var(--ink)]">
              {fmtUsdcPrecise(option.pricePerContract)}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0">
            <span className="text-[10.5px] sm:text-[11.5px] text-[var(--ink-3)]">Max payout</span>
            <span className="sx-mono font-semibold text-[var(--ink)]">
              {maxGrossPayout === Infinity ? 'Uncapped' : fmtUsd(maxGrossPayout)}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0">
            <span className="text-[10.5px] sm:text-[11.5px] text-[var(--ink-3)]">Breakeven</span>
            <span className="sx-mono font-semibold text-[var(--ink)] truncate">
              {breakEvens.length >= 2
                ? `$${fmtShortStrike(breakEvens[0])}–$${fmtShortStrike(breakEvens[1])}`
                : `$${fmtStrike(breakEvens[0])}`}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0">
            <span className="text-[10.5px] sm:text-[11.5px] text-[var(--ink-3)]">Max profit</span>
            <span className="sx-mono font-semibold text-[var(--positive-ink)]">
              {maxNetProfit === Infinity ? 'Uncapped' : `+${fmtUsd(Math.max(0, maxNetProfit))}`}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0">
            <span className="text-[10.5px] sm:text-[11.5px] text-[var(--ink-3)]">Max loss</span>
            <span className="sx-mono font-semibold text-[var(--negative-ink)]">
              -{displayOrderSize}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 min-w-0">
            <span className="text-[10.5px] sm:text-[11.5px] text-[var(--ink-3)]">Contracts</span>
            <span className="sx-mono font-semibold text-[var(--ink)]">
              {numContracts > 0 ? numContracts.toFixed(4) : '0.0000'}
            </span>
          </div>
        </div>
      )}

      {/* Optional Greeks Bar */}
      {showGreeks && option.greeks && (
        <div className="grid grid-cols-4 gap-2 px-3 py-2 rounded-[7px] border border-[var(--line)] bg-[var(--surface-2)]/50 text-center">
          <div>
            <div className="sx-eyebrow text-[9px]">Delta</div>
            <div className="sx-mono text-[11px] font-semibold text-[var(--ink)]">
              {option.greeks.delta.toFixed(3)}
            </div>
          </div>
          <div>
            <div className="sx-eyebrow text-[9px]">IV</div>
            <div className="sx-mono text-[11px] font-semibold text-[var(--ink)]">
              {(option.greeks.iv * 100).toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="sx-eyebrow text-[9px]">Gamma</div>
            <div className="sx-mono text-[11px] font-semibold text-[var(--ink)]">
              {option.greeks.gamma.toFixed(4)}
            </div>
          </div>
          <div>
            <div className="sx-eyebrow text-[9px]">Theta</div>
            <div className="sx-mono text-[11px] font-semibold text-[var(--ink)]">
              {option.greeks.theta.toFixed(4)}
            </div>
          </div>
        </div>
      )}

      {/* Inline Approval Preference */}
      {option.collateralIsUsd ? (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/45">
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-[var(--ink)]">
              Approve single trade only
            </div>
            <div className="sx-mono text-[10px] text-[var(--ink-3)]">
              {exactApproval
                ? `Exact ${option.collateralSymbol} per order`
                : `$1,000 reusable ${option.collateralSymbol} allowance`}
            </div>
          </div>
          <NeuSwitch
            checked={exactApproval}
            onChange={setExactApproval}
            aria-label="Approve single trade only"
          />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/45">
          <span className="text-[11.5px] font-medium text-[var(--ink)]">
            Exact collateral approval
          </span>
          <span className="sx-mono text-[10px] text-[var(--ink-3)]">
            {option.collateralSymbol} only
          </span>
        </div>
      )}

      {/* Error / Confirmed Feedback */}
      {phase === 'error' && errorMessage && (
        <div className="px-3 py-2 rounded-[7px] border border-[var(--negative-border)] bg-[var(--negative-soft)] text-[11.5px] text-[var(--negative-ink)] flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span className="line-clamp-2">{errorMessage}</span>
        </div>
      )}

      {phase === 'confirmed' && lastTxHash && (
        <div className="px-3 py-2 rounded-[7px] border border-[var(--positive-border)] bg-[var(--positive-soft)] text-[11.5px] text-[var(--positive-ink)] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            Order confirmed on Base
          </span>
          <a
            href={`https://basescan.org/tx/${lastTxHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 sx-mono text-[11px] underline shrink-0"
          >
            BaseScan
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* Execution CTA */}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={isConnected && (isInvalidAmount || exceedsBalance || isBusy)}
        className={`w-full h-11 text-[13.5px] font-semibold cursor-pointer ${
          isConnected ? 'sx-btn-accent' : 'sx-btn-primary'
        }`}
      >
        {isBusy ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : !isConnected ? (
          <Wallet className="w-4 h-4" />
        ) : null}
        <span>{ctaLabel()}</span>
      </button>

      <p className="text-[10.5px] text-center text-[var(--ink-3)] leading-relaxed">
        {isSell
          ? `Writer order: earn upfront premium; if ${option.asset} closes ${
              option.type === 'CALL' ? 'above' : 'below'
            } $${fmtStrike(option.strike)}, locked ${option.collateralSymbol} converts to ${
              option.deliveryTokenSymbol || 'settlement token'
            } on Base.`
          : `Defined risk: maximum loss is limited to the ${option.collateralSymbol} premium paid. Settled on-chain via Thetanuts OptionBook.`}
      </p>
    </div>
  );
}
