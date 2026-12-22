'use client';

import React from 'react';
import Image from 'next/image';
import { COIN_ICONS, getAssetColor } from '@/lib/assets';

interface AssetIconProps {
  asset: string;
  size?: number;
  className?: string;
}

export function AssetIcon({ asset, size = 18, className = '' }: AssetIconProps) {
  const upper = asset.toUpperCase();
  const icon = COIN_ICONS[upper];

  if (icon) {
    return (
      <Image
        src={icon}
        alt={upper}
        width={size}
        height={size}
        className={`object-contain shrink-0 ${className}`}
      />
    );
  }

  const color = getAssetColor(upper);
  const label = upper.slice(0, 2);
  const fontSize = Math.max(7, Math.round(size * 0.44));

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full shrink-0 font-bold text-white leading-none select-none sx-mono ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: color,
        fontSize: `${fontSize}px`,
        letterSpacing: '-0.03em',
      }}
    >
      {label}
    </span>
  );
}
