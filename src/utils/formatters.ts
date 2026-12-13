import { format, parseISO, isValid } from 'date-fns';

export function formatCurrency(amount: number, currency = 'LKR'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
  return `${currency} ${formatted}`;
}

export function formatNumber(value: number): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-LK').format(safeVal);
}

export function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const parsed = parseISO(dateStr);
    if (!isValid(parsed)) return dateStr;
    return format(parsed, 'dd MMM yyyy');
  } catch {
    return dateStr;
  }
}

export function formatDateTimeDisplay(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const parsed = parseISO(dateStr);
    if (!isValid(parsed)) return dateStr;
    return format(parsed, 'dd MMM yyyy, HH:mm');
  } catch {
    return dateStr;
  }
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  const time = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${time}${rand}`;
}

export function generateSequentialCode(prefix: string, existingCodes: string[], padLength = 4): string {
  let maxNum = 0;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped}(\\d+)$`, 'i');
  for (const code of existingCodes) {
    const match = code.trim().match(regex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const next = maxNum + 1;
  return `${prefix}${String(next).padStart(padLength, '0')}`;
}
