/** localStorage that never throws (private mode, blocked storage). */
const P = 'infliq.';
export const storage = {
  get(k: string): string | null { try { return localStorage.getItem(P + k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(P + k, v); } catch { /* storage unavailable */ } },
  remove(k: string) { try { localStorage.removeItem(P + k); } catch { /* storage unavailable */ } },
  json<T>(k: string, fallback: T): T { try { const v = localStorage.getItem(P + k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } },
};
