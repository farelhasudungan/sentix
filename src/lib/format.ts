/**
 * Shared financial & date formatters 
 */

export function fmtPrice(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 10000) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (value >= 100) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (value >= 1) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 3,
    });
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 4,
  });
}

export function fmtStrike(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 1000) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (value >= 10) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

export function fmtShortStrike(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 10000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  if (value >= 1000) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (value >= 10) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 3 });
}

export function fmtUsd(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtUsdcPrecise(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '$0.00';
  if (Math.abs(value) >= 1) {
    return `$${value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  const rounded = Math.floor(Math.abs(value) * 1e6) / 1e6;
  return `${value < 0 ? '-' : ''}$${rounded.toFixed(6).replace(/\.?0+$/, '')}`;
}

export function fmtSignedUsd(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function fmtPercent(value: number, signed = true): string {
  if (!Number.isFinite(value)) return '—';
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function fmtMultiple(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—';
  if (value >= 100) return `${Math.round(value)}×`;
  if (value >= 10) return `${value.toFixed(1)}×`;
  return `${value.toFixed(2)}×`;
}

export function formatExpiryTabTitle(timestampSec: number): {
  title: string;
  subtitle: string;
} {
  const date = new Date(timestampSec * 1000);
  const now = new Date();

  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startOfExpiry = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const dayDiff = Math.round((startOfExpiry - startOfToday) / 86400000);

  const weekday = date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const dayNum = date.getUTCDate();
  const monthShort = date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
  const hh = date.getUTCHours().toString().padStart(2, '0');
  const mm = date.getUTCMinutes().toString().padStart(2, '0');

  let title = weekday;
  if (dayDiff === 0) title = 'Today';
  else if (dayDiff === 1) title = 'Tomorrow';

  return {
    title,
    subtitle: `${dayNum} ${monthShort} · ${hh}:${mm} UTC`,
  };
}
