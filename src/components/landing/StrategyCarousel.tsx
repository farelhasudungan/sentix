'use client';

import React, { useState, useEffect, useId } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pause, Play, ArrowUpRight } from 'lucide-react';
import type { Option, OptionStructure } from '@/types';
import { fmtSignedUsd, fmtUsd } from '@/lib/format';

interface StrategySlide {
  id: OptionStructure;
  title: string;
  kicker: string;
  headline: string;
  summary: string;
  strikesLabel: string;
  strikes: number[];
  isCall: boolean;
  costPerContract: number;
  defaultTarget: number;
}

const SLIDES: StrategySlide[] = [
  {
    id: 'Vanilla',
    title: 'Vanilla Call & Put',
    kicker: '01 · DIRECTIONAL CONVEXITY',
    headline: 'Uncapped upside with strictly capped downside.',
    summary:
      'Express a clean directional view above or below a single strike. Maximum loss is strictly bounded to the USDC premium paid.',
    strikesLabel: '1 Strike · Uncapped Return',
    strikes: [45500],
    isCall: true,
    costPerContract: 310,
    defaultTarget: 47200,
  },
  {
    id: 'Spread',
    title: 'Vertical Spread',
    kicker: '02 · CAPITAL-EFFICIENT BAND',
    headline: 'Lower entry cost for targeted directional moves.',
    summary:
      'Pair a long entry strike with an upper cap strike to reduce premium cost and lower your break-even threshold.',
    strikesLabel: '2 Strikes · Defined Cap',
    strikes: [45000, 46500],
    isCall: true,
    costPerContract: 480,
    defaultTarget: 46500,
  },
  {
    id: 'Butterfly',
    title: 'Butterfly Pin',
    kicker: '03 · PRECISION TARGET PEAK',
    headline: 'High payout multiple around a target settlement price.',
    summary:
      'Capture asymmetric multiples when an asset settles near the center strike at 08:00 UTC expiry.',
    strikesLabel: '3 Strikes · Peak Multiple',
    strikes: [43500, 45000, 46500],
    isCall: true,
    costPerContract: 340,
    defaultTarget: 45000,
  },
  {
    id: 'Condor',
    title: 'Condor Range',
    kicker: '04 · RANGE-BOUND HARVEST',
    headline: 'Earn a flat max-payout plateau across a price band.',
    summary:
      'Profit whenever spot consolidates inside the inner strike corridor, with zero liquidation risk prior to settlement.',
    strikesLabel: '4 Strikes · Profit Corridor',
    strikes: [43000, 44200, 45800, 47000],
    isCall: true,
    costPerContract: 460,
    defaultTarget: 45000,
  },
];

function evalSlidePayoutPerContract(slide: StrategySlide, price: number): number {
  const K = slide.strikes;
  if (K.length === 1) {
    return Math.max(0, price - K[0]);
  }
  if (K.length === 2) {
    const [L, U] = K;
    if (price <= L) return 0;
    if (price >= U) return U - L;
    return price - L;
  }
  if (K.length === 3) {
    const [L, M, U] = K;
    if (price <= L || price >= U) return 0;
    return price <= M ? price - L : U - price;
  }
  const [K1, K2, K3, K4] = K;
  const maxPay = K2 - K1;
  if (price <= K1 || price >= K4) return 0;
  if (price >= K2 && price <= K3) return maxPay;
  return price < K2
    ? ((price - K1) / (K2 - K1)) * maxPay
    : ((K4 - price) / (K4 - K3)) * maxPay;
}

interface StrategyCarouselProps {
  options: Option[];
}

