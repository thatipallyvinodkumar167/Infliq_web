import { api } from '@/api/endpoints';
import { storage } from '@/lib/storage';
import { ApiError } from '@/api/client';

const MB = 1024 * 1024;
export const LIMITS = { image: 25 * MB, video: 4 * 1024 * MB };
export const ACCEPT = { image: 'image/jpeg,image/png,image/webp', video: 'video/mp4,video/quicktime,video/webm' };
/** Above this, video goes up as parallel S3 multipart chunks; below it, one direct PUT. */
const MULTIPART_FROM = 20 * MB;
/** Smaller chunks lose less work on a bad network; very long videos need bigger ones to stay within limits. */
const partFor = (bytes: number) => (bytes <= 500 * MB ? 5 * MB : 10 * MB);
const PARALLEL = 4;
/** A connection that moves no byte for this long is dead, even if the browser has not noticed. */
const STALL_MS = 60_000;
/** How long a chunk waits for the connection to come back before the upload stops and can be resumed. */
const OFFLINE_LIMIT_MS = 10 * 60_000;

export type UploadState = { phase: 'uploading' | 'processing' | 'ready'; progress: number; bytesPerSecond?: number };
export type Uploaded = { mediaId: string; cdnUrl: string };
type Opts = { onState?: (s: UploadState) => void; signal?: AbortSignal };

/** Browsers other than Safari cannot decode HEIC, and Windows often reports it with an empty type. */
export const isHeic = (f: File) => /^image\/hei[cf]/.test(f.type) || /\.hei[cf]$/i.test(f.name);

export function validateFile(f: File, kind: 'image' | 'video'): string | null {
  if (isHeic(f)) return 'HEIC photos are not supported on the web. Export this photo as JPEG and add it again.';
  if (!ACCEPT[kind].split(',').includes(f.type)) return kind === 'image' ? 'Choose a JPEG, PNG or WebP photo.' : 'Choose an MP4, MOV or WebM video.';
  if (!f.size) return 'This file is empty.';
  if (f.size > LIMITS[kind]) return kind === 'image' ? 'Photos must be 25 MB or smaller.' : 'Videos must be 4 GB or smaller.';
  return null;
}

/** XHR because fetch still has no upload progress. Resolves with the ETag header. */
function put(url: string, body: Blob, type: string | null, onBytes: (n: number) => void, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    const abort = () => x.abort();
    let stalled = false; let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = () => { clearTimeout(timer); timer = setTimeout(() => { stalled = true; x.abort(); }, STALL_MS); };
    x.open('PUT', url);
    if (type) x.setRequestHeader('Content-Type', type);
    x.upload.onprogress = (e) => { watch(); onBytes(e.loaded); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve(x.getResponseHeader('ETag') || '') : reject(Object.assign(new Error('Upload was rejected by storage.'), { status: x.status })));
    x.onerror = () => reject(new Error('The connection dropped during upload.'));
    x.onabort = () => reject(stalled ? new Error('The connection stopped during upload.') : new DOMException('Upload cancelled', 'AbortError'));
    x.onloadend = () => { clearTimeout(timer); signal?.removeEventListener('abort', abort); };
    signal?.addEventListener('abort', abort);
    if (signal?.aborted) return x.abort(), reject(new DOMException('Upload cancelled', 'AbortError'));
    watch();
    x.send(body);
  });
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Waits, but ends early when the connection returns or the upload is cancelled. */
const waitForNetwork = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve) => {
  const done = () => { clearTimeout(t); window.removeEventListener('online', done); signal?.removeEventListener('abort', done); resolve(); };
  const t = setTimeout(done, ms);
  window.addEventListener('online', done); signal?.addEventListener('abort', done);
});

type Resume = { mediaId: string; cdnUrl: string; part: number; total: number; done: Record<number, string>; at: number };
const resumeKey = (f: File) => `upload.${f.name}.${f.size}.${f.lastModified}`;

