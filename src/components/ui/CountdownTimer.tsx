'use client';

import { useState, useEffect } from 'react';

interface CountdownTimerProps {
  expiryTimestamp: number; // Unix timestamp in seconds
  compact?: boolean;
  className?: string;
}

export function CountdownTimer({
  expiryTimestamp,
  compact = false,
  className = '',
}: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = Math.floor(Date.now() / 1000);
      const diff = expiryTimestamp - now;

      if (diff <= 0) {
        setTimeLeft('Expired');
        return;
      }

      const days = Math.floor(diff / 86400);
      const hours = Math.floor((diff % 86400) / 3600);
      const minutes = Math.floor((diff % 3600) / 60);
      const seconds = diff % 60;

      if (compact) {
        if (days > 0) setTimeLeft(`${days}d ${hours}h left`);
        else if (hours > 0) setTimeLeft(`${hours}h ${minutes}m left`);
        else setTimeLeft(`${minutes}m ${seconds}s left`);
        return;
      }

      if (days > 0) {
        setTimeLeft(
          `${days}d ${hours.toString().padStart(2, '0')}:${minutes
            .toString()
            .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        );
      } else {
        setTimeLeft(
          `${hours.toString().padStart(2, '0')}:${minutes
            .toString()
            .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        );
      }
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [expiryTimestamp, compact]);

  return (
    <span className={`sx-mono text-[11px] text-[var(--ink-3)] ${className}`}>
      {timeLeft || '—'}
    </span>
  );
}
