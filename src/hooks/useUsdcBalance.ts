'use client';

import { useAccount, useBalance, useReadContract } from 'wagmi';
import { formatUnits } from 'viem';
import { USDC_ADDRESS, BASE_CHAIN_ID, USDC_DECIMALS } from '@/lib/constants';
import { ERC20_ABI } from '@/lib/contracts/abi';

export function useUsdcBalance() {
  const { address, isConnected } = useAccount();

  const usdcQuery = useReadContract({
    chainId: BASE_CHAIN_ID,
    address: USDC_ADDRESS as `0x${string}`,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(isConnected && address),
      refetchInterval: 15000,
    },
  });

  const ethQuery = useBalance({
    chainId: BASE_CHAIN_ID,
    address,
    query: {
      enabled: Boolean(isConnected && address),
      refetchInterval: 30000,
    },
  });

  const rawUsdc = (usdcQuery.data as bigint | undefined) ?? BigInt(0);
  const usdcBalance = parseFloat(formatUnits(rawUsdc, USDC_DECIMALS));

  const rawEth = ethQuery.data?.value ?? BigInt(0);
  const ethBalance = parseFloat(formatUnits(rawEth, 18));

  const usdcFormatted = usdcBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const ethFormatted = ethBalance.toLocaleString('en-US', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });

  return {
    usdcBalance,
    usdcFormatted,
    ethBalance,
    ethFormatted,
    isLoading: usdcQuery.isLoading || ethQuery.isLoading,
    refetch: () => {
      usdcQuery.refetch();
      ethQuery.refetch();
    },
  };
}
