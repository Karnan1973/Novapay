// Regex & boundary constants synced verbatim from firebase-blueprint.json
export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const UTR_REGEX = /^[A-Z0-9]+$/;
export const PHONE_REGEX = /^[6-9][0-9]{9}$/;
export const CARD_EXPIRY_REGEX = /^(0[1-9]|1[0-2])\/[0-9]{2}$/;

export function cleanText(value: string, maxLen: number): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function makeUtr(): string {
  const ts = Date.now().toString().slice(-8);
  const rand = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(6, 'X');
  return `NV${ts}${rand}`;
}

export function makeInitials(name: string): string {
  const parts = cleanText(name, 60).split(' ').filter(Boolean);
  if (parts.length === 0) return 'NP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function maskAccountNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const last4 = digits.slice(-4).padStart(4, '0');
  return `•••• ${last4}`;
}

export function maskCardNumber(last4: string): string {
  const clean = last4.replace(/\D/g, '').slice(-4).padStart(4, '0');
  return `•••• •••• •••• ${clean}`;
}

export function deriveUpiId(email: string, fallbackName = 'user'): string {
  const local = (email.split('@')[0] || fallbackName)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 32);
  const safeLocal = local.length >= 3 ? local : `user${Math.floor(100 + Math.random() * 899)}`;
  return `${safeLocal}@navapay`;
}

export async function hashUpiPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`navapay-upi-pin-v1:${pin}`);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashCardPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`navapay-card-pin-v1:${pin}`);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatINR(amount: number, showDecimals = false): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDueDate(isoDate: string): string {
  if (!DATE_REGEX.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function addDaysToIso(isoDate: string, days: number): string {
  const base = DATE_REGEX.test(isoDate) ? new Date(`${isoDate}T00:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