async function multipart(file: File, o: Opts, report: (sent: number) => void): Promise<Uploaded> {
  const key = resumeKey(file);
  let r = storage.json<Resume | null>(key, null);
  if (r && Date.now() - r.at > 20 * 3600_000) r = null;
  const urls = new Map<number, string>();
  if (!r) {
    const init = await api.media.initMultipart(file.type, file.size, partFor(file.size));
    r = { mediaId: init.mediaId, cdnUrl: init.cdnUrl, part: init.partSizeBytes, total: init.totalParts, done: {}, at: Date.now() };
    init.partUrls.forEach((p) => urls.set(p.partNumber, p.uploadUrl));
    storage.set(key, JSON.stringify(r));
  }
  const s = r;
  const resumed = Object.keys(s.done).length > 0;
  const slice = (n: number) => file.slice((n - 1) * s.part, Math.min(n * s.part, file.size));
  const live: Record<number, number> = {};
  Object.keys(s.done).forEach((n) => { live[+n] = slice(+n).size; });
  const tick = () => report(Object.values(live).reduce((a, b) => a + b, 0));
  tick();
  const todo = Array.from({ length: s.total }, (_, i) => i + 1).filter((n) => !s.done[n]);
  const stop = new AbortController();
  const signal = o.signal ? AbortSignal.any([o.signal, stop.signal]) : stop.signal;
  const worker = async () => {
    for (let n = todo.shift(); n; n = todo.shift()) {
      let refusals = 0; let lostAt = 0;
      for (let attempt = 0; ; attempt++) {
        try {
          const url = urls.get(n) ?? (await api.media.partUrl(s.mediaId, n)).uploadUrl;
          const eTag = await put(url, slice(n), null, (b) => { live[n!] = b; tick(); }, signal);
          if (!eTag) throw Object.assign(new Error('Storage did not confirm the chunk (missing ETag).'), { status: 500 });
          s.done[n] = eTag; storage.set(key, JSON.stringify(s));
          break;
        } catch (e) {
          live[n] = 0; tick(); urls.delete(n); // presigned URL may have expired: sign again
          if (signal.aborted) throw e;
          // An answer from the server counts as a failed try. No answer means no connection, so wait for it.
          if ((e as { status?: number }).status) { if (++refusals >= 5) throw e; }
          else { lostAt ||= Date.now(); if (Date.now() - lostAt > OFFLINE_LIMIT_MS) throw e; }
          await waitForNetwork(Math.min(15_000, 800 * 2 ** Math.min(attempt, 5)) * (0.7 + Math.random() * 0.6), signal);
          if (signal.aborted) throw new DOMException('Upload cancelled', 'AbortError');
        }
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(PARALLEL, todo.length) }, worker));
    const parts = Object.entries(s.done).map(([n, eTag]) => ({ partNumber: +n, eTag })).sort((x, y) => x.partNumber - y.partNumber);
    for (const since = Date.now(); ; ) {
      try {
        await api.media.completeMultipart(s.mediaId, parts);
        break;
      } catch (e) {
        // The first "complete" may have succeeded with its reply lost; the retry then gets a 404 for an upload that is fine.
        const m = await api.media.status(s.mediaId).catch(() => null);
        if (m?.media.status === 'processing' || m?.media.status === 'ready') break;
        // Every chunk is already there, so a dropped connection is worth waiting for.
        if ((e as { status?: number }).status || signal.aborted || Date.now() - since > OFFLINE_LIMIT_MS) throw e;
        await waitForNetwork(4000, signal);
      }
    }
    storage.remove(key);
    return { mediaId: s.mediaId, cdnUrl: s.cdnUrl };
  } catch (e) {
    stop.abort();
    const status = (e as { status?: number }).status;
    // A cancel or a dead session is final. Anything else keeps its finished chunks, so picking the same file resumes.
    if (o.signal?.aborted || status === 404) { storage.remove(key); void api.media.abortMultipart(s.mediaId).catch(() => {}); }
    // The saved session is gone on the server: start this file again from the beginning.
    if (resumed && status === 404 && !o.signal?.aborted) return multipart(file, o, report);
    throw e;
  }
}

/** Uploads straight to S3. Large videos are chunked, parallel, retried and resumable. Throws AbortError on cancel. */
export async function uploadFile(file: File, kind: 'image' | 'video', o: Opts = {}): Promise<Uploaded> {
  const bad = validateFile(file, kind);
  if (bad) throw new Error(bad);
  const t0 = performance.now();
  let base = -1;
  const report = (sent: number) => {
    if (base < 0) base = sent;
    const secs = (performance.now() - t0) / 1000;
    o.onState?.({ phase: 'uploading', progress: Math.min(0.99, sent / file.size), bytesPerSecond: secs > 1 ? (sent - base) / secs : undefined });
  };
  let out: Uploaded;
  if (kind === 'video' && file.size > MULTIPART_FROM) out = await multipart(file, o, report);
  else {
    for (let attempt = 0; ; attempt++) {
      try {
        const p = await api.media.presign(kind, file.type, file.size);
        await put(p.uploadUrl, file, file.type, report, o.signal);
        await api.media.complete(p.mediaId);
        out = { mediaId: p.mediaId, cdnUrl: p.cdnUrl };
        break;
      } catch (e) {
        const refused = e instanceof ApiError && e.status >= 400 && e.status < 500;
        if (o.signal?.aborted || refused || attempt >= 2) throw e;
        await wait(1000 * 2 ** attempt);
      }
    }
  }
  o.onState?.({ phase: 'processing', progress: 1 });
  return out;
}

/** Polls until transcoding (HLS + thumbnail) finishes. Publishing does not need to wait for this. */
export async function waitUntilReady(mediaId: string, signal?: AbortSignal, maxMs = 10 * 60_000) {
  for (let d = 1500, t = Date.now(); Date.now() - t < maxMs; d = Math.min(d * 1.4, 10_000)) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    const { media } = await api.media.status(mediaId);
    if (media.status === 'ready') return media;
    if (media.status === 'failed') throw new Error('This file could not be processed. Try exporting it again as MP4.');
    await wait(d);
  }
  throw new Error('Processing is taking longer than usual. Check back in a few minutes.');
}

/** Opens the system file picker. Resolves [] when dismissed. */
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = multiple;
    i.onchange = () => resolve(Array.from(i.files ?? []));
    i.addEventListener('cancel', () => resolve([]));
    i.click();
  });
}
export function videoMeta(file: File): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video'); const url = URL.createObjectURL(file);
    v.preload = 'metadata';
    v.onloadedmetadata = () => { resolve({ duration: v.duration, width: v.videoWidth, height: v.videoHeight }); URL.revokeObjectURL(url); };
    v.onerror = () => { reject(new Error('This video could not be read.')); URL.revokeObjectURL(url); };
    v.src = url;
  });
}
