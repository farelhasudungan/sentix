/**
 * Thetanuts Payout & Pricing Utilities
 * Based on: https://docs.thetanuts.finance/for-builders/payouts-and-pricing-intuition
 */

import { formatUnits } from 'viem';
import { STRIKE_DECIMALS } from '@/lib/constants';
import type { OptionStructure } from '@/types';

export function parseStrikeValues(strikes: (bigint | number | string)[]): number[] {
  return strikes.map((s) => parseFloat(formatUnits(BigInt(s), STRIKE_DECIMALS)));
}

/**
 * Calculate strike width based on option structure type
 */
export function getStrikeWidth(strikes: (bigint | number | string)[]): number {
  const k = parseStrikeValues(strikes);

  if (k.length === 1) {
    return k[0];
  }
  if (k.length === 2) {
    const [k1, k2] = k;
    return Math.abs(k2 - k1);
  }
  if (k.length === 3) {
    const [lo, mid] = k;
    return Math.abs(mid - lo);
  }
  if (k.length === 4) {
    return Math.abs(k[1] - k[0]);
  }
  if (k.length > 4) {
    return Math.max(...k) - Math.min(...k);
  }
  return 0;
}

/**
 * Calculate max gross payout for bounded structures (Spread / Binary / Butterfly / Condor)
 */
export function calculateMaxPayout(strikeWidth: number, numContracts: number): number {
  return strikeWidth * numContracts;
}

/**
 * Calculate max NET profit for bounded structures (gross max payout minus investment).
 * Returns Infinity for uncapped vanilla options.
 */
export function calculateMaxNetProfit(
  strikes: (bigint | number | string)[],
  numContracts: number,
  investment: number
): number {
  if (strikes.length <= 1) return Infinity;
  const width = getStrikeWidth(strikes);
  return width * numContracts - investment;
}

/**
 * Calculate gross payout at settlement for a given price.
 * Handles Vanilla (1 strike), Spreads/Binaries (2), Butterflies (3), and Condors (4).
 */
export function payoutAtPrice(
  strikes: (bigint | number | string)[],
  isCall: boolean,
  numContracts: number,
  settlementPrice: number
): number {
  const K = parseStrikeValues(strikes);
  const S = settlementPrice;

  if (K.length === 1) {
    const strike = K[0];
    return isCall
      ? Math.max(S - strike, 0) * numContracts
      : Math.max(strike - S, 0) * numContracts;
  }

  if (K.length === 2) {
    const [L, U] = K[0] <= K[1] ? [K[0], K[1]] : [K[1], K[0]];
    if (isCall) {
      if (S <= L) return 0;
      if (S >= U) return (U - L) * numContracts;
      return (S - L) * numContracts;
    } else {
      if (S >= U) return 0;
      if (S <= L) return (U - L) * numContracts;
      return (U - S) * numContracts;
    }
  }

  if (K.length === 3) {
    const [L, M, U] = [...K].sort((a, b) => a - b);
    const w = M - L;
    if (w <= 0 || S <= L || S >= U) return 0;
    if (S === M) return w * numContracts;
    return S < M
      ? ((S - L) / w) * w * numContracts
      : ((U - S) / (U - M)) * w * numContracts;
  }

  if (K.length === 4) {
    const [K1, K2, K3, K4] = [...K].sort((a, b) => a - b);
    const max = (K2 - K1) * numContracts;
    if (max <= 0 || S <= K1 || S >= K4) return 0;
    if (S >= K2 && S <= K3) return max;
    if (S < K2) return ((S - K1) / (K2 - K1)) * max;
    return ((K4 - S) / (K4 - K3)) * max;
  }

  return 0;
}

/**
 * Calculate net PnL at settlement for a short/writer position (SELL side).
 */
export function sellerPnlAtPrice(
  strikes: (bigint | number | string)[],
  isCall: boolean,
  numContracts: number,
  premiumReceivedUsd: number,
  settlementPrice: number
): number {
  return premiumReceivedUsd - payoutAtPrice(strikes, isCall, numContracts, settlementPrice);
}

