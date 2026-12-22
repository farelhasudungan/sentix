import { formatUnits } from 'viem';
import { REFERRER_ADDRESS, INDEXER_BASE_URL, STRIKE_DECIMALS } from '@/lib/constants';
import {
  getBreakEven,
  getStructureType,
  payoutAtPrice,
  parseStrikeValues,
} from '@/lib/api/payouts';
import type { EnrichedPosition, MoneynessState, PositionStatus, UserPosition } from '@/types';

export async function triggerSync(): Promise<boolean> {
  try {
    const response = await fetch(`${INDEXER_BASE_URL}/update`, { method: 'POST' });
    const data = await response.json();
    return data.status !== 'skipped';
  } catch (error) {
    console.error('Failed to trigger indexer sync:', error);
    return false;
  }
}

export async function fetchUserPositions(userAddress: string): Promise<UserPosition[]> {
  if (!userAddress) return [];
  try {
    const response = await fetch(`${INDEXER_BASE_URL}/user/${userAddress}/positions`);
    if (!response.ok) throw new Error(`Failed to fetch positions: ${response.statusText}`);
    const data: UserPosition[] = await response.json();
    return data.filter(
      (p) => p.referrer?.toLowerCase() === REFERRER_ADDRESS.toLowerCase()
    );
  } catch (error) {
    console.error('Failed to fetch user positions:', error);
    return [];
  }
}

export async function fetchUserHistory(userAddress: string): Promise<UserPosition[]> {
  if (!userAddress) return [];
  try {
    const response = await fetch(`${INDEXER_BASE_URL}/user/${userAddress}/history`);
    if (!response.ok) throw new Error(`Failed to fetch history: ${response.statusText}`);
    const data: UserPosition[] = await response.json();
    return data.filter(
      (p) => p.referrer?.toLowerCase() === REFERRER_ADDRESS.toLowerCase()
    );
  } catch (error) {
    console.error('Failed to fetch user history:', error);
    return [];
  }
}

export function getOptionTypeLabel(optionType: number): 'CALL' | 'PUT' {
  return optionType % 2 === 0 ? 'CALL' : 'PUT';
}

export function formatPosition(
  position: UserPosition,
  marketData: Record<string, number> = {}
): EnrichedPosition {
  const decimals = position.collateralDecimals || 6;
  const premium = parseFloat(formatUnits(BigInt(position.entryPremium), decimals));
  const strikes = parseStrikeValues(position.strikes);
  const numContracts = parseFloat(formatUnits(BigInt(position.numContracts), decimals));
  const type = getOptionTypeLabel(position.optionType);
  const isCall = type === 'CALL';
  const structure = getStructureType(position.strikes.length);

  const expiryDate = new Date(position.expiryTimestamp * 1000);
  const createdDate = new Date(position.entryTimestamp * 1000);
  const now = new Date();
  const isExpired = expiryDate < now;
  const diffDays = Math.ceil(Math.abs(expiryDate.getTime() - now.getTime()) / 86400000);

  let payout = 0;
  let settlementPrice: number | null = null;
  if (position.settlement) {
    if (position.settlement.payoutBuyer) {
      payout = parseFloat(formatUnits(BigInt(position.settlement.payoutBuyer), decimals));
    }
    if (position.settlement.settlementPrice) {
      settlementPrice = parseFloat(
        formatUnits(BigInt(position.settlement.settlementPrice), STRIKE_DECIMALS)
      );
    }
  }

  const status: PositionStatus =
    position.status === 'open'
      ? isExpired
        ? 'EXPIRED'
        : 'ACTIVE'
      : payout >= premium
        ? 'WON'
        : 'LOST';

  const expiresIn =
    status === 'ACTIVE' ? `${diffDays}d` : status === 'EXPIRED' ? 'Awaiting settlement' : 'Settled';

  const spotPrice =
    typeof marketData[position.underlyingAsset] === 'number' &&
    marketData[position.underlyingAsset] > 0
      ? marketData[position.underlyingAsset]
      : null;

  const pricePerContract = numContracts > 0 ? premium / numContracts : 0;
  const breakEven = getBreakEven(
    position.strikes,
    isCall,
    pricePerContract,
    spotPrice ?? strikes[0] ?? 0
  );

  // Live mark-to-market estimate for open positions using current spot
  let estimatedPayout = payout;
  let estimatedPnl = payout - premium;
  let moneyness: MoneynessState = 'SETTLED';

  if (status === 'ACTIVE' || status === 'EXPIRED') {
    if (spotPrice !== null) {
      estimatedPayout = payoutAtPrice(position.strikes, isCall, numContracts, spotPrice);
      estimatedPnl = estimatedPayout - premium;

      if (estimatedPnl > 0) {
        moneyness = 'ITM';
      } else if (
        estimatedPayout > 0 ||
        (breakEven > 0 && Math.abs(spotPrice - breakEven) / breakEven <= 0.02)
      ) {
        moneyness = 'NEAR';
      } else {
        moneyness = 'OTM';
      }
    } else {
      estimatedPayout = 0;
      estimatedPnl = 0;
      moneyness = 'OTM';
    }
  }

  const pnl = payout - premium;
  const pnlPercent = premium > 0 ? (pnl / premium) * 100 : 0;
  const estimatedPnlPercent = premium > 0 ? (estimatedPnl / premium) * 100 : 0;

  return {
    id: position.address,
    asset: position.underlyingAsset,
    type,
    structure,
    strike: strikes[0] || 0,
    strikes,
    premium,
    numContracts,
    entryTimestamp: position.entryTimestamp,
    createdDate: createdDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
    expiry: expiryDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
    expiryTimestamp: position.expiryTimestamp,
    expiresIn,
    status,
    payout,
    pnl,
    pnlPercent,
    settlementPrice,
    spotPrice,
    breakEven,
    estimatedPayout,
    estimatedPnl,
    estimatedPnlPercent,
    moneyness,
    entryTxHash: position.entryTxHash,
    closeTxHash: position.closeTxHash,
    raw: position,
  };
}