export function StrategyCarousel({ options }: StrategyCarouselProps) {
  const uid = useId().replace(/:/g, '');
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [stake, setStake] = useState(50);
  const [simPrices, setSimPrices] = useState<Record<OptionStructure, number>>({
    Vanilla: SLIDES[0].defaultTarget,
    Spread: SLIDES[1].defaultTarget,
    Butterfly: SLIDES[2].defaultTarget,
    Condor: SLIDES[3].defaultTarget,
  });
  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0, glareX: 50, glareY: 50 });

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const slide = SLIDES[activeIndex];
  const simPrice = simPrices[slide.id];
  const lo = 41500;
  const hi = 48500;

  const contracts = stake / slide.costPerContract;
  const payout = evalSlidePayoutPerContract(slide, simPrice) * contracts;
  const netPnl = payout - stake;
  const roiPct = stake > 0 ? (netPnl / stake) * 100 : 0;

  const liveCount = options.filter((o) => o.structure === slide.id).length;

  // Build SVG payoff path for active slide
  const W = 460;
  const H = 165;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 22;

  const pts = Array.from({ length: 85 }, (_, i) => {
    const p = lo + ((hi - lo) * i) / 84;
    const pnl = evalSlidePayoutPerContract(slide, p) * contracts - stake;
    return { p, pnl };
  });
  const maxY = Math.max(...pts.map((d) => d.pnl), stake * 0.8);
  const minY = Math.min(-stake, -maxY * 0.3);
  const spanY = maxY - minY || 1;

  const toX = (p: number) => padL + ((p - lo) / (hi - lo)) * (W - padL - padR);
  const toY = (v: number) => padT + (1 - (v - minY) / spanY) * (H - padT - padB);
  const zeroY = toY(0);

  const linePath = pts
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(d.p).toFixed(1)} ${toY(d.pnl).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${toX(hi).toFixed(1)} ${zeroY.toFixed(1)} L${toX(lo).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const simX = toX(simPrice);
  const simY = toY(netPnl);

  const goPrev = () => {
    setAutoPlay(false);
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  };

  const goNext = () => {
    setAutoPlay(false);
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  };

  const handleCardPointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setCardTilt({
      rx: -(py - 0.5) * 6,
      ry: (px - 0.5) * 8,
      glareX: px * 100,
      glareY: py * 100,
    });
  };

  const prevIdx = (activeIndex - 1 + SLIDES.length) % SLIDES.length;
  const nextIdx = (activeIndex + 1) % SLIDES.length;

  return (
    <section className="relative border-b border-[var(--line)] bg-[var(--surface-2)]/45 overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-22">
        {/* Centered Header + Segmented Carousel Controls */}
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <span className="sx-eyebrow inline-flex items-center gap-1.5 mb-2.5">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Strategy Architecture
          </span>
          <h2 className="sx-display text-[26px] sm:text-[44px] font-semibold text-[var(--ink)]">
            Four defined-risk structures. One chain.
          </h2>
          <p className="text-[13.5px] sm:text-[14.5px] text-[var(--ink-2)] mt-2.5">
            Cycle through every option payoff topology and scrub the settlement price to inspect real-time convexity.
          </p>

          {/* Carousel Controls Bar (< | Pills | >) */}
          <div className="mt-5 sm:mt-6 inline-flex items-center gap-2 max-w-full justify-center">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous strategy"
              className="hidden sm:flex w-8 h-8 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] hover:text-[var(--ink)] items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="sx-segmented bg-[var(--surface)] p-1 overflow-x-auto max-w-full sx-no-scrollbar">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  data-active={activeIndex === idx}
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveIndex(idx);
                  }}
                  className="sx-segmented-item px-2.5 sm:px-3 py-1 text-[11.5px] sm:text-[12px] whitespace-nowrap"
                >
                  {s.id}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next strategy"
              className="hidden sm:flex w-8 h-8 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] hover:text-[var(--ink)] items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3D Perspective Carousel Stage */}
        <div className="sx-perspective relative flex items-center justify-center">
          {/* Left Ghost Card in 3D Depth (Desktop) */}
          <button
            type="button"
            onClick={goPrev}
            aria-label={`Inspect ${SLIDES[prevIdx].title}`}
            className="hidden xl:flex flex-col justify-between w-64 h-[330px] p-5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)]/70 text-left opacity-55 hover:opacity-85 transition-all duration-300 cursor-pointer shrink-0 -mr-8 z-0"
            style={{
              transform: 'perspective(1200px) rotateY(16deg) scale(0.9)',
            }}
          >
            <div>
              <span className="sx-eyebrow text-[9.5px]">{SLIDES[prevIdx].kicker}</span>
              <div className="sx-display text-[18px] font-semibold text-[var(--ink)] mt-2">
                {SLIDES[prevIdx].title}
              </div>
              <p className="text-[12px] text-[var(--ink-3)] mt-2 line-clamp-3">
                {SLIDES[prevIdx].summary}
              </p>
            </div>
            <span className="sx-mono text-[10.5px] text-[var(--accent-text)]">
              ← Previous structure
            </span>
          </button>

          {/* Active Center 3D-Tilt Interactive Strategy Card */}
          <div
            onMouseMove={handleCardPointerMove}
            onMouseLeave={() => setCardTilt({ rx: 0, ry: 0, glareX: 50, glareY: 50 })}
            className="sx-card sx-preserve-3d relative z-10 w-full max-w-4xl overflow-hidden transition-transform duration-200 ease-out"
            style={{
              transform: `rotateX(${cardTilt.rx.toFixed(2)}deg) rotateY(${cardTilt.ry.toFixed(2)}deg)`,
              boxShadow: 'var(--elevated-shadow)',
            }}
          >
            {/* Subtle dynamic cursor specular reflection */}
            <div
              className="pointer-events-none absolute inset-0 z-20 opacity-40 transition-opacity"
              style={{
                background: `radial-gradient(420px circle at ${cardTilt.glareX}% ${cardTilt.glareY}%, rgba(48,106,255,0.09), transparent 70%)`,
              }}
            />

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] divide-y lg:divide-y-0 lg:divide-x divide-[var(--line)]">
              {/* Left Info Column */}
              <div className="p-4 sm:p-6 lg:p-7 flex flex-col justify-between gap-5 sm:gap-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="sx-eyebrow text-[10px] text-[var(--accent-text)]">
                      {slide.kicker}
                    </span>
                    <span className="sx-mono text-[10px] px-2 py-0.5 rounded-full border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)]">
                      {liveCount > 0 ? `${liveCount} live on Base` : slide.strikesLabel}
                    </span>
                  </div>

                  <h3 className="sx-display text-[22px] sm:text-[28px] font-semibold text-[var(--ink)]">
                    {slide.title}
                  </h3>
                  <p className="text-[14px] font-medium text-[var(--ink)] mt-2">
                    {slide.headline}
                  </p>
                  <p className="text-[13px] text-[var(--ink-2)] leading-relaxed mt-2">
                    {slide.summary}
                  </p>
                </div>

                {/* Stake Selector + Metrics + CTA */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="sx-eyebrow">Simulated Stake</span>
                    <div className="sx-segmented">
                      {[25, 50, 100].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          data-active={stake === amt}
                          onClick={() => {
                            setAutoPlay(false);
                            setStake(amt);
                          }}
                          className="sx-segmented-item sx-mono text-[11px] px-2.5 py-0.5"
                        >
                          ${amt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/60">
                      <div className="sx-eyebrow text-[9.5px]">Max Risk</div>
                      <div className="sx-mono text-[16px] font-semibold text-[var(--negative-ink)] mt-0.5">
                        -{fmtUsd(stake)}
                      </div>
                    </div>
                    <div className="p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/60">
                      <div className="sx-eyebrow text-[9.5px]">Simulated PnL</div>
                      <div
                        className={`sx-mono text-[16px] font-semibold mt-0.5 ${
                          netPnl >= 0 ? 'text-[var(--positive-ink)]' : 'text-[var(--negative-ink)]'
                        }`}
                      >
                        {fmtSignedUsd(netPnl)}{' '}
                        <span className="text-[11px] font-normal">
                          ({roiPct >= 0 ? '+' : ''}
                          {roiPct.toFixed(0)}%)
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href="/trade"
                    className="sx-btn-primary w-full h-10"
                  >
                    <span>Trade {slide.id} on Chain</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {/* Right Interactive Payoff Playground Column */}
              <div className="p-4 sm:p-6 lg:p-7 sx-cross-grid flex flex-col justify-between">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <span className="sx-eyebrow block">Interactive Expiry Scrubber</span>
                    <span className="sx-mono text-[12px] text-[var(--ink-2)]">
                      BTC Settlement:{' '}
                      <strong className="text-[var(--ink)]">
                        ${simPrice.toLocaleString('en-US')}
                      </strong>
                    </span>
                  </div>
                  <span className="sx-mono text-[10px] sm:text-[10.5px] px-2 py-0.5 rounded-[5px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] max-w-full truncate">
                    Strikes: {slide.strikes.map((k) => `$${(k / 1000).toFixed(1)}k`).join(' · ')}
                  </span>
                </div>

                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full h-auto select-none my-2"
                  role="img"
                  aria-label={`${slide.title} interactive payoff chart`}
                >
                  <defs>
                    <pattern
                      id={`carousel-dots-${uid}`}
                      width="5"
                      height="5"
                      patternUnits="userSpaceOnUse"
                    >
                      <circle cx="1.6" cy="1.6" r="1.05" fill="#00c85a" fillOpacity="0.45" />
                    </pattern>
                    <clipPath id={`c-pos-${uid}`}>
                      <rect x={padL} y={0} width={W - padL - padR} height={Math.max(0, zeroY)} />
                    </clipPath>
                    <clipPath id={`c-neg-${uid}`}>
                      <rect x={padL} y={zeroY} width={W - padL - padR} height={Math.max(0, H - zeroY)} />
                    </clipPath>
                  </defs>

                  <line
                    x1={padL}
                    y1={zeroY}
                    x2={W - padR}
                    y2={zeroY}
                    stroke="var(--line-strong)"
                    strokeDasharray="3 3"
                  />

                  <path d={areaPath} fill={`url(#carousel-dots-${uid})`} clipPath={`url(#c-pos-${uid})`} />
                  <path d={areaPath} fill="var(--negative)" fillOpacity="0.09" clipPath={`url(#c-neg-${uid})`} />

                  <path
                    d={linePath}
                    fill="none"
                    stroke="var(--positive)"
                    strokeWidth="2.2"
                    clipPath={`url(#c-pos-${uid})`}
                  />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="var(--negative)"
                    strokeWidth="2.2"
                    clipPath={`url(#c-neg-${uid})`}
                  />

                  {/* Active Scrubber Line & Node */}
                  <line
                    x1={simX}
                    y1={padT}
                    x2={simX}
                    y2={H - padB}
                    stroke="var(--accent)"
                    strokeWidth="1.2"
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx={simX}
                    cy={simY}
                    r="5"
                    fill={netPnl >= 0 ? 'var(--positive)' : 'var(--negative)'}
                    stroke="var(--surface)"
                    strokeWidth="2"
                  />

                  <text
                    x={padL - 6}
                    y={padT + 4}
                    fill="var(--positive-ink)"
                    fontSize="9.5"
                    fontFamily="var(--font-geist-mono), monospace"
                    textAnchor="end"
                  >
                    +{fmtUsd(maxY, 0)}
                  </text>
                  <text
                    x={padL - 6}
                    y={H - padB}
                    fill="var(--negative-ink)"
                    fontSize="9.5"
                    fontFamily="var(--font-geist-mono), monospace"
                    textAnchor="end"
                  >
                    -{fmtUsd(stake, 0)}
                  </text>
                </svg>

                {/* Price Scrubber Input */}
                <div className="pt-2 border-t border-[var(--line)]">
                  <div className="flex items-center gap-3">
                    <span className="sx-mono text-[10.5px] text-[var(--ink-3)]">$41.5k</span>
                    <input
                      type="range"
                      min={lo}
                      max={hi}
                      step={50}
                      value={simPrice}
                      onChange={(e) => {
                        setAutoPlay(false);
                        const nextVal = parseInt(e.target.value, 10);
                        setSimPrices((prev) => ({ ...prev, [slide.id]: nextVal }));
                      }}
                      aria-label="Drag to simulate BTC expiry price"
                      className="sx-range flex-1 h-1.5 rounded-full bg-[var(--surface-3)]"
                    />
                    <span className="sx-mono text-[10.5px] text-[var(--ink-3)]">$48.5k</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Ghost Card in 3D Depth (Desktop) */}
          <button
            type="button"
            onClick={goNext}
            aria-label={`Inspect ${SLIDES[nextIdx].title}`}
            className="hidden xl:flex flex-col justify-between w-64 h-[330px] p-5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)]/70 text-left opacity-55 hover:opacity-85 transition-all duration-300 cursor-pointer shrink-0 -ml-8 z-0"
            style={{
              transform: 'perspective(1200px) rotateY(-16deg) scale(0.9)',
            }}
          >
            <div>
              <span className="sx-eyebrow text-[9.5px]">{SLIDES[nextIdx].kicker}</span>
              <div className="sx-display text-[18px] font-semibold text-[var(--ink)] mt-2">
                {SLIDES[nextIdx].title}
              </div>
              <p className="text-[12px] text-[var(--ink-3)] mt-2 line-clamp-3">
                {SLIDES[nextIdx].summary}
              </p>
            </div>
            <span className="sx-mono text-[10.5px] text-[var(--accent-text)] text-right block">
              Next structure →
            </span>
          </button>
        </div>

        {/* Bottom Progress Indicators + Auto-Play Pause Control */}
        <div className="max-w-4xl mx-auto mt-5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => {
                  setAutoPlay(false);
                  setActiveIndex(idx);
                }}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  activeIndex === idx
                    ? 'w-7 bg-[var(--accent)]'
                    : 'w-2 bg-[var(--line-strong)] hover:bg-[var(--ink-3)]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            aria-label={autoPlay ? 'Pause carousel rotation' : 'Resume carousel rotation'}
            className="w-8 h-8 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] hover:text-[var(--ink)] flex items-center justify-center transition-colors cursor-pointer"
            title={autoPlay ? 'Pause rotation' : 'Play rotation'}
          >
            {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </section>
  );
}
