'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CandlestickChart, PieChart, Layers, User } from 'lucide-react';

const ITEMS = [
  { href: '/trade', label: 'Trade', icon: CandlestickChart },
  { href: '/portfolio', label: 'Portfolio', icon: PieChart },
  { href: '/positions', label: 'Positions', icon: Layers },
  { href: '/profile', label: 'Profile', icon: User },
];

export function MobileBottomBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 sx-chrome border-t border-b-0 border-[var(--chrome-line)] px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]"
    >
      <div className="min-h-[50px] grid grid-cols-4 items-center gap-1">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 py-1.5 rounded-[8px] transition-colors ${
                active
                  ? 'text-[var(--accent-text)] bg-[var(--accent-soft)]/55'
                  : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[10.5px] font-medium leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
