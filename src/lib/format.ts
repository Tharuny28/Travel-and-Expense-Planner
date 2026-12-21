import type { SupportedCurrency, TripStatus } from '../types/planner.ts';

const CURRENCY_LOCALES: Record<SupportedCurrency, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  JPY: 'ja-JP',
  CHF: 'de-CH',
};

export function formatCents(cents: number, currency: SupportedCurrency = 'USD'): string {
  const locale = CURRENCY_LOCALES[currency] ?? 'en-US';
  const amount = currency === 'JPY' ? Math.round(cents / 100) : cents / 100;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    maximumFractionDigits: currency === 'JPY' ? 0 : 2,
  }).format(amount);
}

export function formatCompactCents(cents: number, currency: SupportedCurrency = 'USD'): string {
  const amount = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateRange(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return '';
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  const sameYear = start.getFullYear() === end.getFullYear();

  const startFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(start);

  const endFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(end);

  return `${startFmt} – ${endFmt}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function getTripDays(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00`).getTime();
  const end = new Date(`${endIso}T00:00:00`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1);
}

export function formatTripStatusLabel(status: TripStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'In Progress';
    case 'UPCOMING':
      return 'Scheduled';
    case 'COMPLETED':
      return 'Settled';
    case 'ARCHIVED':
      return 'Archived';
    default:
      return status;
  }
}

export function isSafeAssetPath(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.startsWith('/src/assets/images/');
}
