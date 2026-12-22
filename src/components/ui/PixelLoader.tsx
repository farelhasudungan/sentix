'use client';

import React from 'react';

interface PixelLoaderProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

// 3x3 cobalt pixel-grid loader
const DELAYS = [0, 120, 240, 120, 240, 360, 240, 360, 480];

export function PixelLoader({ label, size = 'md', className = '' }: PixelLoaderProps) {
  const cellSize = size === 'sm' ? 'w-1.5 h-1.5' : size === 'lg' ? 'w-2.5 h-2.5' : 'w-2 h-2';
  const gap = size === 'sm' ? 'gap-0.5' : 'gap-1';

  return (
    <div className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`} role="status" aria-live="polite">
      <div className={`grid grid-cols-3 ${gap}`}>
        {DELAYS.map((delay, idx) => (
          <span
            key={idx}
            className={`sx-pixel-cell ${cellSize}`}
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
      {label && (
        <span className="sx-eyebrow tracking-wider">{label}</span>
      )}
    </div>
  );
}
