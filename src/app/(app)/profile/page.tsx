'use client';

import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Copy,
  Check,
  X,
  Loader2,
  ExternalLink,
  LogOut,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Bell,
} from 'lucide-react';
import { useAccount, useDisconnect } from 'wagmi';
import { useWalletModal } from '@/context/WalletModalContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useNotifications } from '@/context/NotificationContext';
import { useUsdcBalance } from '@/hooks/useUsdcBalance';
import { useEnrichedPositions } from '@/hooks/useEnrichedPositions';
import {
  useUserAlias,
  saveAlias,
  checkAliasAvailability,
} from '@/hooks/useUserAlias';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { NeuSwitch } from '@/components/ui/NeuToggle';
import { fmtPercent, fmtSignedUsd } from '@/lib/format';

const DEFAULT_SIZE_OPTIONS = ['10', '25', '50', '100'];

export default function ProfilePage() {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openWalletModal } = useWalletModal();
  const { usdcFormatted, ethFormatted } = useUsdcBalance();
  const {
    allPositions,
    settledCount,
    winRate,
    netSettledPnl,
    bestTradeRoi,
    firstTradeTimestamp,
    preferredAsset,
  } = useEnrichedPositions();

  const {
    defaultAmount,
    setDefaultAmount,
    exactApproval,
    setExactApproval,
    showGreeks,
    setShowGreeks,
  } = usePreferences();

  const { notifications, markAllAsRead, clearAll } = useNotifications();
  const { alias, refetch: refetchAlias } = useUserAlias(address);

  const [copied, setCopied] = useState(false);
  const [draftAlias, setDraftAlias] = useState<string | null>(null);
  const [remoteCheck, setRemoteCheck] = useState<{
    checkedAlias: string;
    available: boolean;
    message: string;
  } | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const inputAlias = draftAlias ?? alias ?? '';

  const localValidation = (() => {
    if (!inputAlias) return { status: 'empty' as const, available: null, message: '' };
    if (inputAlias.length < 3) {
      return { status: 'invalid' as const, available: null, message: 'Minimum 3 characters' };
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(inputAlias)) {
      return {
        status: 'invalid' as const,
        available: false,
        message: 'Letters, numbers, and underscores only',
      };
    }
    if (alias && inputAlias.toLowerCase() === alias.toLowerCase()) {
      return { status: 'same' as const, available: true, message: 'Current alias' };
    }
    return { status: 'needs_check' as const, available: null, message: '' };
  })();

  const needsRemoteCheck = localValidation.status === 'needs_check';

  useEffect(() => {
    if (!needsRemoteCheck) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsChecking(true);
      const res = await checkAliasAvailability(inputAlias, address);
      if (!cancelled) {
        setRemoteCheck({
          checkedAlias: inputAlias,
          available: res.available,
          message: res.available ? 'Available' : res.reason || 'Unavailable',
        });
        setIsChecking(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needsRemoteCheck, inputAlias, address]);

  const isAvailable =
    localValidation.status === 'needs_check'
      ? remoteCheck?.checkedAlias === inputAlias
        ? remoteCheck.available
        : null
      : localValidation.available;

  const availabilityMessage =
    localValidation.status === 'needs_check'
      ? remoteCheck?.checkedAlias === inputAlias
        ? remoteCheck.message
        : ''
      : localValidation.message;

  const handleCopyAddress = () => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveAlias = async () => {
    if (!address || !inputAlias || !isAvailable) return;
    setIsSaving(true);
    setSaveMessage(null);
    const res = await saveAlias(address, inputAlias);
    if (res.success) {
      setSaveMessage({ type: 'success', text: 'Display alias updated.' });
      refetchAlias();
      setTimeout(() => setSaveMessage(null), 3000);
    } else {
      setSaveMessage({ type: 'error', text: res.error || 'Failed to save alias.' });
    }
    setIsSaving(false);
  };

  if (!isConnected || !address) {
    return (
      <main className="max-w-5xl w-full mx-auto px-3.5 sm:px-4 lg:px-6 py-8 sm:py-12">
        <div className="sx-card p-6 sm:p-10 text-center sx-cross-grid">
          <span className="sx-eyebrow inline-flex items-center gap-1.5 mb-2">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Trader Profile &amp; Preferences
          </span>
          <h1 className="sx-display text-[26px] sm:text-[32px] font-semibold text-[var(--ink)] mb-2">
            Connect your wallet
          </h1>
          <p className="text-[13.5px] sm:text-[14px] text-[var(--ink-2)] max-w-md mx-auto mb-6">
            Manage your wallet balances, trader alias, default execution preferences, and appearance theme.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openWalletModal}
              className="sx-btn-primary h-10 px-5 cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              <span>Connect wallet</span>
            </button>
            <ThemeToggle variant="segmented" />
          </div>
        </div>
      </main>
    );
  }

  const memberSince = firstTradeTimestamp
    ? new Date(firstTradeTimestamp * 1000).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : 'New account';

  return (
    <main className="max-w-5xl w-full mx-auto px-3.5 sm:px-4 lg:px-6 py-5 sm:py-7 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <span className="sx-eyebrow inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[var(--accent)]" />
            Identity &amp; Execution Preferences
          </span>
          <h1 className="sx-display text-[26px] sm:text-[34px] font-semibold text-[var(--ink)] mt-1">
            Profile
          </h1>
        </div>

        <button
          type="button"
          onClick={() => disconnect()}
          className="sx-btn-secondary h-8 px-3 text-[var(--negative-ink)] hover:border-[var(--negative-border)] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Disconnect</span>
        </button>
      </div>

      {/* Wallet & Verified Stats Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Wallet Overview */}
        <section className="sx-card p-4 sm:p-5 lg:col-span-2 flex flex-col justify-between gap-4 sm:gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3.5 sm:mb-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
                <h2 className="sx-eyebrow text-[10.5px]">Connected Wallet</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-[var(--positive-border)] bg-[var(--positive-soft)] sx-mono text-[10px] font-medium text-[var(--positive-ink)] shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive)]" />
                Base Mainnet
              </span>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/60">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-[7px] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] sx-mono font-semibold text-[12.5px] sm:text-[13px] flex items-center justify-center shrink-0">
                {address.slice(2, 4).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] sm:text-[14px] font-semibold text-[var(--ink)] truncate">
                  {alias || `${address.slice(0, 6)}...${address.slice(-4)}`}
                </div>
                <code className="sx-mono text-[11px] text-[var(--ink-3)] truncate sm:whitespace-normal sm:break-all block">
                  {address}
                </code>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  title="Copy address"
                  className="w-8 h-8 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] hover:text-[var(--ink)] flex items-center justify-center cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[var(--positive)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <a
                  href={`https://basescan.org/address/${address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="View on BaseScan"
                  className="w-8 h-8 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] hover:text-[var(--ink)] flex items-center justify-center"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Balances */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="rounded-[8px] border border-[var(--line)] bg-[var(--bg)] px-3 sm:px-4 py-2.5 sm:py-3">
              <div className="sx-eyebrow text-[9px] sm:text-[9.5px]">USDC (Collateral)</div>
              <div className="sx-mono text-[17px] sm:text-[20px] font-semibold text-[var(--ink)] mt-1 truncate">
                ${usdcFormatted}
              </div>
            </div>
            <div className="rounded-[8px] border border-[var(--line)] bg-[var(--bg)] px-3 sm:px-4 py-2.5 sm:py-3">
              <div className="sx-eyebrow text-[9px] sm:text-[9.5px]">ETH (Base Gas)</div>
              <div className="sx-mono text-[17px] sm:text-[20px] font-semibold text-[var(--ink)] mt-1 truncate">
                {ethFormatted} <span className="text-[11px] sm:text-[12px] text-[var(--ink-3)]">ETH</span>
              </div>
            </div>
          </div>
        </section>

        {/* Verified On-Chain Summary */}
        <section className="sx-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
            <h2 className="sx-eyebrow text-[10.5px]">On-Chain Summary</h2>
          </div>

          <div className="divide-y divide-[var(--line)] text-[12.5px]">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[var(--ink-3)]">Active Since</span>
              <span className="sx-mono font-medium text-[var(--ink)]">{memberSince}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[var(--ink-3)]">Total Orders</span>
              <span className="sx-mono font-medium text-[var(--ink)]">{allPositions.length}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[var(--ink-3)]">Win Rate</span>
              <span className="sx-mono font-medium text-[var(--ink)]">
                {settledCount > 0 ? `${winRate.toFixed(1)}%` : '—'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[var(--ink-3)]">Net Realized PnL</span>
              <span
                className={`sx-mono font-semibold ${
                  netSettledPnl >= 0
                    ? 'text-[var(--positive-ink)]'
                    : 'text-[var(--negative-ink)]'
                }`}
              >
                {fmtSignedUsd(netSettledPnl)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[var(--ink-3)]">Best Trade ROI</span>
              <span className="sx-mono font-medium text-[var(--positive-ink)]">
                {settledCount > 0 ? fmtPercent(bestTradeRoi) : '—'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[var(--ink-3)]">Top Market</span>
              <span className="sx-mono font-medium text-[var(--ink)]">
                {preferredAsset || '—'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Alias & Trading Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Display Alias */}
        <section className="sx-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
            <h2 className="sx-eyebrow text-[10.5px]">Display Alias</h2>
          </div>

          <p className="text-[12.5px] text-[var(--ink-2)]">
            Set a human-readable alias for your wallet across the navigation chrome and activity logs.
          </p>

          <div>
            <div className="relative">
              <input
                type="text"
                value={inputAlias}
                onChange={(e) => setDraftAlias(e.target.value.slice(0, 20))}
                placeholder="e.g. desk_alpha"
                className="w-full px-3.5 py-2.5 pr-10 rounded-[7px] border border-[var(--line-strong)] bg-[var(--bg)] text-[16px] sm:text-[13.5px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[var(--accent)] transition-colors"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                {isChecking ? (
                  <Loader2 className="w-4 h-4 text-[var(--ink-3)] animate-spin" />
                ) : isAvailable === true ? (
                  <Check className="w-4 h-4 text-[var(--positive)]" />
                ) : isAvailable === false ? (
                  <X className="w-4 h-4 text-[var(--negative)]" />
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 mt-1.5 text-[11.5px]">
              <span className="text-[var(--ink-3)]">3–20 chars · A–Z, 0–9, underscore</span>
              {availabilityMessage && (
                <span
                  className={
                    isAvailable === true
                      ? 'text-[var(--positive-ink)] font-medium'
                      : isAvailable === false
                        ? 'text-[var(--negative-ink)] font-medium'
                        : 'text-[var(--ink-3)]'
                  }
                >
                  {availabilityMessage}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveAlias}
            disabled={!isAvailable || isSaving || inputAlias === alias}
            className="sx-btn-primary h-9 px-4 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : inputAlias === alias ? (
              'Saved'
            ) : (
              'Save alias'
            )}
          </button>

          {saveMessage && (
            <div
              className={`px-3 py-2 rounded-[7px] border text-[12px] flex items-center gap-2 ${
                saveMessage.type === 'success'
                  ? 'bg-[var(--positive-soft)] border-[var(--positive-border)] text-[var(--positive-ink)]'
                  : 'bg-[var(--negative-soft)] border-[var(--negative-border)] text-[var(--negative-ink)]'
              }`}
            >
              {saveMessage.type === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              <span>{saveMessage.text}</span>
            </div>
          )}
        </section>

        {/* Terminal Preferences */}
        <section className="sx-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
            <h2 className="sx-eyebrow text-[10.5px]">Terminal Preferences</h2>
          </div>

          <div className="space-y-4">
            {/* Theme */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
              <div>
                <div className="text-[13px] font-medium text-[var(--ink)]">Appearance</div>
                <div className="text-[11.5px] text-[var(--ink-3)]">
                  Light off-white canvas or Dark carbon mode
                </div>
              </div>
              <div className="self-start sm:self-auto">
                <ThemeToggle variant="segmented" />
              </div>
            </div>

            {/* Default Trade Size */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 pt-3 border-t border-[var(--line)]">
              <div>
                <div className="text-[13px] font-medium text-[var(--ink)]">Default Stake Size</div>
                <div className="text-[11.5px] text-[var(--ink-3)]">
                  Pre-filled USDC order ticket amount
                </div>
              </div>
              <div className="sx-segmented self-start sm:self-auto">
                {DEFAULT_SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    data-active={defaultAmount === sz}
                    onClick={() => setDefaultAmount(sz)}
                    className="sx-segmented-item sx-mono text-[11px] px-2.5 sm:px-2"
                  >
                    ${sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Exact Approval */}
            <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--line)]">
              <div>
                <div className="text-[13px] font-medium text-[var(--ink)]">
                  Approve Single Trade Only
                </div>
                <div className="text-[11.5px] text-[var(--ink-3)]">
                  Approve exact premium per fill instead of a $1,000 allowance
                </div>
              </div>
              <NeuSwitch
                checked={exactApproval}
                onChange={setExactApproval}
                aria-label="Approve Single Trade Only"
              />
            </div>

            {/* Show Greeks */}
            <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--line)]">
              <div>
                <div className="text-[13px] font-medium text-[var(--ink)]">Show Option Greeks</div>
                <div className="text-[11.5px] text-[var(--ink-3)]">
                  Display Delta, IV, Gamma, and Theta in Chain &amp; Ticket
                </div>
              </div>
              <NeuSwitch
                checked={showGreeks}
                onChange={setShowGreeks}
                aria-label="Show Option Greeks"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Notification / Activity History */}
      <section className="sx-card overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-[var(--line)]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-[1px] bg-[var(--accent)]" />
            <h2 className="sx-eyebrow text-[10.5px]">Execution Activity Log</h2>
          </div>
          {notifications.length > 0 && (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11.5px] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                Mark all read
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 text-[11.5px] text-[var(--negative-ink)] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Clear
              </button>
            </div>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <Bell className="w-5 h-5 mx-auto mb-2 text-[var(--ink-3)]" />
            <p className="text-[12.5px] text-[var(--ink-3)]">
              No execution notifications recorded for this wallet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {notifications.slice(0, 15).map((n) => (
              <div
                key={n.id}
                className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4 hover:bg-[var(--surface-2)]/50"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {n.type === 'trade_error' ? (
                    <AlertCircle className="w-4 h-4 text-[var(--negative)] mt-0.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[var(--positive)] mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[var(--ink)]">{n.title}</div>
                    <div className="text-[12px] text-[var(--ink-2)] truncate">{n.message}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="sx-mono text-[11px] text-[var(--ink-3)]">
                    {new Date(n.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  {n.tx_hash && (
                    <a
                      href={`https://basescan.org/tx/${n.tx_hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sx-mono text-[11px] text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
                    >
                      BaseScan
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
