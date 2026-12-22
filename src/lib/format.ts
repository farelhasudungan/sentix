/**
 * Shared financial & date formatters
 */

export function fmtPrice(value: number): string {
  if (!Number.isFinite(value)) return '—';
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
  if (value >= 0.01) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 4,
    });
  }
  if (value >= 0.0001) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 5,
      maximumFractionDigits: 6,
    });
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 6,
    maximumFractionDigits: 8,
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
  if (value >= 0.01) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
  if (value >= 0.0001) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 6 });
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 8 });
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
  if (value >= 0.01) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 3 });
  }
  if (value >= 0.0001) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 5 });
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 7 });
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

export function fmtTokenAmount(value: number, symbol: string, isUsd = false): string {
  if (!Number.isFinite(value)) return '—';
  if (isUsd) {
    if (symbol === 'USDC') return fmtUsd(value);
    return `${fmtUsd(value)} ${symbol}`;
  }
  const abs = Math.abs(value);
  let formatted: string;
  if (abs === 0) {
    formatted = '0';
  } else if (abs >= 100) {
    formatted = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  } else if (abs >= 1) {
    formatted = value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  } else if (abs >= 0.001) {
    formatted = value.toLocaleString('en-US', { maximumFractionDigits: 5 });
  } else {
    formatted = value.toLocaleString('en-US', { maximumFractionDigits: 6 });
  }
  return `${formatted} ${symbol}`;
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
  isHourly: boolean;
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
  const isHourly = dayDiff === 0 && hh !== '08';

  if (dayDiff === 0) {
    return {
      title: isHourly ? `${hh}:${mm} UTC` : 'Today',
      subtitle: `${dayNum} ${monthShort} · ${hh}:${mm} UTC`,
      isHourly,
    };
  }

  if (dayDiff === 1) {
    return {
      title: 'Tomorrow',
      subtitle: `${dayNum} ${monthShort} · ${hh}:${mm} UTC`,
      isHourly: false,
    };
  }

  if (dayDiff >= 2 && dayDiff <= 6) {
    return {
      title: weekday,
      subtitle: `${dayNum} ${monthShort} · ${hh}:${mm} UTC`,
      isHourly: false,
    };
  }

  return {
    title: `${dayNum} ${monthShort}`,
    subtitle: `${weekday.slice(0, 3)} · ${hh}:${mm} UTC`,
    isHourly: false,
  };
}
