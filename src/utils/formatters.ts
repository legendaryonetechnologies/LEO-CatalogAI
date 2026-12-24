import { format, parseISO, isValid } from 'date-fns';
import type { AppSettings, UserRole, ModuleKey, PermissionAction } from '@/types/models';
import { PERMISSIONS_MATRIX } from '@/constants/config';

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 2,
  }).format(safe);
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatAppDate(
  isoString: string | undefined,
  dateFormat: AppSettings['dateFormat'] = 'DD/MM/YYYY'
): string {
  if (!isoString) return '—';
  const parsed = parseISO(isoString);
  if (!isValid(parsed)) return isoString;
  if (dateFormat === 'DD MMM YYYY') return format(parsed, 'dd MMM yyyy');
  if (dateFormat === 'YYYY-MM-DD') return format(parsed, 'yyyy-MM-dd');
  return format(parsed, 'dd/MM/yyyy');
}

export function formatAppDateTime(isoString: string | undefined): string {
  if (!isoString) return '—';
  const parsed = parseISO(isoString);
  if (!isValid(parsed)) return isoString;
  return format(parsed, 'dd MMM yyyy, hh:mm a');
}

export function slugifyKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function generateRefId(prefix: string, existingRefs: string[], year = 2026): string {
  const regex = new RegExp(`^${escapeRegExp(prefix)}-${year}-(\\d+)$`);
  let maxNum = 0;
  for (const ref of existingRefs) {
    const match = regex.exec(ref);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function hasPermission(role: UserRole, module: ModuleKey, action: PermissionAction): boolean {
  return PERMISSIONS_MATRIX[role]?.[module]?.includes(action) ?? false;
}

export function calculateGstBreakdown(
  unitPrice: number,
  quantity: number,
  gstRate: number,
  discountPercent = 0
) {
  const qty = Math.max(0, quantity);
  const rate = Math.max(0, unitPrice);
  const discPct = Math.min(100, Math.max(0, discountPercent));
  const lineSubtotal = roundCurrency(qty * rate);
  const discountAmount = roundCurrency((lineSubtotal * discPct) / 100);
  const taxableAmount = roundCurrency(lineSubtotal - discountAmount);
  const taxAmount = roundCurrency((taxableAmount * Math.max(0, gstRate)) / 100);
  const grandTotal = roundCurrency(taxableAmount + taxAmount);

  return {
    lineSubtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    grandTotal,
  };
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
