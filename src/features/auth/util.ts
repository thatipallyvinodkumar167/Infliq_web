import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError, errorMessage } from '@/api/client';
import { api } from '@/api/endpoints';

/** The server answers schema failures with a generic message and puts the useful one in `details`. */
export function serverMessage(e: unknown): string {
  const d = e instanceof ApiError ? e.data?.details : null;
  const field = d && (Object.values(d.fieldErrors ?? {}).flat()[0] || d.formErrors?.[0]);
  return (field as string | undefined) || errorMessage(e);
}

/** Only same-origin paths survive, so ?next= cannot be used to send people to another site. */
export function safeNext(raw?: string | string[]): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || !v.startsWith('/')) return '/';
  try {
    const u = new URL(v, window.location.origin);
    if (u.origin !== window.location.origin || /^\/(login|signup|forgot-password)\/?$/.test(u.pathname) || u.pathname.startsWith('//')) return '/';
    return u.pathname + u.search + u.hash;
  } catch { return '/'; }
}
export const withNext = (path: string, next: string) => (next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`);

/** Same rule as the server, so both sides agree on what counts as a phone number. */
export const looksLikePhone = (v: string) => v.replace(/\D/g, '').length >= 10 && !/[a-zA-Z@]/.test(v);
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const passwordProblem = (p: string) =>
  p.length < 8 ? 'Use at least 8 characters.' : p.length > 128 ? 'Use 128 characters or fewer.' : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? 'Include at least one letter and one number.' : null;

/** 0 to 4. Length counts most; repeated characters and very common passwords are held down. */
export function passwordScore(p: string): number {
  if (!p) return 0;
  if (passwordProblem(p) || /^(password|qwerty|welcome|abc|iloveyou|admin|infliq)\W*\d*$/i.test(p) || new Set(p).size < 5) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  return Math.min(4, 1 + (p.length >= 10 ? 1 : 0) + (p.length >= 14 ? 1 : 0) + (kinds >= 3 ? 1 : 0));
}

export function useCapsLock() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // Browser autofill dispatches key events without getModifierState.
    const h = (e: KeyboardEvent) => { if (typeof e.getModifierState === 'function') setOn(e.getModifierState('CapsLock')); };
    window.addEventListener('keydown', h); window.addEventListener('keyup', h);
    return () => { window.removeEventListener('keydown', h); window.removeEventListener('keyup', h); };
  }, []);
  return on;
}

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Counts down from a deadline, so a throttled background tab still shows the right time. */
export function useCountdown() {
  const [left, setLeft] = useState(0);
  const end = useRef(0);
  const start = (seconds: number) => { end.current = Date.now() + seconds * 1000; setLeft(seconds); };
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(Math.max(0, Math.ceil((end.current - Date.now()) / 1000))), 500);
    return () => clearTimeout(t);
  });
  return { left, start };
}
export const RESEND_SECONDS = 45;
/** Seconds left when the server refuses a resend, or null for any other error. */
export function cooldownOf(e: unknown): number | null {
  if (!(e instanceof ApiError) || e.code !== 'OTP_COOLDOWN') return null;
  return e.retryAfter || Number(/(\d+)\s*s/.exec(e.message)?.[1]) || RESEND_SECONDS;
}

export type UsernameState = { state: 'idle' | 'checking' | 'ok' | 'bad' | 'unknown'; message?: string; suggestions: string[] };
/** Live availability. `current` is the user's own name, which is always fine. */
export function useUsernameCheck(value: string, current?: string): UsernameState {
  const name = value.trim().toLowerCase();
  const settled = useDebounced(name);
  const own = !!current && name === current.toLowerCase();
  const local = !name || own ? null : name.length < 3 ? 'Use at least 3 characters.' : name.length > 40 ? 'Use 40 characters or fewer.' : null;
  const q = useQuery({ queryKey: ['username', settled], queryFn: ({ signal }) => api.auth.checkUsername(settled, signal), enabled: settled.length >= 3 && settled.length <= 40 && settled === name && !own, staleTime: 15_000, retry: 0 });
  if (!name || own) return { state: 'idle', suggestions: [] };
  if (local) return { state: 'bad', message: local, suggestions: [] };
  if (settled !== name || q.isFetching) return { state: 'checking', suggestions: [] };
  // Registration checks again, so a failed lookup must not block the form.
  if (!q.data) return { state: 'unknown', message: 'Availability could not be checked. You can still continue.', suggestions: [] };
  const ok = q.data.valid && q.data.available;
  return { state: ok ? 'ok' : 'bad', message: ok ? `${name} is available` : q.data.reason || 'This username is not available.', suggestions: ok ? [] : q.data.suggestions };
}
