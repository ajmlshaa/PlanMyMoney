import type { CurrencyCode } from '../types';

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'BHD') {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3
    }).format(Math.abs(safe));
    return `${safe < 0 ? '-' : ''}BD ${formatted}`;
  }
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0
  }).format(Math.round(Math.abs(safe)));
  return `${safe < 0 ? '-' : ''}₹${formatted}`;
}

export function formatCompactMoney(amount: number, currency: CurrencyCode): string {
  const safe = Math.abs(Number.isFinite(amount) ? amount : 0);
  const sign = amount < 0 ? '-' : '';
  if (currency === 'BHD') {
    if (safe >= 1000) return `${sign}BD ${(safe / 1000).toFixed(2)}K`;
    return `${sign}BD ${safe.toFixed(1)}`;
  }
  if (safe >= 10_000_000) return `${sign}₹${(safe / 10_000_000).toFixed(2)}Cr`;
  if (safe >= 100_000) return `${sign}₹${(safe / 100_000).toFixed(1)}L`;
  if (safe >= 1_000) return `${sign}₹${(safe / 1_000).toFixed(1)}k`;
  return `${sign}₹${Math.round(safe)}`;
}

export function getMonthKey(year: number, monthIndex: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  return `${year}-${m}`;
}

export function parseIsoDate(iso?: string): Date | null {
  if (!iso) return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function formatDateShort(iso?: string): string {
  const d = parseIsoDate(iso);
  if (!d) return '—';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function addMonthsLabel(baseDate: Date, addMonths: number): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + addMonths, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function clampDayForMonth(day: number, year: number, monthIndex: number): number {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return Math.max(1, Math.min(day, lastDay));
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}
