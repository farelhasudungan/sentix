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
import { parseUnits } from 'viem';
import { OPTION_BOOK_ABI, ERC20_ABI } from '@/lib/contracts/abi';
import { triggerSync } from '@/lib/api/positions';
import { useWalletModal } from '@/context/WalletModalContext';
import { REFERRER_ADDRESS, BASE_CHAIN_ID } from '@/lib/constants';
import type { Option, TradeExecutionPhase } from '@/types';

export interface ExecuteTradeResult {
  status: 'success' | 'connecting_wallet' | 'invalid_amount' | 'error';
  hash?: `0x${string}`;
  error?: string;
}

function safeParseTokenUnits(amountStr: string, decimals: number): bigint {
  const cleaned = amountStr.trim().replace(/[^0-9.]/g, '');
  if (!cleaned || cleaned === '.') return BigInt(0);
  const [wholePart = '0', fracPart = ''] = cleaned.split('.');
  const clampedFrac = fracPart.slice(0, decimals);
  const normalized = clampedFrac ? `${wholePart || '0'}.${clampedFrac}` : wholePart || '0';
  try {
    return parseUnits(normalized, decimals);
  } catch {
    return BigInt(0);
  }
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

  const ensureChain = async (targetChainId: number): Promise<boolean> => {
    if (chainId !== targetChainId) {
      setPhase('switching_chain');
      try {
        await switchChainAsync({ chainId: targetChainId });
        return true;
      } catch {
        return false;
      }
    }
    return true;
  };

  const checkAllowance = async (
    tokenAddress: `0x${string}`,
    spender: `0x${string}`,
    targetChainId: number
  ): Promise<bigint> => {
    if (!address) return BigInt(0);
    try {
      const allowance = await readContract(config, {
        chainId: targetChainId,
        address: tokenAddress,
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

    const targetChainId = currentOption.raw.chainId || BASE_CHAIN_ID;
    const onTargetChain = await ensureChain(targetChainId);
    if (!onTargetChain) {
      setPhase('error');
      setErrorMessage('Please switch to Base network to continue.');
      return { status: 'error', error: 'Please switch to Base network' };
    }

    const collateralAddress = currentOption.collateralAddress as `0x${string}`;
    const decimals = currentOption.collateralDecimals;
    const amountUnits = safeParseTokenUnits(investmentAmount, decimals);
    if (amountUnits <= BigInt(0)) {
      return { status: 'invalid_amount', error: 'Amount must be greater than 0' };
    }

    const maxCollBig = BigInt(currentOption.raw.order.maxCollateralUsable || '0');
    const SCALE_8 = BigInt(100_000_000);
    let numContractsBigInt = BigInt(0);

    if (currentOption.side === 'BUY') {
      const priceBig = BigInt(currentOption.raw.order.price || '0');
      if (priceBig <= BigInt(0)) {
        return { status: 'invalid_amount', error: 'Invalid option quote price' };
      }
      numContractsBigInt = (amountUnits * SCALE_8) / priceBig;

      let maxCap = maxCollBig;
      if (currentOption.raw.order.strikes.length > 1 && currentOption.strikeWidth > 0) {
        const widthBig = BigInt(Math.round(currentOption.strikeWidth * 1e8));
        if (widthBig > BigInt(0)) {
          maxCap = (maxCollBig * SCALE_8) / widthBig;
        }
      } else if (currentOption.raw.order.strikes.length === 1) {
        const strikeBig = BigInt(currentOption.raw.order.strikes[0] || '0');
        if (strikeBig > BigInt(0)) {
          maxCap = (maxCollBig * SCALE_8) / strikeBig;
        }
      }
      if (maxCap > BigInt(0) && numContractsBigInt > maxCap) {
        numContractsBigInt = maxCap;
      }
    } else {
      // SELL / Write side: user locks collateral directly (covered call base token or cash-secured put quote token)
      const orderMaxContracts = currentOption.raw.order.numContracts
        ? BigInt(String(currentOption.raw.order.numContracts))
        : maxCollBig;

      if (currentOption.raw.order.isCall && !currentOption.collateralIsUsd) {
        numContractsBigInt = amountUnits;
      } else {
        const strikeBig = BigInt(currentOption.raw.order.strikes[0] || '0');
        numContractsBigInt = strikeBig > BigInt(0) ? (amountUnits * SCALE_8) / strikeBig : amountUnits;
      }

      if (orderMaxContracts > BigInt(0) && numContractsBigInt > orderMaxContracts) {
        numContractsBigInt = orderMaxContracts;
      }
    }

    if (numContractsBigInt <= BigInt(0)) {
      return {
        status: 'invalid_amount',
        error: 'Amount too small for minimum contract unit',
      };
    }

    const optionBookAddress = currentOption.raw.optionBookAddress as `0x${string}`;

    // Step 1: Check and request collateral token allowance if needed
    const currentAllowance = await checkAllowance(collateralAddress, optionBookAddress, targetChainId);
    if (currentAllowance < amountUnits) {
      setPhase('approving');
      const usdApprovalLimit = parseUnits('1000', decimals);
      const shouldApproveExact = opts?.exactApproval || !currentOption.collateralIsUsd;
      const approvalAmount = shouldApproveExact
        ? amountUnits
        : amountUnits > usdApprovalLimit
          ? amountUnits
          : usdApprovalLimit;

      try {
        const approvalHash = await writeContractAsync({
          chainId: targetChainId,
          address: collateralAddress,
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [optionBookAddress, approvalAmount],
        });

        await waitForTransactionReceipt(config, {
          hash: approvalHash,
          confirmations: 1,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : `${currentOption.collateralSymbol} approval rejected`;
        setPhase('error');
        setErrorMessage(msg.split('\n')[0]);
        return { status: 'error', error: msg };
      }
    }

    // Step 2: Fill option order on OptionBook
    const orderArgs = {
      maker: currentOption.raw.order.maker as `0x${string}`,
      orderExpiryTimestamp: BigInt(currentOption.raw.order.orderExpiryTimestamp),
      collateral: collateralAddress,
      isCall: currentOption.raw.order.isCall,
      priceFeed: currentOption.raw.order.priceFeed as `0x${string}`,
      implementation: currentOption.raw.order.implementation as `0x${string}`,
      isLong: currentOption.raw.order.isLong,
      maxCollateralUsable: maxCollBig,
      strikes: currentOption.raw.order.strikes.map((s) => BigInt(s)),
      expiry: BigInt(currentOption.raw.order.expiry),
      price: BigInt(currentOption.raw.order.price),
      extraOptionData: currentOption.raw.order.extraOptionData as `0x${string}`,
      numContracts: numContractsBigInt,
    };

    try {
      setPhase('signing');
      const tradeHash = await writeContractAsync({
        chainId: targetChainId,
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
