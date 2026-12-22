'use client';

import React from 'react';
import { TopNav } from '@/components/layout/TopNav';
import { MobileBottomBar } from '@/components/layout/MobileBottomBar';

export default function AppShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <TopNav />
      <div className="flex-1 flex flex-col min-h-0 pb-14 md:pb-0">{children}</div>
      <MobileBottomBar />
    </div>
  );
}
