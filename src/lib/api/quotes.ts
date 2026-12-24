import { formatUnits } from 'viem';
import {
  ASSET_NAMES,
  KNOWN_PRICE_FEEDS,
  PRICE_DECIMALS,
  THETANUTS_API_URL,
  decodeExtraTokenSymbol,
  resolveCollateralMeta,
} from '@/lib/constants';
import { PRIORITY_ASSET_ORDER } from '@/lib/assets';
import {
  getBreakEven,
  getStrikeWidth,
  getStructureType,
  parseStrikeValues,
} from '@/lib/api/payouts';
import type {
  AssetMarketSummary,
  Option,
  OrderSide,
  QuotesPayload,
  ThetanutsApiResponse,
} from '@/types';

const STRUCTURE_ORDER = ['Vanilla', 'Binary', 'Spread', 'Butterfly', 'Condor'];

function extractLeadingAssetFromName(
  name: string | undefined,
  marketKeysUpper: Map<string, string>
): string | null {
  if (!name) return null;
  const candidate = name.split(/[\s-_]/)[0]?.toUpperCase();
  if (!candidate) return null;
  return marketKeysUpper.get(candidate) ?? null;
}

function resolveClosestMarketAsset(
  primaryStrike: number,
  marketData: Record<string, number>
): string | null {
  if (primaryStrike <= 0) return null;
  let bestAsset: string | null = null;
  let bestRatio = Infinity;
  let matchesWithinBand = 0;

  for (const [symbol, price] of Object.entries(marketData)) {
    if (!Number.isFinite(price) || price <= 0) continue;
    const relDiff = Math.abs(primaryStrike - price) / price;
    if (relDiff <= 0.55) {
      matchesWithinBand += 1;
      if (relDiff < bestRatio) {
        bestRatio = relDiff;
        bestAsset = symbol.toUpperCase();
      }
    }
  }

  return matchesWithinBand === 1 ? bestAsset : bestAsset;
}

