'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { AssetIcon } from '@/components/ui/AssetIcon';
import { ASSET_NAMES } from '@/lib/constants';
import { fmtPrice } from '@/lib/format';
import type { AssetMarketSummary } from '@/types';

interface AssetTickerBarProps {
  assets: readonly string[];
  selectedAsset: string;
  onSelectAsset: (asset: string) => void;
  marketData: Record<string, number>;
  optionCounts: Record<string, number>;
  assetStats?: Record<string, AssetMarketSummary>;
}

export function AssetTickerBar({
  assets,
  selectedAsset,
  onSelectAsset,
  marketData,
  optionCounts,
  assetStats,
}: AssetTickerBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const focusTimer = requestAnimationFrame(() => inputRef.current?.focus());
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter((sym) => {
      const fullName = (ASSET_NAMES[sym] || '').toLowerCase();
      return sym.toLowerCase().includes(q) || fullName.includes(q);
    });
  }, [assets, query]);

  const handlePick = (asset: string) => {
    onSelectAsset(asset);
    setMenuOpen(false);
    setQuery('');
  };

  return (
    <div className="relative z-20 flex items-center gap-1.5 px-2.5 sm:px-3 py-2 border-b border-[var(--line)] bg-[var(--surface)] shrink-0">
      {/* Searchable All-Markets Dropdown */}
      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          className={`inline-flex items-center gap-1.5 h-8 sm:h-7 px-2.5 rounded-[6px] border text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            menuOpen
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
              : 'border-[var(--line-strong)] bg-[var(--surface-2)] hover:border-[var(--ink-3)] text-[var(--ink)]'
          }`}
        >
          <span className="sx-mono text-[11px]">Markets</span>
          <span className="sx-mono text-[10px] px-1 py-px rounded-[4px] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-2)]">
            {assets.length}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[var(--ink-3)] transition-transform duration-150 ${
              menuOpen ? 'rotate-180 text-[var(--accent-text)]' : ''
            }`}
          />
        </button>

        {menuOpen && (
          <div
            role="listbox"
            aria-label="Select option market"
            className="absolute left-0 top-[calc(100%+6px)] w-80 max-w-[calc(100vw-24px)] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] overflow-hidden z-40"
            style={{ boxShadow: 'var(--modal-shadow)' }}
          >
            <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--line)] bg-[var(--surface-2)]/60">
              <Search className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter token…"
                className="flex-1 min-w-0 bg-transparent text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-0.5 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                  aria-label="Clear filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[var(--line)]">
              {filteredAssets.length === 0 ? (
                <div className="py-6 px-4 text-center text-[12px] text-[var(--ink-3)]">
                  No markets matching &ldquo;{query}&rdquo;
                </div>
              ) : (
                filteredAssets.map((asset) => {
                  const active = selectedAsset === asset;
                  const price = marketData[asset];
                  const stats = assetStats?.[asset];
                  const count = stats?.count ?? optionCounts[asset] ?? 0;

                  return (
                    <button
                      key={asset}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handlePick(asset)}
                      className={`w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-soft)]/70'
                          : 'hover:bg-[var(--surface-2)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AssetIcon asset={asset} size={22} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[12.5px] font-semibold text-[var(--ink)]">
                              {asset}
                            </span>
                            <span className="text-[11px] text-[var(--ink-3)] truncate">
                              {ASSET_NAMES[asset] || asset}
                            </span>
                          </div>
                          {stats && stats.structures.length > 0 && (
                            <div className="sx-mono text-[9.5px] text-[var(--ink-3)] truncate mt-0.5">
                              {stats.structures.slice(0, 4).join(' · ')}
                              {stats.structures.length > 4 ? '…' : ''}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="sx-mono text-[12px] font-medium text-[var(--ink)]">
                          {price ? `$${fmtPrice(price)}` : '—'}
                        </div>
                        <div className="sx-mono text-[10px] text-[var(--ink-3)]">
                          {count > 0 ? `${count} quotes` : 'Spot only'}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      <span className="h-4 w-px bg-[var(--line)] shrink-0" />

      {/* Horizontally Scrollable Quick-Switch Ticker Strip */}
      <div className="flex items-center gap-1 overflow-x-auto sx-no-scrollbar min-w-0 flex-1">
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
              <AssetIcon asset={asset} size={15} />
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
    </div>
  );
}
