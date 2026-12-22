// Thetanuts API & Options Types

export interface ThetanutsGreeks {
  delta: number;
  iv: number;
  gamma: number;
  theta: number;
  vega: number;
}

export interface ThetanutsOrder {
  order: {
    ticker?: string;
    maker: string;
    orderExpiryTimestamp: number;
    collateral: string;
    isCall: boolean;
    priceFeed: string;
    implementation: string;
    isLong: boolean;
    maxCollateralUsable: string;
    strikes: number[];
    expiry: number;
    price: string;
    numContracts?: string | number;
    extraOptionData: string;
    type?: string;
    product?: string;
    name?: string;
  };
  signature: string;
  chainId: number;
  optionBookAddress: string;
  nonce: string;
  greeks?: ThetanutsGreeks;
}

export interface ThetanutsApiResponse {
  data: {
    timestamp: string;
    orders: ThetanutsOrder[];
    market_data: Record<string, number>;
  };
}

export type OptionStructure =
  | 'Vanilla'
  | 'Binary'
  | 'Spread'
  | 'Butterfly'
  | 'Condor'
  | (string & {});

export type OrderSide = 'BUY' | 'SELL';

export interface Option {
  id: number;
  asset: string;
  coinName: string;
  currentPrice: number;
  type: 'CALL' | 'PUT';
  side: OrderSide;
  structure: OptionStructure;
  displayTicker: string;
  productLabel?: string;
  strike: number;              // Primary / first strike in USD
  strikes: number[];           // All strikes in USD
  strikeWidth: number;         // Width for bounded structures (Spread/Binary/Butterfly/Condor)
  premium: number;             // Available liquidity in collateral token units (for BUY) or max collateral capacity (for SELL)
  pricePerContract: number;    // Price per single contract (USD for BUY / USD-collateral SELL; base token units for covered calls)
  collateralAddress: string;
  collateralSymbol: string;
  collateralDecimals: number;
  collateralIsUsd: boolean;
  deliveryTokenSymbol?: string;
  maxCollateral: number;
  maxContracts: number;
  yieldPct?: number;
  aprPct?: number;
  expiry: string;              // Formatted relative label e.g. "1d" or "3h"
  expiryTimestamp: number;     // Unix timestamp in seconds
  leverage: number;            // Spot / pricePerContract (vanilla) or max payout multiple
  maxPayoutMultiple: number;   // Max gross payout / investment (0 = uncapped vanilla)
  breakEven: number;           // Nearest break-even price in USD
  apy: number;                 // Backwards-compatible alias for leverage / apr
  greeks?: ThetanutsGreeks;
  raw: ThetanutsOrder;
}

export interface AssetMarketSummary {
  asset: string;
  count: number;
  buyCount: number;
  sellCount: number;
  structures: string[];
  totalLiquidityUsd: number;
}

export interface QuotesPayload {
  options: Option[];
  marketData: Record<string, number>;
  assets: string[];
  assetStats: Record<string, AssetMarketSummary>;
  structures: string[];
  totalRawOrders: number;
  timestamp: string;
  totalLiquidityUsd: number;
  latencyMs: number;
}

// User Position from the Thetanuts indexer API
export interface UserPosition {
  address: string;
  status: 'open' | 'settled';
  buyer: string;
  seller: string;
  referrer: string;
  createdBy: string;
  entryTimestamp: number;
  entryTxHash: string;
  entryPremium: string;
  entryFeePaid: string;
  closeTxHash: string;
  closeTimestamp: number;
  collateralToken: string;
  collateralSymbol: string;
  collateralDecimals: number;
  underlyingAsset: string;
  priceFeed: string;
  strikes: string[];
  expiryTimestamp: number;
  numContracts: string;
  collateralAmount: string;
  optionType: number;
  settlement: {
    settlementPrice: string;
    payoutBuyer: string;
    payoutSeller: string;
  } | null;
  explicitClose: {
    closeTxHash: string;
    closeTimestamp: number;
  } | null;
}

export type PositionStatus = 'ACTIVE' | 'EXPIRED' | 'WON' | 'LOST';
export type MoneynessState = 'ITM' | 'NEAR' | 'OTM' | 'SETTLED';

export interface EnrichedPosition {
  id: string;
  asset: string;
  type: 'CALL' | 'PUT';
  structure: OptionStructure;
  strike: number;
  strikes: number[];
  premium: number;
  numContracts: number;
  entryTimestamp: number;
  createdDate: string;
  expiry: string;
  expiryTimestamp: number;
  expiresIn: string;
  status: PositionStatus;
  // Realized (settled) values
  payout: number;
  pnl: number;
  pnlPercent: number;
  settlementPrice: number | null;
  // Live mark-to-market values (using current spot)
  spotPrice: number | null;
  breakEven: number;
  estimatedPayout: number;
  estimatedPnl: number;
  estimatedPnlPercent: number;
  moneyness: MoneynessState;
  entryTxHash: string;
  closeTxHash: string;
  raw: UserPosition;
}

// Candlestick Chart Types
export type CandleInterval = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d' | '1w';

export interface Candle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

// App Theme & Execution State
export type ThemeMode = 'light' | 'dark';

export type TradeExecutionPhase =
  | 'idle'
  | 'switching_chain'
  | 'approving'
  | 'signing'
  | 'confirming'
  | 'confirmed'
  | 'error';
