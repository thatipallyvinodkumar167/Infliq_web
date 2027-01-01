import { BadgeCheck, Gem, Star, type LucideIcon } from 'lucide-react-native';
import type { Order } from '@/api/types';
import { accents, type Palette } from '@/theme';

export type Purpose = 'badge' | 'boost' | 'subscription' | 'creator_tip';
export const PURPOSES: { key: Purpose; label: string }[] = [{ key: 'badge', label: 'Badge' }, { key: 'boost', label: 'Boost' }, { key: 'subscription', label: 'Subscription' }, { key: 'creator_tip', label: 'Creator tip' }];
export type Tier = { key: 'blue' | 'purple' | 'gold'; name: string; tagline: string; amountMinor: number; icon: LucideIcon; benefits: string[]; tint: (c: Palette) => string };
/** Prices and benefits from the approved design. */
export const TIERS: Tier[] = [
  { key: 'blue', name: 'Blue Badge', tagline: 'Entry-level verified membership', amountMinor: 9900, icon: BadgeCheck, tint: () => accents.cyan, benefits: ['Official Blue verified badge on profile and posts', 'Priority comment visibility', 'Basic creator analytics'] },
  { key: 'purple', name: 'Purple Badge', tagline: 'Mid-level creator membership', amountMinor: 29900, icon: Gem, tint: (c) => c.primaryText, benefits: ['Distinctive Purple creator badge across INFLIQ', 'Enhanced discovery boost in Explore and Shorts', 'Dedicated creator support and analytics'] },
  { key: 'gold', name: 'Gold Badge', tagline: 'Premium VIP membership', amountMinor: 59900, icon: Star, tint: (c) => c.warning, benefits: ['Luxurious Gold badge on profile, posts and Live', 'Maximum reach boost and priority verification', 'Full suite of creator monetization and VIP tools'] },
];
export const ORDERS_KEY = ['payments', 'orders'];
/** Which order the payment page was opened for. The return URL is never trusted for this. */
export const LAST_ORDER = 'payment.order';

export function rupees(minor: number | string): string {
  const v = Number(minor) / 100;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v);
}
export const metaOf = (o: Order): Record<string, any> => {
  const m = (o as Order & { metadata?: unknown }).metadata;
  if (typeof m === 'string') { try { return JSON.parse(m) ?? {}; } catch { return {}; } }
  return (m as Record<string, any>) ?? {};
};
export function orderTitle(o: Order): string {
  const m = metaOf(o);
  if (o.purpose === 'badge') return TIERS.find((t) => t.key === m.tier)?.name ?? 'Badge';
  if (o.purpose === 'creator_tip') return m.recipientUsername ? `Tip to @${m.recipientUsername}` : 'Creator tip';
  return PURPOSES.find((p) => p.key === o.purpose)?.label ?? 'Payment';
}
export type StatusTone = 'success' | 'danger' | 'warning' | 'neutral';
export function orderStatus(s: string): { label: string; tone: StatusTone } {
  switch (s) {
    case 'captured': return { label: 'Paid', tone: 'success' };
    case 'failed': return { label: 'Failed', tone: 'danger' };
    case 'refunded': return { label: 'Refunded', tone: 'neutral' };
    case 'authorized': return { label: 'Processing', tone: 'warning' };
    default: return { label: 'Not confirmed', tone: 'warning' };
  }
}
/** Only Easebuzz's own https pages may receive the redirect. */
export function trustedCheckout(raw: unknown): string | null {
  try { const u = new URL(String(raw)); return u.protocol === 'https:' && (u.hostname === 'easebuzz.in' || u.hostname.endsWith('.easebuzz.in')) ? u.href : null; } catch { return null; }
}
/** Ten digits for an Indian mobile, or null. Accepts +91, 91 or 0 in front. */
export function indianMobile(raw: string): string | null {
  const d = raw.replace(/[\s()-]/g, '').replace(/^(\+?91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}
