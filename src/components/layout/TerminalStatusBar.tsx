'use client';

import React from 'react';
import { Activity } from 'lucide-react';

interface TerminalStatusBarProps {
  isLive: boolean;
  isLoading?: boolean;
  onRetry?: () => void;
  totalLiquidityUsd: number;
  latencyMs: number;
  optionCount: number;
}

export function TerminalStatusBar({
  isLive,
  isLoading = false,
  onRetry,
  totalLiquidityUsd,
  latencyMs,
  optionCount,
}: TerminalStatusBarProps) {
  const formattedLiquidity =
    totalLiquidityUsd > 0
      ? totalLiquidityUsd.toLocaleString('en-US', {
          maximumFractionDigits: 0,
        })
      : '—';

  const statusLabel = isLive ? 'Live' : isLoading ? 'Syncing' : 'Reconnecting';

  return (
    <footer className="hidden md:flex items-center justify-between h-7 px-4 border-t border-[var(--line)] bg-[var(--surface)] text-[11px] select-none shrink-0">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => onRetry?.()}
          title={isLive ? 'OrderBook connected — click to refresh' : 'Click to reconnect quotes'}
          className="inline-flex items-center gap-1.5 text-[var(--ink-2)] hover:text-[var(--ink)] transition-colors cursor-pointer"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isLive
                ? 'bg-[var(--positive)]'
                : isLoading
                  ? 'bg-[var(--accent)] animate-pulse'
                  : 'bg-[var(--warning)] animate-pulse'
            }`}
          />
          <span className="sx-mono text-[11px]">{statusLabel}</span>
        </button>

        <span className="h-3 w-px bg-[var(--line)]" />

        <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)]">
          <span className="w-2 h-2 rounded-[2px] bg-[var(--accent)]" />
          <span className="font-medium text-[var(--ink)]">Base Network</span>
        </span>

        <span className="h-3 w-px bg-[var(--line)]" />

        <span className="text-[var(--ink-3)]">
          Liquidity{' '}
          <span className="sx-mono text-[var(--ink)] font-medium ml-1">
            ${formattedLiquidity}
          </span>{' '}
          <span className="sx-mono text-[10px]">USDC</span>
        </span>

        <span className="hidden lg:inline text-[var(--ink-3)]">
          Quotes{' '}
          <span className="sx-mono text-[var(--ink)] font-medium ml-1">
            {optionCount}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-4 text-[var(--ink-3)]">
        <span className="inline-flex items-center gap-1 sx-mono">
          <Activity className="w-3 h-3 text-[var(--accent)]" />
          {latencyMs > 0 ? `${latencyMs}ms` : '—'}
        </span>
        <span className="h-3 w-px bg-[var(--line)]" />
        <span className="sx-mono text-[10px] uppercase tracking-wider">
          Thetanuts OptionBook · v2
        </span>
      </div>
    </footer>
  );
}
