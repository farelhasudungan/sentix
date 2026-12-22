'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Wallet,
  X,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  LogOut,
  User,
} from 'lucide-react';
import { useAccount, useDisconnect } from 'wagmi';
import { useWalletModal } from '@/context/WalletModalContext';
import { useNotifications } from '@/context/NotificationContext';
import { useUserAlias } from '@/hooks/useUserAlias';
import { useUsdcBalance } from '@/hooks/useUsdcBalance';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const NAV_ITEMS = [
  { href: '/trade', label: 'Trade' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/positions', label: 'Positions' },
  { href: '/profile', label: 'Profile' },
];

function formatTimeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export function TopNav() {
  const pathname = usePathname();
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openWalletModal } = useWalletModal();
  const { displayName, isCustomAlias } = useUserAlias(address);
  const { usdcFormatted } = useUsdcBalance();
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll } = useNotifications();

  const [showNotifs, setShowNotifs] = useState(false);
  const [showWalletMenu, setShowWalletMenu] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const walletRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
      }
      if (walletRef.current && !walletRef.current.contains(e.target as Node)) {
        setShowWalletMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleNotifications = () => {
    setShowNotifs((prev) => {
      if (!prev) markAllAsRead();
      return !prev;
    });
    setShowWalletMenu(false);
  };

  return (
    <header className="sticky top-0 z-50 h-14 w-full sx-chrome">
      <div className="h-full w-full px-3 sm:px-6 lg:px-8 flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] gap-2 sm:gap-4">
        {/* Left Edge: Brand Logo */}
        <div className="md:justify-self-start flex items-center shrink-0">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group">
            <Image
              src="/Sentix.svg"
              alt="Sentix"
              width={26}
              height={26}
              className="rounded-[6px] border border-[var(--line)] shrink-0"
            />
            <span className="sx-display text-[16px] sm:text-[17px] font-semibold text-[var(--ink)] tracking-tight">
              Sentix
            </span>
          </Link>
        </div>

        {/* Center: Primary Navigation Tabs */}
        <nav
          className="hidden md:flex items-center justify-self-center h-14 gap-1.5"
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative h-14 px-3.5 inline-flex items-center text-[13.5px] font-medium transition-colors ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-3.5 right-3.5 h-[2px] bg-[var(--accent)] rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Edge: USDC Balance, Theme Toggle, Notifications, Wallet */}
        <div className="md:justify-self-end flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isConnected && address && (
            <Link
              href="/portfolio"
              className="hidden sm:inline-flex items-center gap-2 h-8 px-2.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)] transition-colors"
              title="Base USDC Balance"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive)]" />
              <span className="sx-mono text-[12px] font-medium text-[var(--ink)]">
                ${usdcFormatted}
              </span>
              <span className="sx-eyebrow text-[9px]">USDC</span>
            </Link>
          )}

          <ThemeToggle variant="icon" />

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={toggleNotifications}
              aria-label="Notifications"
              className="relative w-8 h-8 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-2)] hover:border-[var(--line-strong)] text-[var(--ink-2)] hover:text-[var(--ink)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--accent)] text-white sx-mono text-[9px] font-semibold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifs && (
              <div
                className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-[60px] sm:top-10 sm:w-80 max-h-[70dvh] sm:max-h-96 bg-[var(--surface)] border border-[var(--line-strong)] rounded-[10px] overflow-hidden z-50"
                style={{ boxShadow: 'var(--modal-shadow)' }}
              >
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--line)]">
                  <span className="text-[12px] font-semibold text-[var(--ink)]">Activity</span>
                  <div className="flex items-center gap-1">
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAll}
                        className="p-1 rounded-[5px] text-[var(--ink-3)] hover:text-[var(--negative)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                        title="Clear all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNotifs(false)}
                      className="p-1 rounded-[5px] text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--line)]">
                  {notifications.length === 0 ? (
                    <div className="py-8 px-4 text-center">
                      <Bell className="w-5 h-5 mx-auto mb-2 text-[var(--ink-3)]" />
                      <p className="text-[12px] text-[var(--ink-2)]">No activity yet</p>
                      <p className="text-[11px] text-[var(--ink-3)] mt-0.5">
                        Executed orders and settlements appear here.
                      </p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => markAsRead(n.id)}
                        className={`px-3.5 py-2.5 hover:bg-[var(--surface-2)] transition-colors cursor-pointer ${
                          !n.is_read ? 'bg-[var(--accent-soft)]/40' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 shrink-0">
                            {n.type === 'trade_error' ? (
                              <AlertCircle className="w-3.5 h-3.5 text-[var(--negative)]" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--positive)]" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[12px] font-medium text-[var(--ink)]">{n.title}</div>
                            <div className="text-[11px] text-[var(--ink-2)] mt-0.5">{n.message}</div>
                            <div className="flex items-center justify-between mt-1.5">
                              <span className="sx-mono text-[10px] text-[var(--ink-3)]">
                                {formatTimeAgo(new Date(n.created_at))}
                              </span>
                              {n.tx_hash && (
                                <a
                                  href={`https://basescan.org/tx/${n.tx_hash}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 sx-mono text-[10px] text-[var(--accent-text)] hover:underline"
                                >
                                  BaseScan
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Wallet CTA / Account Menu */}
          {isConnected && address ? (
            <div className="relative" ref={walletRef}>
              <button
                type="button"
                onClick={() => {
                  setShowWalletMenu((p) => !p);
                  setShowNotifs(false);
                }}
                className="h-8 px-2.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-2)] hover:border-[var(--line-strong)] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span className="w-5 h-5 rounded-[4px] bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] sx-mono text-[10px] font-semibold flex items-center justify-center">
                  {address.slice(2, 4).toUpperCase()}
                </span>
                <span
                  className={`text-[12px] sm:text-[12.5px] font-medium text-[var(--ink)] max-w-[78px] sm:max-w-[110px] truncate ${
                    isCustomAlias ? '' : 'sx-mono'
                  }`}
                >
                  {displayName}
                </span>
              </button>

              {showWalletMenu && (
                <div
                  className="absolute right-0 top-10 w-56 max-w-[calc(100vw-24px)] bg-[var(--surface)] border border-[var(--line-strong)] rounded-[10px] p-1.5 z-50"
                  style={{ boxShadow: 'var(--modal-shadow)' }}
                >
                  <div className="px-2.5 py-2 border-b border-[var(--line)] mb-1">
                    <div className="sx-eyebrow text-[9px]">Connected on Base</div>
                    <div className="sx-mono text-[11px] text-[var(--ink)] mt-0.5 truncate">
                      {address.slice(0, 8)}...{address.slice(-6)}
                    </div>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setShowWalletMenu(false)}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[12.5px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Profile &amp; Preferences</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      disconnect();
                      setShowWalletMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-[12.5px] text-[var(--negative-ink)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Disconnect</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={openWalletModal}
              className="sx-btn-primary h-8 px-2.5 sm:px-3.5 text-[12px] sm:text-[13px] cursor-pointer whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Connect</span>
              <span className="hidden sm:inline">Connect wallet</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
