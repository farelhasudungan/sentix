export const THETANUTS_API_URL = 'https://round-snowflake-9c31.devops-118.workers.dev/';
export const REFERRER_ADDRESS = '0x94D784e81A5c8cA6E19629C73217b61a256Ea1c7';
export const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'; // USDC on Base
export const BASE_CHAIN_ID = 8453;
export const INDEXER_BASE_URL = 'https://optionbook-indexer.thetanuts.finance/api/v1';

// Known Base Chainlink price feed addresses -> underlying asset symbol (lowercased keys)
export const KNOWN_PRICE_FEEDS: Record<string, string> = {
  '0x64c911996d3c6ac71f9b455b1e8e7266bcbd848f': 'BTC',
  '0x71041dddad3595f9ced3dccfbe3d1f4b0a16bb70': 'ETH',
  '0x975043adbb80fc32276cbf9bbcfd4a601a12462d': 'SOL',
  '0x4b7836916781caafbb7bd1e5fdd20ed544b453b1': 'BNB',
  '0x9f0c1dd78c4cbdf5b9cf923a549a201edc676d34': 'XRP',
  '0xe70f2d34fd04046aaec26a198a35dd8f2df5cd92': 'AVAX',
};

export interface CollateralMeta {
  symbol: string;
  decimals: number;
  isUsd: boolean;
  label?: string;
  underlyingSymbol?: string;
}

// Known Base collateral ERC-20 token metadata (lowercased keys)
export const KNOWN_COLLATERALS: Record<string, CollateralMeta> = {
  '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': {
    symbol: 'USDC',
    decimals: 6,
    isUsd: true,
  },
  '0x4e65fe4dba92790696d040ac24aa414708f5c0ab': {
    symbol: 'aBasUSDC',
    decimals: 6,
    isUsd: true,
    label: 'Aave USDC',
  },
  '0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf': {
    symbol: 'cbBTC',
    decimals: 8,
    isUsd: false,
    underlyingSymbol: 'BTC',
  },
  '0xd4a0e0b9149bcee3c920d2e00b5de09138fd8bb7': {
    symbol: 'aBasWETH',
    decimals: 18,
    isUsd: false,
    underlyingSymbol: 'ETH',
  },
  '0x4200000000000000000000000000000000000006': {
    symbol: 'WETH',
    decimals: 18,
    isUsd: false,
    underlyingSymbol: 'ETH',
  },
};

export function resolveCollateralMeta(address: string): CollateralMeta {
  if (!address) {
    return { symbol: 'USDC', decimals: 6, isUsd: true };
  }
  const lower = address.toLowerCase();
  const known = KNOWN_COLLATERALS[lower];
  if (known) return known;
  const shortAddr = `${address.slice(0, 6)}…${address.slice(-4)}`;
  return {
    symbol: shortAddr,
    decimals: 6,
    isUsd: false,
  };
}

export function decodeExtraTokenSymbol(extraOptionData?: string): string | undefined {
  if (!extraOptionData || extraOptionData.length !== 66 || !extraOptionData.startsWith('0x')) {
    return undefined;
  }
  const extracted = `0x${extraOptionData.slice(26)}`.toLowerCase();
  if (extracted === '0x0000000000000000000000000000000000000000') {
    return undefined;
  }
  return KNOWN_COLLATERALS[extracted]?.symbol;
}

// Asset display name helpers
export const ASSET_NAMES: Record<string, string> = {
  BTC: 'Bitcoin',
  ETH: 'Ethereum',
  SOL: 'Solana',
  BNB: 'Binance Coin',
  XRP: 'XRP',
  AVAX: 'Avalanche',
  DOGE: 'Dogecoin',
  LINK: 'Chainlink',
  ARB: 'Arbitrum',
  OP: 'Optimism',
  SUI: 'Sui',
  AAVE: 'Aave',
  UNI: 'Uniswap',
  NEAR: 'NEAR',
  ADA: 'Cardano',
  TON: 'Toncoin',
  POL: 'Polygon',
  MATIC: 'Polygon',
  LTC: 'Litecoin',
  BCH: 'Bitcoin Cash',
  PEPE: 'Pepe',
  WIF: 'dogwifhat',
  HYPE: 'Hyperliquid',
  APT: 'Aptos',
  INJ: 'Injective',
  SEI: 'Sei',
};

// Decimal configurations (fallback)
export const DECIMALS: Record<string, number> = {
  ETH: 6,
  BTC: 6,
  SOL: 6,
  BNB: 6,
  XRP: 6,
  AVAX: 6,
};

export const STRIKE_DECIMALS = 8; // Chainlink price feed standard
export const PRICE_DECIMALS = 8;  // Price decimals (8 decimal places)
export const USDC_DECIMALS = 6;   // USDC has 6 decimals
export const CONTRACT_DECIMALS = 8; // Contract quantities have 8 decimal places
