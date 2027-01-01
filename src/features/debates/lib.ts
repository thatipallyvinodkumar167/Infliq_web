import type { Debate } from '@/api/types';
export const optionsOf = (d: Debate): string[] => (Array.isArray(d.options) ? d.options.map(String) : []);
export const isClosed = (d: Debate) => !!d.closes_at && new Date(d.closes_at).getTime() <= Date.now();
export function closesIn(d: Debate): string {
  if (!d.closes_at) return 'Open';
  const ms = new Date(d.closes_at).getTime() - Date.now(); if (ms <= 0) return 'Voting closed';
  const m = Math.ceil(ms / 60_000); const n = m < 60 ? [m, 'minute'] : m < 1440 ? [Math.round(m / 60), 'hour'] : [Math.round(m / 1440), 'day'];
  return `Closes in ${n[0]} ${n[1]}${n[0] === 1 ? '' : 's'}`;
}
