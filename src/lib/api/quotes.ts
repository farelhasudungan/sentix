import { formatUnits } from 'viem';
import {
  ASSET_NAMES,
  PRICE_DECIMALS,
  THETANUTS_API_URL,
  USDC_DECIMALS,
} from '@/lib/constants';
import {
  getBreakEven,
  getStrikeWidth,
  getStructureType,
  parseStrikeValues,
} from '@/lib/api/payouts';
import type { Option, QuotesPayload, ThetanutsApiResponse } from '@/types';

function parseQuotesResponse(
  apiData: ThetanutsApiResponse,
  latencyMs = 0
): QuotesPayload {
  const marketData = apiData.data?.market_data || {};
  const orders = apiData.data?.orders || [];
  let totalLiquidityUsd = 0;

  const options = orders
    .map((item, index): Option | null => {
      const order = item.order;
      if (!order || !order.ticker) return null;

      const parts = order.ticker.split('-');
      if (parts.length < 4) return null;

      const asset = parts[0];
      const pricePerContract = parseFloat(formatUnits(BigInt(order.price), PRICE_DECIMALS));
      const strikes = parseStrikeValues(order.strikes);
      const strike = strikes[0] || 0;
      const structure = getStructureType(order.strikes.length);
      const strikeWidth = order.strikes.length > 1 ? getStrikeWidth(order.strikes) : 0;

      const maxCollateralUsable = parseFloat(
        formatUnits(BigInt(order.maxCollateralUsable), USDC_DECIMALS)
      );
      const maxContracts =
        order.strikes.length > 1 && strikeWidth > 0
          ? (maxCollateralUsable / strikeWidth) * 0.9999
          : strike > 0
            ? (maxCollateralUsable / strike) * 0.9999
            : 0;

      const totalAvailablePremium = Math.max(0, maxContracts * pricePerContract);
      totalLiquidityUsd += totalAvailablePremium;

      const MAX_LEVERAGE = 10000;
      const spotPrice = marketData[asset] || 0;
      const maxPayoutMultiple =
        order.strikes.length > 1 && pricePerContract > 0
          ? strikeWidth / pricePerContract
          : 0;
      const rawLeverage =
        order.strikes.length > 1
          ? maxPayoutMultiple
          : pricePerContract > 0
            ? Math.min(spotPrice / pricePerContract, MAX_LEVERAGE)
            : 0;

      const diffMs = Math.max(0, order.expiry * 1000 - Date.now());
      const diffDays = Math.max(1, Math.ceil(diffMs / 86400000));
      const expiryDisplay = diffDays === 1 ? '1 day' : `${diffDays} days`;

      const breakEven = getBreakEven(
        order.strikes,
        order.isCall,
        pricePerContract,
        spotPrice
      );

      return {
        id: index,
        asset,
        coinName: ASSET_NAMES[asset] || asset,
        currentPrice: spotPrice,
        type: order.isCall ? 'CALL' : 'PUT',
        structure,
        strike,
        strikes,
        strikeWidth,
        premium: totalAvailablePremium,
        pricePerContract,
        expiry: expiryDisplay,
        expiryTimestamp: order.expiry,
        leverage: parseFloat(rawLeverage.toFixed(2)),
        maxPayoutMultiple: parseFloat(maxPayoutMultiple.toFixed(2)),
        breakEven,
        apy: parseFloat(rawLeverage.toFixed(2)),
        greeks: item.greeks,
        raw: item,
      };
    })
    .filter((item): item is Option => item !== null && item.expiryTimestamp * 1000 > Date.now());

  return {
    options,
    marketData,
    timestamp: apiData.data?.timestamp || new Date().toISOString(),
    totalLiquidityUsd,
    latencyMs,
  };
}

export async function fetchQuotesPayload(): Promise<QuotesPayload> {
  const startedAt = performance.now();
  const response = await fetch('/api/quotes');
  if (!response.ok) {
    throw new Error(`Quotes API failed: ${response.statusText}`);
  }
  const apiData: ThetanutsApiResponse = await response.json();
  const latencyMs = Math.round(performance.now() - startedAt);
  return parseQuotesResponse(apiData, latencyMs);
}

export async function fetchThetanutsQuotes(): Promise<Option[]> {
  try {
    const payload = await fetchQuotesPayload();
    return payload.options;
  } catch (error) {
    console.error('Failed to fetch quotes:', error);
    return [];
  }
}

export async function fetchThetanutsQuotesServer(): Promise<QuotesPayload> {
  const startedAt = Date.now();
  const response = await fetch(THETANUTS_API_URL, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Upstream quotes API failed: ${response.statusText}`);
  }
  const apiData: ThetanutsApiResponse = await response.json();
  return parseQuotesResponse(apiData, Date.now() - startedAt);
}
