import React from 'react';

/** A page or dialog file that could not be fetched: a dropped connection, or a file an older tab asks for after a new release. */
export const isChunkError = (e: unknown) => e instanceof Error && (e.name === 'AsyncRequireError' || /^Loading module .+ failed|did not finish registering its modules|dynamically imported module/.test(e.message));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** React.lazy keeps a failed load forever, so one dropped request would break the dialog until reload. This tries three times first. */
export const lazy = ((load: () => Promise<{ default: React.ComponentType<any> }>) => React.lazy(async () => {
  for (let n = 1; ; n++) {
    try { return await load(); } catch (e) { if (n === 3 || !isChunkError(e)) throw e; await wait(n * 700); }
  }
})) as typeof React.lazy;

const KEY = 'infliq.reloaded';
/** Reloads to pick up the current release. At most once a minute, so a file that is really gone can never cause a loop. */
export function reloadForChunk(e: unknown): boolean {
  if (!isChunkError(e) || !navigator.onLine) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { return false; }
  window.location.reload();
  return true;
}
