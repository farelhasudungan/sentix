'use client';

import { useAccount, useReadContract } from 'wagmi';
import { formatUnits } from 'viem';
import {
  BASE_CHAIN_ID,
  KNOWN_COLLATERALS,
  USDC_ADDRESS,
} from '@/lib/constants';
import { ERC20_ABI } from '@/lib/contracts/abi';

export function useTokenBalance(
  tokenAddress?: string,
  fallbackDecimals = 6,
  fallbackSymbol = 'USDC'
) {
  const { address, isConnected } = useAccount();
  const resolvedAddress = (tokenAddress || USDC_ADDRESS) as `0x${string}`;
  const lower = resolvedAddress.toLowerCase();
  const known = KNOWN_COLLATERALS[lower];

  const balanceQuery = useReadContract({
    chainId: BASE_CHAIN_ID,
    address: resolvedAddress,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(isConnected && address && resolvedAddress),
      refetchInterval: 15000,
    },
  });

  const decimalsQuery = useReadContract({
    chainId: BASE_CHAIN_ID,
    address: resolvedAddress,
    abi: ERC20_ABI,
    functionName: 'decimals',
    query: {
      enabled: Boolean(!known && resolvedAddress),
      staleTime: Infinity,
    },
  });

  const symbolQuery = useReadContract({
    chainId: BASE_CHAIN_ID,
    address: resolvedAddress,
    abi: ERC20_ABI,
    functionName: 'symbol',
    query: {
      enabled: Boolean(!known && resolvedAddress),
      staleTime: Infinity,
    },
  });

  const decimals = known?.decimals ?? (decimalsQuery.data as number | undefined) ?? fallbackDecimals;
  const symbol = known?.symbol ?? (symbolQuery.data as string | undefined) ?? fallbackSymbol;
  const isUsd = known?.isUsd ?? symbol.toUpperCase().includes('USD');

  const rawBalance = (balanceQuery.data as bigint | undefined) ?? BigInt(0);
  const balance = parseFloat(formatUnits(rawBalance, decimals));

  const formatted = balance.toLocaleString('en-US', {
    minimumFractionDigits: isUsd ? 2 : 0,
    maximumFractionDigits: isUsd ? 2 : 6,
  });

  return {
    balance,
    formatted,
    decimals,
    symbol,
    isUsd,
    isLoading: balanceQuery.isLoading,
    refetch: () => {
      balanceQuery.refetch();
    },
  };
}