function parseQuotesResponse(
  apiData: ThetanutsApiResponse,
  latencyMs = 0
): QuotesPayload {
  const rawMarketData = apiData.data?.market_data || {};
  const marketData: Record<string, number> = {};
  const marketKeysUpper = new Map<string, string>();
  for (const [k, v] of Object.entries(rawMarketData)) {
    const upper = k.toUpperCase();
    marketData[upper] = v;
    marketKeysUpper.set(upper, upper);
  }

  const orders = apiData.data?.orders || [];
  const nowMs = Date.now();
  const parsedServerTs = apiData.data?.timestamp ? Date.parse(apiData.data.timestamp) : NaN;
  // Use server timestamp when valid so minor client clock skew never wipes out active quotes
  const quoteRefNowMs = Number.isFinite(parsedServerTs) ? parsedServerTs : nowMs;
  const QUOTE_EXPIRY_GRACE_MS = 60_000;

  // Pass 1: Dynamically build priceFeed -> asset mapping from known feeds, tickers, and names
  const feedToAsset = new Map<string, string>(Object.entries(KNOWN_PRICE_FEEDS));
  for (const item of orders) {
    const order = item?.order;
    if (!order?.priceFeed) continue;
    const feedKey = order.priceFeed.toLowerCase();

    if (order.ticker) {
      const sym = order.ticker.split('-')[0]?.trim().toUpperCase();
      if (sym) feedToAsset.set(feedKey, sym);
    } else if (!feedToAsset.has(feedKey) && order.name) {
      const inferred = extractLeadingAssetFromName(order.name, marketKeysUpper);
      if (inferred) feedToAsset.set(feedKey, inferred);
    }
  }

  let totalLiquidityUsd = 0;
  const options: Option[] = [];

  // Pass 2: Parse ALL active orders (including tickerless spreads, binaries, butterflies, and write orders)
  for (let index = 0; index < orders.length; index++) {
    const item = orders[index];
    const order = item?.order;
    if (!order || !Array.isArray(order.strikes) || order.strikes.length === 0) continue;
    if (!order.expiry || order.expiry * 1000 <= nowMs) continue;
    if (
      order.orderExpiryTimestamp &&
      order.orderExpiryTimestamp * 1000 + QUOTE_EXPIRY_GRACE_MS <= quoteRefNowMs
    ) {
      continue;
    }

    const strikes = parseStrikeValues(order.strikes);
    const strike = strikes[0] || 0;
    if (strike <= 0) continue;

    const feedKey = order.priceFeed ? order.priceFeed.toLowerCase() : '';
    const tickerAsset = order.ticker ? order.ticker.split('-')[0]?.trim().toUpperCase() : null;
    const nameAsset = extractLeadingAssetFromName(order.name, marketKeysUpper);
    const asset =
      tickerAsset ||
      nameAsset ||
      (feedKey ? feedToAsset.get(feedKey) : undefined) ||
      resolveClosestMarketAsset(strike, marketData) ||
      (order.priceFeed ? `FEED_${order.priceFeed.slice(2, 6).toUpperCase()}` : 'UNKNOWN');

    const spotPrice = marketData[asset] || 0;
    const side: OrderSide = order.isLong ? 'SELL' : 'BUY';
    const collateral = resolveCollateralMeta(order.collateral);
    const deliveryTokenSymbol = decodeExtraTokenSymbol(order.extraOptionData);
    const structure = getStructureType(order.strikes.length, {
      type: order.type,
      product: order.product,
      ticker: order.ticker,
      name: order.name,
    });
    const strikeWidth = order.strikes.length > 1 ? getStrikeWidth(order.strikes) : 0;

    let rawPrice8 = 0;
    let maxCollateral = 0;
    try {
      rawPrice8 = parseFloat(formatUnits(BigInt(order.price || '0'), PRICE_DECIMALS));
      maxCollateral = parseFloat(
        formatUnits(BigInt(order.maxCollateralUsable || '0'), collateral.decimals)
      );
    } catch {
      continue;
    }

    if (!Number.isFinite(rawPrice8) || rawPrice8 <= 0) continue;

    const diffMs = Math.max(0, order.expiry * 1000 - nowMs);
    const diffHours = diffMs / 3600000;
    const diffDays = Math.max(1, Math.ceil(diffMs / 86400000));
    const expiryDisplay =
      diffHours < 24
        ? `${Math.max(1, Math.round(diffHours))}h`
        : diffDays === 1
          ? '1 day'
          : `${diffDays} days`;

    let pricePerContract = rawPrice8;
    let maxContracts = 0;
    let totalAvailablePremium = 0;
    let maxPayoutMultiple = 0;
    let leverage = 0;
    let yieldPct: number | undefined;
    let aprPct: number | undefined;
    let liquidityContributionUsd = 0;

    if (side === 'BUY') {
      const collateralUsdPrice = collateral.isUsd
        ? 1
        : marketData[collateral.underlyingSymbol || asset] || spotPrice;
      pricePerContract = collateral.isUsd ? rawPrice8 : rawPrice8 * collateralUsdPrice;

      maxContracts =
        order.strikes.length > 1 && strikeWidth > 0
          ? (maxCollateral / strikeWidth) * 0.9999
          : strike > 0
            ? (maxCollateral / strike) * 0.9999
            : 0;

      totalAvailablePremium = Math.max(0, maxContracts * rawPrice8);
      liquidityContributionUsd = collateral.isUsd
        ? totalAvailablePremium
        : totalAvailablePremium * collateralUsdPrice;

      const MAX_LEVERAGE = 10000;
      maxPayoutMultiple =
        order.strikes.length > 1 && rawPrice8 > 0 ? strikeWidth / rawPrice8 : 0;
      leverage =
        order.strikes.length > 1
          ? maxPayoutMultiple
          : rawPrice8 > 0 && spotPrice > 0
            ? Math.min(spotPrice / rawPrice8, MAX_LEVERAGE)
            : 0;
    } else {
      // SELL / Write (maker is long, taker writes covered call or cash-secured put to earn premium)
      let apiContracts = 0;
      if (order.numContracts !== undefined && order.numContracts !== null && order.numContracts !== '') {
        try {
          apiContracts = parseFloat(
            formatUnits(BigInt(String(order.numContracts)), collateral.decimals)
          );
        } catch {
          apiContracts = 0;
        }
      }

      if (order.isCall && !collateral.isUsd) {
        // Covered Call: collateral locked in base asset (cbBTC, aBasWETH)
        pricePerContract = rawPrice8; // base token premium earned per 1.0 contract
        maxContracts = apiContracts > 0 ? apiContracts : maxCollateral;
        totalAvailablePremium = Math.max(0, maxCollateral);
        yieldPct = rawPrice8 * 100;
        liquidityContributionUsd = maxCollateral * (marketData[collateral.underlyingSymbol || asset] || spotPrice);
      } else {
        // Cash-Secured Put: collateral locked in quote asset (aBasUSDC / USDC)
        pricePerContract = rawPrice8; // USD premium earned per 1.0 contract
        maxContracts =
          apiContracts > 0 ? apiContracts : rawPrice8 > 0 ? maxCollateral / rawPrice8 : 0;
        totalAvailablePremium = Math.max(0, strike > 0 ? maxContracts * strike : maxCollateral);
        yieldPct = strike > 0 ? (rawPrice8 / strike) * 100 : 0;
        liquidityContributionUsd = maxCollateral;
      }

      const daysToExpiry = Math.max(diffMs / 86400000, 1 / 24);
      aprPct = yieldPct * (365 / daysToExpiry);
      leverage = aprPct;
    }

    totalLiquidityUsd += Number.isFinite(liquidityContributionUsd) ? liquidityContributionUsd : 0;

    const breakEven = getBreakEven(
      order.strikes,
      order.isCall,
      side === 'BUY' ? pricePerContract : order.isCall && !collateral.isUsd ? rawPrice8 * spotPrice : rawPrice8,
      spotPrice
    );

    const displayTicker =
      order.ticker ||
      order.name ||
      `${asset}-${structure.toUpperCase()}-${strikes.map((k) => Math.round(k * 100) / 100).join('/')}`;

    const productLabel =
      order.product === 'hourly_binary'
        ? 'Hourly Binary'
        : order.type === 'binaries'
          ? 'Daily Binary'
          : order.name;

    options.push({
      id: index,
      asset,
      coinName: ASSET_NAMES[asset] || asset,
      currentPrice: spotPrice,
      type: order.isCall ? 'CALL' : 'PUT',
      side,
      structure,
      displayTicker,
      productLabel,
      strike,
      strikes,
      strikeWidth,
      premium: totalAvailablePremium,
      pricePerContract,
      collateralAddress: order.collateral,
      collateralSymbol: collateral.symbol,
      collateralDecimals: collateral.decimals,
      collateralIsUsd: collateral.isUsd,
      deliveryTokenSymbol,
      maxCollateral,
      maxContracts,
      yieldPct: yieldPct !== undefined ? parseFloat(yieldPct.toFixed(3)) : undefined,
      aprPct: aprPct !== undefined ? parseFloat(aprPct.toFixed(1)) : undefined,
      expiry: expiryDisplay,
      expiryTimestamp: order.expiry,
      leverage: parseFloat((Number.isFinite(leverage) ? leverage : 0).toFixed(2)),
      maxPayoutMultiple: parseFloat((Number.isFinite(maxPayoutMultiple) ? maxPayoutMultiple : 0).toFixed(2)),
      breakEven,
      apy: parseFloat((Number.isFinite(leverage) ? leverage : 0).toFixed(2)),
      greeks: item.greeks,
      raw: item,
    });
  }

  // Pass 3: Aggregate dynamic asset list, stats, and discovered structures
  const assetStatsMap = new Map<
    string,
    {
      asset: string;
      count: number;
      buyCount: number;
      sellCount: number;
      structures: Set<string>;
      totalLiquidityUsd: number;
    }
  >();
  const allStructuresSet = new Set<string>();

  for (const key of Object.keys(marketData)) {
    assetStatsMap.set(key, {
      asset: key,
      count: 0,
      buyCount: 0,
      sellCount: 0,
      structures: new Set(),
      totalLiquidityUsd: 0,
    });
  }

  for (const opt of options) {
    allStructuresSet.add(opt.structure);
    const entry = assetStatsMap.get(opt.asset) ?? {
      asset: opt.asset,
      count: 0,
      buyCount: 0,
      sellCount: 0,
      structures: new Set<string>(),
      totalLiquidityUsd: 0,
    };
    entry.count += 1;
    if (opt.side === 'BUY') entry.buyCount += 1;
    else entry.sellCount += 1;
    entry.structures.add(opt.structure);
    entry.totalLiquidityUsd += opt.collateralIsUsd
      ? opt.premium
      : opt.premium * (marketData[opt.asset] || 0);
    assetStatsMap.set(opt.asset, entry);
  }

  const priorityList = PRIORITY_ASSET_ORDER as readonly string[];
  const assets = Array.from(assetStatsMap.values())
    .sort((a, b) => {
      const aActive = a.count > 0 ? 1 : 0;
      const bActive = b.count > 0 ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      const aPrio = priorityList.indexOf(a.asset);
      const bPrio = priorityList.indexOf(b.asset);
      if (aPrio !== -1 && bPrio !== -1) return aPrio - bPrio;
      if (aPrio !== -1) return -1;
      if (bPrio !== -1) return 1;
      if (a.count !== b.count) return b.count - a.count;
      return a.asset.localeCompare(b.asset);
    })
    .map((e) => e.asset);

  const assetStats: Record<string, AssetMarketSummary> = {};
  for (const entry of assetStatsMap.values()) {
    assetStats[entry.asset] = {
      asset: entry.asset,
      count: entry.count,
      buyCount: entry.buyCount,
      sellCount: entry.sellCount,
      structures: Array.from(entry.structures),
      totalLiquidityUsd: entry.totalLiquidityUsd,
    };
  }

  const structures = Array.from(allStructuresSet).sort((a, b) => {
    const ai = STRUCTURE_ORDER.indexOf(a);
    const bi = STRUCTURE_ORDER.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b);
  });

  return {
    options,
    marketData,
    assets,
    assetStats,
    structures,
    totalRawOrders: orders.length,
    timestamp: apiData.data?.timestamp || new Date().toISOString(),
    totalLiquidityUsd,
    latencyMs,
  };
}

export async function fetchQuotesPayload(): Promise<QuotesPayload> {
  const startedAt = performance.now();
  const response = await fetch('/api/quotes', {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Quotes API failed: ${response.statusText}`);
  }
  const apiData: ThetanutsApiResponse = await response.json();
  const latencyMs = Math.round(performance.now() - startedAt);
  const payload = parseQuotesResponse(apiData, latencyMs);

  // Guard against a transient stale upstream snapshot where all quotes are expired
  if (payload.totalRawOrders > 0 && payload.options.length === 0) {
    throw new Error('Received stale orderbook snapshot; retrying');
  }

  return payload;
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
