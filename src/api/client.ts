import { storage } from '@/lib/storage';
import { clean } from './clean';

/**
 * The API only accepts browsers on these hosts (plus localhost). Anywhere else, such as a new Vercel address, requests
 * stay on the site's own domain and vercel.json passes /api on to the server.
 */
const ALLOWED_HOSTS = /^(localhost|127\.0\.0\.1|(www\.)?infliq\.in|infliq-live\.vercel\.app)$|\.localhost$/;
const viaSite = typeof window !== 'undefined' && !ALLOWED_HOSTS.test(window.location.hostname);
export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || (viaSite ? '' : 'https://16.112.220.169.sslip.io')).replace(/\/+$/, '');
const BASE = `${API_ORIGIN}/api/v1`;

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly data?: any, readonly retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

// ---------- token store ----------
export type Tokens = { accessToken: string; refreshToken: string };
const KEY = 'session';
let mem: Tokens | null = storage.json<Tokens | null>(KEY, null);
const listeners = new Set<(t: Tokens | null) => void>();
export const tokens = {
  get: () => mem,
  set(t: Tokens | null) {
    mem = t;
    if (t) storage.set(KEY, JSON.stringify(t)); else storage.remove(KEY);
    listeners.forEach((l) => l(t));
  },
  subscribe(l: (t: Tokens | null) => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};
if (typeof window !== 'undefined') {
  // Keep tabs in step: a refresh or logout in one tab applies to all.
  window.addEventListener('storage', (e) => {
    if (e.key !== `infliq.${KEY}`) return;
    mem = storage.json<Tokens | null>(KEY, null);
    listeners.forEach((l) => l(mem));
  });
}

// ---------- refresh ----------
let refreshing: Promise<string | null> | null = null;

/**
 * The server revokes EVERY session if a rotated refresh token is replayed, so only one tab may refresh
 * at a time (Web Locks), and each tab re-reads storage in case another tab already rotated.
 */
export function refreshSession(staleAccess?: string): Promise<string | null> {
  refreshing ??= (async () => {
    const run = async (): Promise<string | null> => {
      const current = storage.json<Tokens | null>(KEY, mem);
      if (!current) return null;
      if (staleAccess && current.accessToken !== staleAccess) { mem = current; return current.accessToken; }
      const res = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }), signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 401 || res.status === 403) { tokens.set(null); return null; }
      if (!res.ok) throw new ApiError('Could not refresh your session. Try again.', res.status);
      const d = await res.json();
      tokens.set({ accessToken: d.accessToken, refreshToken: d.refreshToken });
      return d.accessToken as string;
    };
    return navigator.locks ? navigator.locks.request('infliq-refresh', run) : run();
  })().finally(() => { refreshing = null; });
  return refreshing;
}

// ---------- request ----------
type Query = Record<string, string | number | boolean | null | undefined>;
type Opts = { query?: Query; body?: unknown; signal?: AbortSignal; headers?: Record<string, string>; auth?: boolean; /** Lets a small request finish after the page closes. */ keepalive?: boolean };

export function qs(q?: Query): string {
  if (!q) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export async function authFetch(url: string, init: RequestInit = {}, auth = true): Promise<Response> {
  const go = (token?: string | null) => {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(url, { ...init, headers });
  };
  const used = auth ? mem?.accessToken : undefined;
  let res = await go(used);
  if (res.status === 401 && used) {
    const fresh = await refreshSession(used);
    // Refresh failed: retry as a guest for reads so public screens keep working.
    if (fresh || !init.method || init.method === 'GET') res = await go(fresh);
  }
  return res;
}

async function request<T>(method: string, path: string, o: Opts = {}): Promise<T> {
  const timeout = AbortSignal.timeout(method === 'GET' ? 15_000 : 30_000);
  const signal = o.signal ? AbortSignal.any([o.signal, timeout]) : timeout;
  let res: Response;
  try {
    res = await authFetch(`${BASE}${path}${qs(o.query)}`, {
      method, signal, keepalive: o.keepalive,
      headers: { Accept: 'application/json', ...(o.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...o.headers },
      body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
    }, o.auth !== false);
  } catch (e) {
    if (o.signal?.aborted || e instanceof ApiError) throw e;
    if (timeout.aborted) throw new ApiError(method === 'GET' ? 'This is taking too long. Check your connection and try again.' : 'The request timed out. It may still have been saved, so check before trying again.', 0, 'TIMEOUT');
    throw new ApiError('You appear to be offline. Check your connection and try again.', 0, 'NETWORK');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.success === false) {
    const retryAfter = Number(res.headers.get('Retry-After')) || undefined;
    const fallback = res.status === 429 ? 'Too many requests. Wait a moment and try again.' : res.status >= 500 ? 'INFLIQ is having trouble. Try again shortly.' : 'Something went wrong. Please try again.';
    // Server faults carry technical text such as "Internal server error", so those always get our own words.
    const message = res.status >= 500 ? fallback : data?.error || data?.message || fallback;
    throw new ApiError(message, res.status, data?.code, data, retryAfter);
  }
  return clean(data) as T;
}

export const http = {
  get: <T = any>(path: string, query?: Query, signal?: AbortSignal) => request<T>('GET', path, { query, signal }),
  post: <T = any>(path: string, body: unknown = {}, o?: Opts) => request<T>('POST', path, { ...o, body }),
  patch: <T = any>(path: string, body: unknown = {}) => request<T>('PATCH', path, { body }),
  del: <T = any>(path: string, body?: unknown) => request<T>('DELETE', path, { body }),
};

/** Errors raised by the code itself, which mean nothing to a reader. */
const technical = (e: Error) => e instanceof TypeError || e instanceof SyntaxError || e instanceof ReferenceError || e instanceof RangeError || / data is undefined$/.test(e.message);
export const errorMessage = (e: unknown) => (e instanceof Error && e.message && !technical(e) ? e.message : 'Something went wrong. Please try again.');
