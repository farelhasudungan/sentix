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
import { COIN_ICONS, SUPPORTED_ASSETS } from '@/lib/assets';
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

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      {/* Full-Width Side-to-Side Frosted Header */}
      <header className="sticky top-0 z-50 h-14 w-full sx-chrome">
        <div className="h-full w-full px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Left Edge: Brand */}
          <div className="justify-self-start flex items-center">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/Sentix.svg"
                alt="Sentix"
                width={26}
                height={26}
                className="rounded-[6px] border border-[var(--line)]"
              />
              <span className="sx-display text-[17px] font-semibold tracking-tight text-[var(--ink)]">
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
          <div className="justify-self-end flex items-center gap-2">
            <ThemeToggle variant="icon" />
            <Link href="/trade" className="sx-btn-primary h-8 px-3.5">
              <span>Launch App</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Centered Editorial Hero Section */}
      <section className="relative border-b border-[var(--line)] sx-cross-grid overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-16 sm:pt-24 sm:pb-20">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-[var(--line)] bg-[var(--surface)] mb-6">
              <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
              <span className="sx-eyebrow text-[10px] text-[var(--ink-2)]">
                On-Chain Options · Base Network · Powered by Thetanuts
              </span>
            </div>

            <h1 className="sx-display text-[44px] sm:text-[68px] lg:text-[80px] font-semibold text-[var(--ink)] mb-6">
              Options trading,
              <br />
              built for clarity.
            </h1>

            <p className="text-[15.5px] sm:text-[18px] text-[var(--ink-2)] max-w-2xl mx-auto leading-relaxed mb-9">
              Execute short-dated Calls, Puts, Vertical Spreads, Butterflies, and Condors on Base
              through a unified Options Chain with real-time breakeven and payoff simulation.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mb-11">
              <Link href="/trade" className="sx-btn-accent h-11 px-6 text-[14px]">
                <span>Open Options Chain</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/portfolio" className="sx-btn-secondary h-11 px-5 text-[14px]">
                <span>Portfolio Analytics</span>
              </Link>
            </div>

            {/* Live Orderbook Telemetry Counters */}
            <div className="grid grid-cols-3 gap-4 pt-7 border-t border-[var(--line)] max-w-lg mx-auto">
              <div>
                <span className="sx-eyebrow block text-[9.5px]">Active Quotes</span>
                <span className="sx-display sx-mono text-[22px] sm:text-[26px] font-semibold text-[var(--ink)] mt-1 block">
                  {optionCount > 0 ? optionCount : '200+'}
                </span>
              </div>
              <div>
                <span className="sx-eyebrow block text-[9.5px]">USDC Liquidity</span>
                <span className="sx-display sx-mono text-[22px] sm:text-[26px] font-semibold text-[var(--accent-text)] mt-1 block">
                  {totalLiquidity > 0
                    ? `$${(totalLiquidity / 1000).toFixed(0)}k`
                    : 'Live'}
                </span>
              </div>
              <div>
                <span className="sx-eyebrow block text-[9.5px]">Liquidation Risk</span>
                <span className="sx-display sx-mono text-[22px] sm:text-[26px] font-semibold text-[var(--positive-ink)] mt-1 block">
                  0%
                </span>
              </div>
            </div>
          </div>

          {/* 3D Hover Market Ticker Cards */}
          <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {SUPPORTED_ASSETS.map((asset) => {
              const spot = marketData[asset];
              const count = options.filter((o) => o.asset === asset).length;
              return (
                <Link
                  key={asset}
                  href={`/trade?asset=${asset}`}
                  className="sx-card px-3.5 py-3 hover:border-[var(--accent)] hover:-translate-y-1 transition-all duration-200 group flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    {COIN_ICONS[asset] && (
                      <Image
                        src={COIN_ICONS[asset]}
                        alt={asset}
                        width={20}
                        height={20}
                        className="object-contain"
                      />
                    )}
                    <div>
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
                      <div className="sx-mono text-[11.5px] text-[var(--ink-2)]">
                        {spot ? `$${fmtPrice(spot)}` : 'Live quote'}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ink-3)] group-hover:text-[var(--accent)] transition-colors" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3D-Perspective Interactive Strategy Carousel */}
      <StrategyCarousel options={options} />

      {/* Live Interactive Options Chain & Payoff Sandbox */}
      <section className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-16 sm:py-22">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="sx-eyebrow inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
              Live Chain Sandbox
            </span>
            <h2 className="sx-display text-[28px] sm:text-[40px] font-semibold text-[var(--ink)] mt-2">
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
        <div className="w-full px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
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

          <div className="flex items-center gap-4">
            <ThemeToggle variant="segmented" />
          </div>
        </div>
      </footer>
    </div>
  );
}
