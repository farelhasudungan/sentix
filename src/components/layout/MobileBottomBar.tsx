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
      className="md:hidden fixed bottom-0 inset-x-0 z-50 h-14 sx-chrome border-t border-b-0 border-[var(--chrome-line)] px-2"
    >
      <div className="h-full grid grid-cols-4 items-center">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-1 rounded-[6px] transition-colors ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
