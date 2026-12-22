'use client';

import React, { useMemo, useState, useId } from 'react';
import { Maximize2, X } from 'lucide-react';
import type { Option } from '@/types';
import { getBreakEvens, payoutAtPrice, sellerPnlAtPrice } from '@/lib/api/payouts';
import { fmtPrice, fmtSignedUsd, fmtStrike, fmtUsd } from '@/lib/format';

interface PayoffSimulatorProps {
  option: Option;
  investment: number;
}

function getUsdValuation(option: Option, investment: number) {
  const isSell = option.side === 'SELL';
  const isCoveredCall = isSell && option.type === 'CALL' && !option.collateralIsUsd;
  const numContracts = isSell
    ? isCoveredCall
      ? investment
      : option.strike > 0
        ? investment / option.strike
        : 0
    : option.pricePerContract > 0
      ? investment / option.pricePerContract
      : 0;

  const usdPricePerContract = isCoveredCall
    ? option.pricePerContract * option.currentPrice
    : option.pricePerContract;

  const investmentUsd = isCoveredCall ? investment * option.currentPrice : investment;
  const premiumEarnedUsd = isSell ? numContracts * usdPricePerContract : 0;

  return {
    isSell,
    isCoveredCall,
    numContracts,
    usdPricePerContract,
    investmentUsd,
    premiumEarnedUsd,
  };
}

function evalPnl(
  option: Option,
  numContracts: number,
  investmentUsd: number,
  premiumEarnedUsd: number,
  price: number
): number {
  const isCall = option.type === 'CALL';
  if (option.side === 'SELL') {
    return sellerPnlAtPrice(
      option.raw.order.strikes,
      isCall,
      numContracts,
      premiumEarnedUsd,
      price
    );
  }
  return payoutAtPrice(option.raw.order.strikes, isCall, numContracts, price) - investmentUsd;
}

