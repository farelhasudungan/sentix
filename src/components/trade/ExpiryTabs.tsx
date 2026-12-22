'use client';

import React from 'react';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import { formatExpiryTabTitle } from '@/lib/format';

export interface ExpiryBucket {
  timestamp: number;
  count: number;
}

interface ExpiryTabsProps {
  expiries: ExpiryBucket[];
  selectedExpiry: number | null;
  onSelectExpiry: (timestamp: number) => void;
}

export function ExpiryTabs({
  expiries,
  selectedExpiry,
  onSelectExpiry,
}: ExpiryTabsProps) {
  if (expiries.length === 0) {
    return (
      <div className="px-3 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-[12px] text-[var(--ink-3)]">
        No active settlement dates available for this asset.
      </div>
    );
  }

  return (
    <div
      className="grid gap-1.5"
      style={{
        gridTemplateColumns: `repeat(${Math.min(expiries.length, 3)}, minmax(0, 1fr))`,
      }}
    >
      {expiries.slice(0, 3).map((exp) => {
        const active = selectedExpiry === exp.timestamp;
        const { title, subtitle } = formatExpiryTabTitle(exp.timestamp);

        return (
          <button
            key={exp.timestamp}
            type="button"
            onClick={() => onSelectExpiry(exp.timestamp)}
            className={`text-left px-2 sm:px-3 py-2 rounded-[8px] border transition-all cursor-pointer min-w-0 ${
              active
                ? 'bg-[var(--surface)] border-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent)]'
                : 'bg-[var(--surface-2)]/60 border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className={`text-[12px] sm:text-[12.5px] font-semibold truncate ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-2)]'
                }`}
              >
                {title}
              </span>
              {active && <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)] shrink-0" />}
            </div>
            <div className="sx-mono text-[10px] text-[var(--ink-3)] truncate mt-0.5">
              <span className="sm:hidden">{subtitle.split('·')[0]?.trim()}</span>
              <span className="hidden sm:inline">{subtitle}</span>
            </div>
            <div className="mt-1">
              <CountdownTimer
                expiryTimestamp={exp.timestamp}
                compact
                className={active ? 'text-[var(--accent-text)] font-medium' : ''}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}
