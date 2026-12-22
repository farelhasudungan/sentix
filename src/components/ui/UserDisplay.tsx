'use client';

import React from 'react';
import { useUserAlias } from '@/hooks/useUserAlias';

interface UserDisplayProps {
  walletAddress: string;
  showAvatar?: boolean;
  avatarSize?: 'sm' | 'md' | 'lg';
  className?: string;
  showFullAddress?: boolean;
}

export function UserDisplay({
  walletAddress,
  showAvatar = false,
  avatarSize = 'md',
  className = '',
  showFullAddress = false,
}: UserDisplayProps) {
  const { displayName, isCustomAlias, isLoading } = useUserAlias(walletAddress);
  const initials = walletAddress ? walletAddress.slice(2, 4).toUpperCase() : '??';

  const sizeClasses = {
    sm: 'w-6 h-6 text-[10px]',
    md: 'w-9 h-9 text-xs',
    lg: 'w-11 h-11 text-sm',
  };

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {showAvatar && (
        <div
          className={`${sizeClasses[avatarSize]} rounded-[6px] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] sx-mono font-semibold flex items-center justify-center shrink-0`}
        >
          {initials}
        </div>
      )}
      <div className="min-w-0">
        <p
          className={`text-[13px] font-medium truncate text-[var(--ink)] ${
            isCustomAlias ? '' : 'sx-mono'
          } ${isLoading ? 'opacity-60' : ''}`}
          title={showFullAddress ? walletAddress : displayName || walletAddress}
        >
          {displayName || '—'}
        </p>
        {isCustomAlias && showFullAddress && (
          <p className="sx-mono text-[11px] text-[var(--ink-3)] truncate">
            {`${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`}
          </p>
        )}
      </div>
    </div>
  );
}