function PayoffSvg({
  option,
  investment,
  targetPrice,
  onTargetChange,
  large = false,
}: {
  option: Option;
  investment: number;
  targetPrice: number;
  onTargetChange: (price: number) => void;
  large?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const isCall = option.type === 'CALL';
  const { numContracts, usdPricePerContract, investmentUsd, premiumEarnedUsd } =
    getUsdValuation(option, investment);

  const { lo, hi, pts, maxPnl, minPnl, breakEvens } = useMemo(() => {
    const anchors = [option.currentPrice, ...option.strikes].filter((n) => n > 0);
    const minAnchor = Math.min(...anchors);
    const maxAnchor = Math.max(...anchors);
    const spread = Math.max(maxAnchor - minAnchor, option.currentPrice * 0.08, 1e-4);
    const loBound = Math.max(0, minAnchor - spread * 1.15);
    const hiBound = maxAnchor + spread * 1.15;

    const steps = 90;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const price = loBound + ((hiBound - loBound) * i) / steps;
      const pnl = evalPnl(option, numContracts, investmentUsd, premiumEarnedUsd, price);
      return { price, pnl };
    });

    const pnls = points.map((p) => p.pnl);
    const be = getBreakEvens(
      option.raw.order.strikes,
      isCall,
      usdPricePerContract,
      option.currentPrice
    );

    const refBase = Math.max(option.side === 'SELL' ? premiumEarnedUsd : investmentUsd, 1);
    const maxComputed = Math.max(...pnls, refBase * 0.5, 1);
    const minComputed = Math.min(...pnls, option.side === 'SELL' ? -refBase * 2 : -refBase, -maxComputed * 0.26, -1);

    return {
      lo: loBound,
      hi: hiBound,
      pts: points,
      maxPnl: maxComputed,
      minPnl: minComputed,
      breakEvens: be,
    };
  }, [option, isCall, numContracts, usdPricePerContract, investmentUsd, premiumEarnedUsd]);

  const W = large ? 620 : 420;
  const H = large ? 220 : 128;
  const padL = 48;
  const padR = 14;
  const padT = 18;
  const padB = 20;

  const spanX = hi - lo || 1;
  const spanY = maxPnl - minPnl || 1;
  const x = (price: number) => padL + ((price - lo) / spanX) * (W - padL - padR);
  const y = (pnl: number) => padT + (1 - (pnl - minPnl) / spanY) * (H - padT - padB);
  const clampX = (px: number) => Math.max(padL, Math.min(W - padR, px));

  const zeroY = y(0);
  const clampedTarget = Math.max(lo, Math.min(hi, targetPrice));
  const targetPnl = evalPnl(
    option,
    numContracts,
    investmentUsd,
    premiumEarnedUsd,
    clampedTarget
  );
  const targetX = clampX(x(clampedTarget));
  const targetY = y(targetPnl);

  const fullPath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.price).toFixed(1)} ${y(p.pnl).toFixed(1)}`)
    .join(' ');
  const areaPath = `${fullPath} L${x(hi).toFixed(1)} ${zeroY.toFixed(1)} L${x(lo).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const spotX = clampX(x(option.currentPrice));

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="Payoff at expiry curve"
      >
        <defs>
          <pattern
            id={`dots-${uid}`}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1.5" cy="1.5" r="0.95" fill="#00c85a" fillOpacity="0.45" />
          </pattern>

          <clipPath id={`clip-pos-${uid}`}>
            <rect x={padL} y={padT - 4} width={W - padL - padR} height={Math.max(0, zeroY - padT + 4)} />
          </clipPath>
          <clipPath id={`clip-neg-${uid}`}>
            <rect x={padL} y={zeroY} width={W - padL - padR} height={Math.max(0, H - padB - zeroY + 4)} />
          </clipPath>
        </defs>

        <line
          x1={padL}
          y1={zeroY}
          x2={W - padR}
          y2={zeroY}
          stroke="var(--line-strong)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        <path d={areaPath} fill={`url(#dots-${uid})`} clipPath={`url(#clip-pos-${uid})`} />
        <path d={areaPath} fill="var(--negative)" fillOpacity="0.09" clipPath={`url(#clip-neg-${uid})`} />

        <path
          d={fullPath}
          fill="none"
          stroke="var(--positive)"
          strokeWidth="2"
          clipPath={`url(#clip-pos-${uid})`}
        />
        <path
          d={fullPath}
          fill="none"
          stroke="var(--negative)"
          strokeWidth="2"
          clipPath={`url(#clip-neg-${uid})`}
        />

        <line
          x1={spotX}
          y1={padT}
          x2={spotX}
          y2={H - padB}
          stroke="var(--ink-3)"
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="2 3"
        />

        {breakEvens.map((be, idx) => {
          const bx = clampX(x(be));
          return (
            <circle
              key={idx}
              cx={bx}
              cy={zeroY}
              r="3"
              fill="var(--surface)"
              stroke="var(--accent)"
              strokeWidth="1.75"
            />
          );
        })}

        <line
          x1={targetX}
          y1={padT}
          x2={targetX}
          y2={H - padB}
          stroke="var(--accent)"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <circle
          cx={targetX}
          cy={targetY}
          r="4.5"
          fill={targetPnl >= 0 ? 'var(--positive)' : 'var(--negative)'}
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
          +{fmtUsd(Math.max(0, maxPnl), 0)}
        </text>
        {Math.abs(zeroY - (H - padB)) >= 14 && Math.abs(zeroY - (padT + 4)) >= 14 && (
          <text
            x={padL - 6}
            y={zeroY + 3}
            fill="var(--ink-3)"
            fontSize="9.5"
            fontFamily="var(--font-geist-mono), monospace"
            textAnchor="end"
          >
            $0
          </text>
        )}
        <text
          x={padL - 6}
          y={H - padB + 2}
          fill="var(--negative-ink)"
          fontSize="9.5"
          fontFamily="var(--font-geist-mono), monospace"
          textAnchor="end"
        >
          {minPnl < 0 ? `-${fmtUsd(Math.abs(minPnl), 0)}` : '$0'}
        </text>

        <text
          x={padL}
          y={H - 4}
          fill="var(--ink-3)"
          fontSize="9.5"
          fontFamily="var(--font-geist-mono), monospace"
        >
          ${fmtStrike(lo)}
        </text>
        <text
          x={spotX}
          y={H - 4}
          fill="var(--ink-2)"
          fontSize="9.5"
          fontFamily="var(--font-geist-mono), monospace"
          textAnchor="middle"
        >
          now
        </text>
        <text
          x={W - padR}
          y={H - 4}
          fill="var(--ink-3)"
          fontSize="9.5"
          fontFamily="var(--font-geist-mono), monospace"
          textAnchor="end"
        >
          ${fmtStrike(hi)}
        </text>
      </svg>

      <div className="mt-1.5 flex items-center gap-2.5">
        <span className="sx-mono text-[10px] text-[var(--ink-3)] shrink-0">
          ${fmtStrike(lo)}
        </span>
        <input
          type="range"
          min={lo}
          max={hi}
          step={(hi - lo) / 200}
          value={clampedTarget}
          onChange={(e) => onTargetChange(parseFloat(e.target.value))}
          aria-label="Simulated expiry price"
          className="sx-range flex-1 h-1.5 rounded-full bg-[var(--surface-3)]"
        />
        <span className="sx-mono text-[10px] text-[var(--ink-3)] shrink-0">
          ${fmtStrike(hi)}
        </span>
      </div>
    </div>
  );
}

