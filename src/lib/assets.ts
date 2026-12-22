import btcIcon from '@/assets/icon/bitcoin.png';
import ethIcon from '@/assets/icon/ethereum.png';
import solIcon from '@/assets/icon/solana.png';
import bnbIcon from '@/assets/icon/binance.png';
import xrpIcon from '@/assets/icon/xrp.png';

export const DEFAULT_ASSETS = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'AVAX'] as const;
export const SUPPORTED_ASSETS = DEFAULT_ASSETS;
export const PRIORITY_ASSET_ORDER = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'AVAX'] as const;

export const COIN_ICONS: Record<string, typeof btcIcon> = {
  BTC: btcIcon,
  ETH: ethIcon,
  SOL: solIcon,
  BNB: bnbIcon,
  XRP: xrpIcon,
};

export const ASSET_BRAND_COLORS: Record<string, string> = {
  BTC: '#F7931A',
  ETH: '#627EEA',
  SOL: '#14F195',
  BNB: '#F3BA2F',
  XRP: '#23292F',
  AVAX: '#E84142',
  DOGE: '#C2A633',
  LINK: '#2A5ADA',
  ARB: '#28A0F0',
  OP: '#FF0420',
  SUI: '#4DA2FF',
  AAVE: '#B6509E',
  UNI: '#FF007A',
  NEAR: '#00C08B',
  ADA: '#0033AD',
  TON: '#0098EA',
  POL: '#8247E5',
  MATIC: '#8247E5',
  LTC: '#345D9D',
  BCH: '#0AC18E',
  PEPE: '#4C9A2A',
  WIF: '#B98D62',
  HYPE: '#50E3C2',
  APT: '#2DD8A3',
  INJ: '#00F2FE',
  SEI: '#9B1C1C',
};

const FALLBACK_PALETTE = [
  '#306AFF',
  '#E84142',
  '#00A36C',
  '#7C3AED',
  '#D97706',
  '#0891B2',
  '#DB2777',
  '#4F46E5',
];

export function getAssetColor(symbol: string): string {
  const upper = symbol.toUpperCase();
  if (ASSET_BRAND_COLORS[upper]) return ASSET_BRAND_COLORS[upper];
  let hash = 0;
  for (let i = 0; i < upper.length; i++) {
    hash = (hash * 31 + upper.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];
}
