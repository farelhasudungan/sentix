'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  Table2,
  LineChart,
} from 'lucide-react';
import { useQuotes } from '@/hooks/useQuotes';
import { DEFAULT_ASSETS } from '@/lib/assets';
import { AssetIcon } from '@/components/ui/AssetIcon';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { StrategyCarousel } from '@/components/landing/StrategyCarousel';
import { InteractiveChainPreview } from '@/components/landing/InteractiveChainPreview';
import { fmtPrice } from '@/lib/format';

export default function LandingPage() {
  const { data: quotesPayload } = useQuotes();
  const options = quotesPayload?.options ?? [];
  const marketData = quotesPayload?.marketData ?? {};
  const totalLiquidity = quotesPayload?.totalLiquidityUsd ?? 0;
  const optionCount = options.length;
  const liveAssets = quotesPayload?.assets?.length ? quotesPayload.assets : [...DEFAULT_ASSETS];
  const featuredAssets = liveAssets.slice(0, 12);
  const gridColsClass =
    featuredAssets.length === 6 || featuredAssets.length >= 12
      ? 'lg:grid-cols-6'
      : 'lg:grid-cols-5';

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      {/* Full-Width Side-to-Side Frosted Header */}
      <header className="sticky top-0 z-50 h-14 w-full sx-chrome">
        <div className="h-full w-full px-3 sm:px-6 lg:px-8 flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] gap-2 sm:gap-4">
          {/* Left Edge: Brand */}
          <div className="md:justify-self-start flex items-center shrink-0">
            <Link href="/" className="flex items-center gap-2 sm:gap-2.5">
              <Image
                src="/Sentix.svg"
                alt="Sentix"
                width={26}
                height={26}
                className="rounded-[6px] border border-[var(--line)] shrink-0"
              />
              <span className="sx-display text-[16px] sm:text-[17px] font-semibold tracking-tight text-[var(--ink)]">
                Sentix
              </span>
            </Link>
          </div>

          {/* Center: Primary Navigation */}
          <nav
            className="hidden md:flex items-center justify-self-center h-14 gap-7 text-[13.5px] font-medium text-[var(--ink-2)]"
            aria-label="Primary navigation"
          >
            <Link href="/trade" className="hover:text-[var(--ink)] transition-colors">
              Trade
            </Link>
            <Link href="/portfolio" className="hover:text-[var(--ink)] transition-colors">
              Portfolio
            </Link>
            <Link href="/positions" className="hover:text-[var(--ink)] transition-colors">
              Positions
            </Link>
            <Link href="/profile" className="hover:text-[var(--ink)] transition-colors">
              Profile
            </Link>
          </nav>

          {/* Right Edge: Theme + CTA */}
          <div className="md:justify-self-end flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle variant="icon" />
            <Link href="/trade" className="sx-btn-primary h-8 px-3 sm:px-3.5 text-[12px] sm:text-[13px] whitespace-nowrap">
              <span>Launch App</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Centered Editorial Hero Section */}
      <section className="relative border-b border-[var(--line)] sx-cross-grid overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-24 sm:pb-20">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--surface)] mb-5 sm:mb-6 max-w-full">
              <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)] shrink-0" />
              <span className="sx-eyebrow text-[9.5px] sm:text-[10px] text-[var(--ink-2)] truncate">
                On-Chain Options · Base · Thetanuts
              </span>
            </div>

            <h1 className="sx-display text-[38px] sm:text-[64px] lg:text-[80px] font-semibold text-[var(--ink)] mb-5 sm:mb-6">
              Options trading,
              <br />
              built for clarity.
            </h1>

            <p className="text-[14.5px] sm:text-[18px] text-[var(--ink-2)] max-w-2xl mx-auto leading-relaxed mb-7 sm:mb-9">
              Execute short-dated Calls, Puts, Vertical Spreads, Butterflies, and Condors on Base
              through a unified Options Chain with real-time breakeven and payoff simulation.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 mb-9 sm:mb-11">
              <Link href="/trade" className="sx-btn-accent h-11 px-6 text-[14px]">
                <span>Open Options Chain</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/portfolio" className="sx-btn-secondary h-11 px-5 text-[14px]">
                <span>Portfolio Analytics</span>
              </Link>
            </div>

            {/* Live Orderbook Telemetry Counters */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-6 sm:pt-7 border-t border-[var(--line)] max-w-lg mx-auto">
              <div>
                <span className="sx-eyebrow block text-[8.5px] sm:text-[9.5px]">Active Quotes</span>
                <span className="sx-display sx-mono text-[19px] sm:text-[26px] font-semibold text-[var(--ink)] mt-1 block">
                  {optionCount > 0 ? optionCount : '300+'}
                </span>
              </div>
              <div>
                <span className="sx-eyebrow block text-[8.5px] sm:text-[9.5px]">Live Markets</span>
                <span className="sx-display sx-mono text-[19px] sm:text-[26px] font-semibold text-[var(--accent-text)] mt-1 block">
                  {liveAssets.length}
                </span>
              </div>
              <div>
                <span className="sx-eyebrow block text-[8.5px] sm:text-[9.5px]">USDC Liquidity</span>
                <span className="sx-display sx-mono text-[19px] sm:text-[26px] font-semibold text-[var(--positive-ink)] mt-1 block">
                  {totalLiquidity > 0
                    ? totalLiquidity >= 1_000_000
                      ? `$${(totalLiquidity / 1_000_000).toFixed(1)}M`
                      : `$${(totalLiquidity / 1000).toFixed(0)}k`
                    : 'Live'}
                </span>
              </div>
            </div>
          </div>

          {/* 3D Hover Market Ticker Cards */}
          <div className={`mt-9 sm:mt-12 grid grid-cols-2 sm:grid-cols-3 ${gridColsClass} gap-2 sm:gap-2.5`}>
            {featuredAssets.map((asset, idx) => {
              const spot = marketData[asset];
              const count = options.filter((o) => o.asset === asset).length;
              const isLastOddMobile =
                featuredAssets.length % 2 === 1 && idx === featuredAssets.length - 1;
              return (
                <Link
                  key={asset}
                  href={`/trade?asset=${asset}`}
                  className={`sx-card px-3 sm:px-3.5 py-2.5 sm:py-3 hover:border-[var(--accent)] hover:-translate-y-1 transition-all duration-200 group flex items-center justify-between ${
                    isLastOddMobile ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AssetIcon asset={asset} size={20} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12.5px] font-semibold text-[var(--ink)] group-hover:text-[var(--accent-text)] transition-colors">
                          {asset}
                        </span>
                        {count > 0 && (
                          <span className="sx-mono text-[9.5px] text-[var(--ink-3)]">
                            ({count})
                          </span>
                        )}
                      </div>
                      <div className="sx-mono text-[11.5px] text-[var(--ink-2)] truncate">
                        {spot ? `$${fmtPrice(spot)}` : 'Live quote'}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ink-3)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3D-Perspective Interactive Strategy Carousel */}
      <StrategyCarousel options={options} />

      {/* Live Interactive Options Chain & Payoff Sandbox */}
      <section className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-22">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 mb-6 sm:mb-8">
          <div>
            <span className="sx-eyebrow inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
              Live Chain Sandbox
            </span>
            <h2 className="sx-display text-[26px] sm:text-[40px] font-semibold text-[var(--ink)] mt-2">
              Test live Base strikes right here.
            </h2>
          </div>
          <p className="text-[13.5px] text-[var(--ink-2)] max-w-md">
            Switch markets and click any Call or Put strike cell below to inspect its exact expiry
            payoff before launching the full terminal.
          </p>
        </div>

        <InteractiveChainPreview options={options} marketData={marketData} />
      </section>

      {/* Architectural Pillars */}
      <section className="border-t border-[var(--line)] bg-[var(--surface)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div className="p-5 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--line-strong)] hover:-translate-y-1 transition-all duration-200">
              <div className="flex items-center justify-between mb-4">
                <span className="sx-eyebrow text-[10px]">01 · Unified Chain</span>
                <Table2 className="w-4 h-4 text-[var(--accent)]" />
              </div>
              <h3 className="text-[16px] font-semibold text-[var(--ink)] mb-2">
                Precision Strike Ladder
              </h3>
              <p className="text-[13.5px] text-[var(--ink-2)] leading-relaxed">
                Compare Calls, Puts, Ranges, and Spreads around live spot prices with instant
                distance-to-strike percentages, payout multiples, and optional Greeks.
              </p>
            </div>

            <div className="p-5 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--line-strong)] hover:-translate-y-1 transition-all duration-200">
              <div className="flex items-center justify-between mb-4">
                <span className="sx-eyebrow text-[10px]">02 · Live Mark-to-Market</span>
                <LineChart className="w-4 h-4 text-[var(--accent)]" />
              </div>
              <h3 className="text-[16px] font-semibold text-[var(--ink)] mb-2">
                Portfolio &amp; Position Clarity
              </h3>
              <p className="text-[13.5px] text-[var(--ink-2)] leading-relaxed">
                Monitor live ITM/OTM status against current spot prices, track cumulative settled
                PnL curves, and break down win rate by asset and option structure.
              </p>
            </div>

            <div className="p-5 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--line-strong)] hover:-translate-y-1 transition-all duration-200">
              <div className="flex items-center justify-between mb-4">
                <span className="sx-eyebrow text-[10px]">03 · Non-Custodial</span>
                <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
              </div>
              <h3 className="text-[16px] font-semibold text-[var(--ink)] mb-2">
                Defined-Risk Base Execution
              </h3>
              <p className="text-[13.5px] text-[var(--ink-2)] leading-relaxed">
                Every contract settles transparently on Base via Thetanuts OptionBook with
                single-trade exact USDC approval support and verifiable BaseScan receipts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Side-to-Side Footer */}
      <footer className="border-t border-[var(--line)] bg-[var(--bg)] mt-auto">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-7 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 sm:gap-3">
            <Image
              src="/Sentix.svg"
              alt="Sentix"
              width={22}
              height={22}
              className="rounded-[5px] border border-[var(--line)]"
            />
            <span className="text-[13px] font-semibold text-[var(--ink)]">Sentix</span>
            <span className="text-[var(--line-strong)]">·</span>
            <span className="sx-mono text-[11px] text-[var(--ink-3)]">
              Powered by Thetanuts on Base
            </span>
          </div>

          <nav className="flex md:hidden items-center gap-4 text-[12.5px] font-medium text-[var(--ink-2)]">
            <Link href="/trade" className="hover:text-[var(--ink)]">
              Trade
            </Link>
            <Link href="/portfolio" className="hover:text-[var(--ink)]">
              Portfolio
            </Link>
            <Link href="/positions" className="hover:text-[var(--ink)]">
              Positions
            </Link>
            <Link href="/profile" className="hover:text-[var(--ink)]">
              Profile
            </Link>
          </nav>

          <div className="flex items-center gap-4">
            <ThemeToggle variant="segmented" />
          </div>
        </div>
      </footer>
    </div>
  );
}
