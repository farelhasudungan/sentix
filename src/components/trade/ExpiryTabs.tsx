'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({ left: false, right: false });

  const useScrollStrip = expiries.length > 3;

  const updateScrollIndicators = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setScrollState((prev) =>
      prev.left === canLeft && prev.right === canRight
        ? prev
        : { left: canLeft, right: canRight }
    );
  }, []);

  useEffect(() => {
    if (!useScrollStrip) return;
    const el = scrollRef.current;
    if (!el) return;

    const rafId = requestAnimationFrame(updateScrollIndicators);

    const onScroll = () => updateScrollIndicators();
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    const ro = new ResizeObserver(() => {
      requestAnimationFrame(updateScrollIndicators);
    });
    ro.observe(el);

    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('wheel', onWheel);
    };
  }, [useScrollStrip, expiries.length, updateScrollIndicators]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 230, behavior: 'smooth' });
  };

  if (expiries.length === 0) {
    return (
      <div className="px-3 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-[12px] text-[var(--ink-3)]">
        No active settlement dates available for this asset.
      </div>
    );
  }

  return (
    <div className="relative group/expiry">
      {/* Desktop Left Scroll Button */}
      {useScrollStrip && scrollState.left && (
        <div className="hidden sm:flex items-center absolute left-0 top-0 bottom-2 z-10 pr-4 bg-gradient-to-r from-[var(--surface)] via-[var(--surface)]/90 to-transparent pointer-events-none">
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            aria-label="Scroll earlier settlement dates"
            className="pointer-events-auto w-6 h-6 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] text-[var(--ink-2)] shadow-sm flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div
        ref={scrollRef}
        className={
          useScrollStrip
            ? 'flex items-stretch gap-1.5 overflow-x-auto pb-1.5 sm:pb-2'
            : 'grid gap-1.5'
        }
        style={
          useScrollStrip
            ? undefined
            : {
                gridTemplateColumns: `repeat(${Math.min(expiries.length, 3)}, minmax(0, 1fr))`,
              }
        }
      >
        {expiries.map((exp) => {
          const active = selectedExpiry === exp.timestamp;
          const { title, subtitle, isHourly } = formatExpiryTabTitle(exp.timestamp);

          return (
            <button
              key={exp.timestamp}
              type="button"
              onClick={() => onSelectExpiry(exp.timestamp)}
              className={`text-left px-2.5 sm:px-3 py-2 rounded-[8px] border transition-all cursor-pointer ${
                useScrollStrip ? 'min-w-[104px] sm:min-w-[114px] shrink-0' : 'min-w-0'
              } ${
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
                {isHourly ? (
                  <span className="sx-mono text-[9px] px-1 py-px rounded-[3px] bg-[var(--warning-soft)] text-[var(--warning-ink)] font-semibold shrink-0">
                    1H
                  </span>
                ) : (
                  <span
                    className={`sx-mono text-[9.5px] shrink-0 ${
                      active ? 'text-[var(--accent-text)] font-semibold' : 'text-[var(--ink-3)]'
                    }`}
                  >
                    {exp.count}
                  </span>
                )}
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

      {/* Desktop Right Scroll Button */}
      {useScrollStrip && scrollState.right && (
        <div className="hidden sm:flex items-center absolute right-0 top-0 bottom-2 z-10 pl-4 bg-gradient-to-l from-[var(--surface)] via-[var(--surface)]/90 to-transparent pointer-events-none">
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            aria-label="Scroll later settlement dates"
            className="pointer-events-auto w-6 h-6 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] text-[var(--ink-2)] shadow-sm flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