export function PayoffSimulator({ option, investment }: PayoffSimulatorProps) {
  const initialPrice = option.breakEven || option.currentPrice;
  const priceDigits = option.currentPrice >= 100 ? 2 : option.currentPrice >= 1 ? 3 : 4;
  const [targetPrice, setTargetPrice] = useState<number>(initialPrice);
  const [priceInput, setPriceInput] = useState<string>(initialPrice.toFixed(priceDigits));
  const [expanded, setExpanded] = useState(false);

  const handleSliderChange = (next: number) => {
    setTargetPrice(next);
    setPriceInput(next.toFixed(priceDigits));
  };

  const { numContracts, investmentUsd, premiumEarnedUsd } = getUsdValuation(option, investment);
  const simulatedPnl = evalPnl(
    option,
    numContracts,
    investmentUsd,
    premiumEarnedUsd,
    targetPrice
  );
  const isNearZero = Math.abs(simulatedPnl) < 0.05;

  const outcomeSummary = (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
      <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--ink-2)]">
        <span>If {option.asset} closes at</span>
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-[5px] border border-[var(--line-strong)] bg-[var(--surface)] focus-within:border-[var(--accent)]">
          <span className="sx-mono text-[11px] text-[var(--ink-3)] mr-0.5">$</span>
          <input
            type="text"
            inputMode="decimal"
            value={priceInput}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '' || /^[0-9]*\.?[0-9]*$/.test(val)) {
                setPriceInput(val);
                const parsed = parseFloat(val);
                if (!isNaN(parsed) && parsed > 0) setTargetPrice(parsed);
              }
            }}
            className="w-[74px] bg-transparent sx-mono text-[11.5px] font-semibold text-[var(--ink)] outline-none"
          />
        </span>
        {isNearZero ? (
          <span className="font-medium text-[var(--ink)]">you break even</span>
        ) : (
          <span
            className={`sx-mono font-semibold ${
              simulatedPnl > 0 ? 'text-[var(--positive-ink)]' : 'text-[var(--negative-ink)]'
            }`}
          >
            {fmtSignedUsd(simulatedPnl)}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => setExpanded(true)}
        title="Enlarge payoff simulator"
        className="w-6 h-6 rounded-[5px] text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--surface-3)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <>
      <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/55 p-3">
        {outcomeSummary}
        <PayoffSvg
          option={option}
          investment={investment}
          targetPrice={targetPrice}
          onTargetChange={handleSliderChange}
        />
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-sm"
          onClick={() => setExpanded(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90dvh] bg-[var(--surface)] border border-[var(--line-strong)] rounded-[12px] flex flex-col overflow-hidden"
            style={{ boxShadow: 'var(--modal-shadow)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-[var(--line)] shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)] shrink-0" />
                  <h3 className="text-[13.5px] sm:text-[14px] font-semibold text-[var(--ink)] truncate">
                    {option.side === 'SELL' ? 'Writer' : 'Payoff'} at expiry — {option.asset}{' '}
                    {option.type} ({option.structure})
                  </h3>
                </div>
                <p className="sx-mono text-[10.5px] sm:text-[11px] text-[var(--ink-3)] mt-0.5 truncate">
                  Spot ${fmtPrice(option.currentPrice)} ·{' '}
                  {option.side === 'SELL' ? 'Collateral' : 'Stake'} {investment}{' '}
                  {option.collateralSymbol} · {numContracts.toFixed(4)} contracts
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              {outcomeSummary}
              <PayoffSvg
                option={option}
                investment={investment}
                targetPrice={targetPrice}
                onTargetChange={handleSliderChange}
                large
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
