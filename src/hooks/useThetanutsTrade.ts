'use client';

import { useState, useCallback } from 'react';
import {
  useAccount,
  useWriteContract,
  useSwitchChain,
  useConfig,
} from 'wagmi';
import { waitForTransactionReceipt, readContract } from 'wagmi/actions';
import { useQueryClient } from '@tanstack/react-query';
import { OPTION_BOOK_ABI, ERC20_ABI } from '@/lib/contracts/abi';
import { triggerSync } from '@/lib/api/positions';
import { useWalletModal } from '@/context/WalletModalContext';
import { REFERRER_ADDRESS, USDC_ADDRESS, BASE_CHAIN_ID } from '@/lib/constants';
import type { Option, TradeExecutionPhase } from '@/types';

const APPROVAL_LIMIT = BigInt(1000_000000); // 1000 USDC (6 decimals)

export interface ExecuteTradeResult {
  status: 'success' | 'connecting_wallet' | 'invalid_amount' | 'error';
  hash?: `0x${string}`;
  error?: string;
}

export function useThetanutsTrade() {
  const config = useConfig();
  const queryClient = useQueryClient();
  const { isConnected, address, chainId } = useAccount();
  const { openWalletModal } = useWalletModal();
  const { writeContractAsync } = useWriteContract();
  const { switchChainAsync } = useSwitchChain();

  const [phase, setPhase] = useState<TradeExecutionPhase>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);

  const resetPhase = useCallback(() => {
    setPhase('idle');
    setErrorMessage(null);
  }, []);

  const ensureBaseChain = async (): Promise<boolean> => {
    if (chainId !== BASE_CHAIN_ID) {
      setPhase('switching_chain');
      try {
        await switchChainAsync({ chainId: BASE_CHAIN_ID });
        return true;
      } catch {
        return false;
      }
    }
    return true;
  };

  const checkAllowance = async (spender: `0x${string}`): Promise<bigint> => {
    if (!address) return BigInt(0);
    try {
      const allowance = await readContract(config, {
        chainId: BASE_CHAIN_ID,
        address: USDC_ADDRESS as `0x${string}`,
        abi: ERC20_ABI,
        functionName: 'allowance',
        args: [address, spender],
      });
      return (allowance as bigint) ?? BigInt(0);
    } catch {
      return BigInt(0);
    }
  };

  const executeTrade = async (
    currentOption: Option,
    investmentAmount: string,
    opts?: { exactApproval?: boolean }
  ): Promise<ExecuteTradeResult> => {
    setErrorMessage(null);
    const amount = parseFloat(investmentAmount) || 0;

    if (amount <= 0) {
      return { status: 'invalid_amount', error: 'Amount must be greater than 0' };
    }

    if (!isConnected || !address) {
      openWalletModal();
      return { status: 'connecting_wallet' };
    }

    const onBase = await ensureBaseChain();
    if (!onBase) {
      setPhase('error');
      setErrorMessage('Please switch to Base network to continue.');
      return { status: 'error', error: 'Please switch to Base network' };
    }

    const amountInUsdcUnits = BigInt(Math.floor(amount * 1_000_000));
    const pricePerContract = BigInt(currentOption.raw.order.price);
    let numContractsBigInt = (amountInUsdcUnits * BigInt(1e8)) / pricePerContract;

    const maxCollateralUsable = BigInt(currentOption.raw.order.maxCollateralUsable);
    if (numContractsBigInt > maxCollateralUsable) {
      numContractsBigInt = maxCollateralUsable;
    }

    const optionBookAddress = currentOption.raw.optionBookAddress as `0x${string}`;

    // Step 1: Check and request USDC allowance if needed
    const currentAllowance = await checkAllowance(optionBookAddress);
    if (currentAllowance < amountInUsdcUnits) {
      setPhase('approving');
      const approvalAmount = opts?.exactApproval
        ? amountInUsdcUnits
        : amountInUsdcUnits > APPROVAL_LIMIT
          ? amountInUsdcUnits
          : APPROVAL_LIMIT;

      try {
        const approvalHash = await writeContractAsync({
          chainId: BASE_CHAIN_ID,
          address: USDC_ADDRESS as `0x${string}`,
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [optionBookAddress, approvalAmount],
        });

        await waitForTransactionReceipt(config, {
          hash: approvalHash,
          confirmations: 1,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'USDC approval rejected';
        setPhase('error');
        setErrorMessage(msg.split('\n')[0]);
        return { status: 'error', error: msg };
      }
    }

    // Step 2: Fill option order on OptionBook
    const orderArgs = {
      maker: currentOption.raw.order.maker as `0x${string}`,
      orderExpiryTimestamp: BigInt(currentOption.raw.order.orderExpiryTimestamp),
      collateral: currentOption.raw.order.collateral as `0x${string}`,
      isCall: currentOption.raw.order.isCall,
      priceFeed: currentOption.raw.order.priceFeed as `0x${string}`,
      implementation: currentOption.raw.order.implementation as `0x${string}`,
      isLong: currentOption.raw.order.isLong,
      maxCollateralUsable: BigInt(currentOption.raw.order.maxCollateralUsable),
      strikes: currentOption.raw.order.strikes.map((s) => BigInt(s)),
      expiry: BigInt(currentOption.raw.order.expiry),
      price: BigInt(currentOption.raw.order.price),
      extraOptionData: currentOption.raw.order.extraOptionData as `0x${string}`,
      numContracts: numContractsBigInt,
    };

    try {
      setPhase('signing');
      const tradeHash = await writeContractAsync({
        chainId: BASE_CHAIN_ID,
        address: optionBookAddress,
        abi: OPTION_BOOK_ABI,
        functionName: 'fillOrder',
        args: [
          orderArgs,
          currentOption.raw.signature as `0x${string}`,
          REFERRER_ADDRESS as `0x${string}`,
        ],
      });

      setPhase('confirming');
      setLastTxHash(tradeHash);

      await waitForTransactionReceipt(config, {
        hash: tradeHash,
        confirmations: 1,
      });

      setPhase('confirmed');

      // Trigger indexer sync and refresh cached queries
      triggerSync().catch(console.error);
      queryClient.invalidateQueries({ queryKey: ['user-positions'] });
      queryClient.invalidateQueries({ queryKey: ['user-history'] });
      queryClient.invalidateQueries({ queryKey: ['thetanuts-quotes-v2'] });

      return { status: 'success', hash: tradeHash };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Transaction rejected';
      setPhase('error');
      setErrorMessage(msg.split('\n')[0]);
      return { status: 'error', error: msg };
    }
  };

  const isBusy =
    phase === 'switching_chain' ||
    phase === 'approving' ||
    phase === 'signing' ||
    phase === 'confirming';

  return {
    executeTrade,
    phase,
    isBusy,
    errorMessage,
    lastTxHash,
    resetPhase,
    isConnected,
  };
}
