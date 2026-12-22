'use client';

import React from 'react';
import { X, Wallet, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useConnectors, useConnect } from 'wagmi';
import { useWalletModal } from '@/context/WalletModalContext';

export function WalletModal() {
  const { isWalletModalOpen, closeWalletModal } = useWalletModal();
  const connectors = useConnectors();
  const { connect, isPending } = useConnect();

  const handleConnectorSelect = (connector: ReturnType<typeof useConnectors>[number]) => {
    connect({ connector });
    closeWalletModal();
  };

  if (!isWalletModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/45 backdrop-blur-sm"
      onClick={closeWalletModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-modal-title"
        className="w-full sm:max-w-sm max-h-[88dvh] bg-[var(--surface)] border-t sm:border border-[var(--line-strong)] rounded-t-[16px] sm:rounded-[12px] overflow-hidden flex flex-col"
        style={{ boxShadow: 'var(--modal-shadow)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-[var(--line-strong)]" />
        </div>
        <div className="flex items-center justify-between px-5 py-3.5 sm:py-4 border-b border-[var(--line)] shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 bg-[var(--accent)] rounded-[1px]" />
            <h2
              id="wallet-modal-title"
              className="text-[15px] font-semibold text-[var(--ink)] tracking-tight"
            >
              Connect wallet
            </h2>
          </div>
          <button
            type="button"
            onClick={closeWalletModal}
            aria-label="Close wallet modal"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 overflow-y-auto">
          <p className="text-[13px] text-[var(--ink-2)] mb-4 leading-relaxed">
            Connect an EVM wallet on Base to trade options, inspect live positions, and track portfolio performance.
          </p>

          <div className="flex flex-col gap-2">
            {connectors.map((connector) => (
              <button
                key={connector.uid}
                type="button"
                disabled={isPending}
                onClick={() => handleConnectorSelect(connector)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] hover:border-[var(--line-strong)] text-left transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-[6px] bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center text-[var(--ink)]">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[13px] font-medium text-[var(--ink)]">
                      {connector.name}
                    </div>
                    <div className="sx-eyebrow text-[9px] mt-0.5">Base Network · EIP-1193</div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[var(--ink-3)] group-hover:text-[var(--accent)] transition-colors" />
              </button>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-[var(--line)] flex items-center gap-2 text-[11px] text-[var(--ink-3)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span>Non-custodial execution directly through Thetanuts OptionBook on Base.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