function toTitleLabel(raw: string): string {
  return raw
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Get option structure type label dynamically using strike count and optional API metadata.
 */
export function getStructureType(
  strikeCount: number,
  meta?: { type?: string; product?: string; ticker?: string; name?: string }
): OptionStructure {
  const typeLower = meta?.type?.toLowerCase() ?? '';
  const productLower = meta?.product?.toLowerCase() ?? '';

  if (typeLower.includes('binar') || productLower.includes('binar')) {
    return 'Binary';
  }

  switch (strikeCount) {
    case 1:
      return 'Vanilla';
    case 2:
      return 'Spread';
    case 3:
      return 'Butterfly';
    case 4:
      return 'Condor';
    default:
      if (meta?.product) return toTitleLabel(meta.product);
      if (meta?.type) return toTitleLabel(meta.type);
      if (strikeCount > 4) return `${strikeCount}-Leg`;
      return 'Vanilla';
  }
}

/**
 * Return ALL break-even price crossings (1 for Vanilla/Spread, 2 for Butterfly/Condor).
 */
export function getBreakEvens(
  strikes: (bigint | number | string)[],
  isCall: boolean,
  pricePerContract: number,
  spotPrice: number
): number[] {
  if (pricePerContract <= 0 || strikes.length === 0) return [spotPrice];

  const K = parseStrikeValues(strikes);
  const margin = (S: number) => payoutAtPrice(strikes, isCall, 1, S) - pricePerContract;

  const points = [
    ...new Set([
      Math.max(0, Math.min(...K) * 0.25),
      ...K,
      spotPrice,
      Math.max(...K) * 1.75,
    ]),
  ].sort((a, b) => a - b);

  const crossings: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const fa = margin(a);
    const fb = margin(b);
    if (Math.abs(fa) < 1e-9) {
      crossings.push(a);
    } else if (fa * fb < 0) {
      crossings.push(a + ((b - a) * fa) / (fa - fb));
    }
  }

  // Deduplicate close crossings
  const deduped: number[] = [];
  for (const c of crossings.sort((a, b) => a - b)) {
    if (deduped.length === 0 || Math.abs(c - deduped[deduped.length - 1]) > 1e-6) {
      deduped.push(c);
    }
  }

  return deduped.length > 0 ? deduped : [spotPrice];
}

/**
 * Nearest break-even price to spot
 */
export function getBreakEven(
  strikes: (bigint | number | string)[],
  isCall: boolean,
  pricePerContract: number,
  spotPrice: number
): number {
  const crossings = getBreakEvens(strikes, isCall, pricePerContract, spotPrice);
  return crossings.reduce((best, c) =>
    Math.abs(c - spotPrice) < Math.abs(best - spotPrice) ? c : best
  );
}

/**
 * Optimal profit price target for scenario previews
 */
export function getOptimalProfitPrice(
  strikes: (bigint | number | string)[],
  isCall: boolean,
  spotPrice: number
): { price: number; label: string } {
  const K = parseStrikeValues(strikes).sort((a, b) => a - b);

  if (K.length === 1) {
    const strike = K[0];
    const price = isCall ? strike * 1.05 : strike * 0.95;
    return { price, label: `at 5% ${isCall ? 'up' : 'down'}` };
  }
  if (K.length === 2) {
    const [L, U] = K;
    return isCall
      ? { price: U, label: `at $${U.toLocaleString()}` }
      : { price: L, label: `at $${L.toLocaleString()}` };
  }
  if (K.length === 3) {
    const middle = K[1];
    return { price: middle, label: `at $${middle.toLocaleString()} (peak)` };
  }
  if (K.length === 4) {
    const sweetSpot = (K[1] + K[2]) / 2;
    return { price: sweetSpot, label: `at $${sweetSpot.toLocaleString()} (zone)` };
  }

  return { price: spotPrice, label: 'at spot' };
}
