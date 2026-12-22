'use client';

import React from 'react';

export interface GlossButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'dark' | 'light' | 'accent';
}

export function GlossButton({
  variant = 'dark',
  className = '',
  type = 'button',
  ...props
}: GlossButtonProps) {
  const variantClass =
    variant === 'accent'
      ? 'sx-btn-accent'
      : variant === 'light'
        ? 'sx-btn-secondary'
        : 'sx-btn-primary';

  return (
    <button
      type={type}
      className={`${variantClass} ${className}`.trim()}
      {...props}
    />
  );
}
