'use client';

import React from 'react';
import Image from 'next/image';
import { COIN_ICONS } from '@/lib/assets';
import { fmtPrice } from '@/lib/format';

interface AssetTickerBarProps {
  assets: readonly string[];
  selectedAsset: string;
  onSelectAsset: (asset: string) => void;
  marketData: Record<string, number>;
  optionCounts: Record<string, number>;
}

export function AssetTickerBar({
  assets,
  selectedAsset,
  onSelectAsset,
  marketData,
  optionCounts,
}: AssetTickerBarProps) {
  return (
    <div className="flex items-center gap-1 px-2.5 sm:px-3 py-2 border-b border-[var(--line)] bg-[var(--surface)] overflow-x-auto sx-no-scrollbar shrink-0">
      {assets.map((asset) => {
        const active = selectedAsset === asset;
        const price = marketData[asset];
        const count = optionCounts[asset] ?? 0;

        return (
          <button
            key={asset}
            type="button"
            onClick={() => onSelectAsset(asset)}
            className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-[6px] border text-[12px] transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              active
                ? 'bg-[var(--surface-2)] border-[var(--accent)] text-[var(--ink)] font-semibold'
                : 'bg-transparent border-transparent hover:bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
          >
            {COIN_ICONS[asset] && (
              <Image
                src={COIN_ICONS[asset]}
                alt={asset}
                width={15}
                height={15}
                className="object-contain shrink-0"
              />
            )}
            <span className="font-medium">{asset}</span>
            <span className="sx-mono text-[11.5px] text-[var(--ink-2)]">
              {price ? `$${fmtPrice(price)}` : '—'}
            </span>
            {active && count > 0 && (
              <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
