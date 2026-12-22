import btcIcon from '@/assets/icon/bitcoin.png';
import ethIcon from '@/assets/icon/ethereum.png';
import solIcon from '@/assets/icon/solana.png';
import bnbIcon from '@/assets/icon/binance.png';
import xrpIcon from '@/assets/icon/xrp.png';

export const SUPPORTED_ASSETS = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP'] as const;

export const COIN_ICONS: Record<string, typeof btcIcon> = {
  BTC: btcIcon,
  ETH: ethIcon,
  SOL: solIcon,
  BNB: bnbIcon,
  XRP: xrpIcon,
};
