import { create } from 'zustand';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { AudioTrackRef, Chapter, Post, PostType, UserSummary, Visibility } from '@/api/types';
import { useAuth } from '@/auth/store';
import { storage } from '@/lib/storage';
import { isHeic, uploadFile, validateFile, videoMeta, waitUntilReady } from '@/upload/upload';
import { CONFIG, isKind, parseTags, parseTime, type Kind } from './config';
import { exportPhoto, NO_EDIT, type Edit } from './imageEdit';

export type Item = {
  id: string; kind: 'image' | 'video'; name: string; url: string; poster?: string | null;
  /** The picked file. Missing on media that came back with a draft, which cannot be edited again. */
  file?: File; edit: Edit; width?: number; height?: number; duration?: number | null;
  phase: 'preparing' | 'queued' | 'uploading' | 'processing' | 'ready' | 'failed';
  progress: number; bps?: number; size?: number; error?: string; mediaId?: string;
};
export type ChapterDraft = { id: string; title: string; time: string };
export type Session = {
  items: Item[]; thumb: Item | null; title: string; caption: string; location: string; category: string; people: UserSummary[];
  track: AudioTrackRef | null; visibility: Visibility; hideLikes: boolean; hideShares: boolean; commentsOff: boolean;
  pulse: boolean; geo: { lat: number; lng: number } | null; community: { id: string; name: string } | null; chapters: ChapterDraft[];
  draftId?: string; scheduledId?: string; dirty: boolean;
};
const BLANK: Session = {
  items: [], thumb: null, title: '', caption: '', location: '', category: '', people: [], track: null, visibility: 'public',
  hideLikes: false, hideShares: false, commentsOff: false, pulse: false, geo: null, community: null, chapters: [], dirty: false,
};

/** One unfinished item per type, kept outside React so uploads and text survive a trip to another page. */
const useStore = create<{ s: Partial<Record<Kind, Session>> }>(() => ({ s: {} }));
export const useSession = (k: Kind) => useStore((st) => st.s[k] ?? BLANK);
export const getSession = (k: Kind) => useStore.getState().s[k] ?? BLANK;
const put = (k: Kind, n: Session | undefined) => useStore.setState((st) => ({ s: { ...st.s, [k]: n } }));
export const edit = (k: Kind, p: Partial<Session>) => put(k, { ...getSession(k), ...p, dirty: true });

/** Patches one file (or the thumbnail) without marking the work as edited. */
export function patchItem(k: Kind, id: string, p: Partial<Item>) {
  const s = useStore.getState().s[k];
  if (!s) return;
  const f = (i: Item) => (i.id === id ? { ...i, ...p } : i);
  put(k, { ...s, items: s.items.map(f), thumb: s.thumb && f(s.thumb) });
}
const findItem = (k: Kind, id: string) => { const s = getSession(k); return s.items.find((i) => i.id === id) ?? (s.thumb?.id === id ? s.thumb : undefined); };

// ---------- uploads ----------
const jobs = new Map<string, AbortController>();
const queue: { k: Kind; id: string; ac: AbortController }[] = [];
let running = 0;
const pump = () => {
  while (running < 3 && queue.length) {
    const j = queue.shift()!;
    if (j.ac.signal.aborted) continue;
    running++;
    void run(j.k, j.id, j.ac).finally(() => { running--; pump(); });
  }
};
function start(k: Kind, id: string) {
  jobs.get(id)?.abort();
  const ac = new AbortController(); jobs.set(id, ac);
  patchItem(k, id, { phase: 'queued', progress: 0, bps: undefined, error: undefined, mediaId: undefined });
  queue.push({ k, id, ac }); pump();
}
async function run(k: Kind, id: string, ac: AbortController) {
  const it = findItem(k, id);
  if (!it?.file) return;
  const set = (p: Partial<Item>) => { if (!ac.signal.aborted) patchItem(k, id, p); };
  try {
    let file = it.file;
    if (it.kind === 'image') {
      set({ phase: 'preparing' });
      const out = await exportPhoto(it.file, it.edit);
      if (ac.signal.aborted) return;
      file = out.file;
      const old = findItem(k, id)?.url;
      set({ url: URL.createObjectURL(file), width: out.width, height: out.height, size: file.size });
      if (old) URL.revokeObjectURL(old);
    }
    set({ phase: 'uploading' });
    let last = -1;
    const { mediaId } = await uploadFile(file, it.kind, {
      signal: ac.signal,
      onState: (u) => { const pct = Math.floor(u.progress * 100); if (u.phase === 'uploading' && pct !== last) { last = pct; set({ progress: u.progress, bps: u.bytesPerSecond }); } },
    });
    set({ mediaId, progress: 1, bps: undefined, phase: it.kind === 'video' ? 'processing' : 'ready' });
    if (it.kind === 'video') void watch(k, id, mediaId, ac);
  } catch (e) {
    if (!ac.signal.aborted) patchItem(k, id, { phase: 'failed', bps: undefined, error: errorMessage(e) });
  }
}
/** Publishing does not wait for this. It only catches a video the server cannot read, before it is shared. */
async function watch(k: Kind, id: string, mediaId: string, ac: AbortController) {
  try {
    const m = await waitUntilReady(mediaId, ac.signal);
    if (!ac.signal.aborted) patchItem(k, id, { phase: 'ready', poster: m.thumbnail_url });
  } catch {
    if (ac.signal.aborted) return;
    const m = await api.media.status(mediaId).catch(() => null);
    if (m?.media.status === 'failed' && !ac.signal.aborted) patchItem(k, id, { phase: 'failed', mediaId: undefined, error: 'This video could not be processed. Export it again as MP4 and add it again.' });
  }
}
export const retry = (k: Kind, id: string) => start(k, id);
export function cancelUpload(k: Kind, id: string) {
  jobs.get(id)?.abort();
  patchItem(k, id, { phase: 'failed', bps: undefined, error: 'Upload cancelled.' });
}
function release(i: Item) {
  jobs.get(i.id)?.abort(); jobs.delete(i.id);
  if (i.url.startsWith('blob:')) URL.revokeObjectURL(i.url);
}
export function removeItem(k: Kind, id: string) {
  const s = getSession(k); const i = s.items.find((x) => x.id === id);
  if (i) release(i);
  edit(k, { items: s.items.filter((x) => x.id !== id) });
}
export function moveItem(k: Kind, id: string, by: -1 | 1) {
  const items = [...getSession(k).items]; const a = items.findIndex((x) => x.id === id), b = a + by;
  if (a < 0 || b < 0 || b >= items.length) return;
  [items[a], items[b]] = [items[b], items[a]]; edit(k, { items });
}
export function applyEdit(k: Kind, id: string, e: Edit) { patchItem(k, id, { edit: e }); edit(k, {}); start(k, id); }

const newItem = (file: File, kind: Item['kind']): Item => ({ id: crypto.randomUUID(), kind, name: file.name, file, url: URL.createObjectURL(file), edit: NO_EDIT, phase: 'queued', progress: 0, size: file.size });

/** Adds files and starts uploading at once. Returns what could not be added, in words for the person. */
export async function addFiles(k: Kind, files: File[]): Promise<string[]> {
  const cfg = CONFIG[k]; const bad = new Set<string>();
  for (const f of files) {
    const kind: Item['kind'] | null = isHeic(f) || f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : null;
    if (!kind) { bad.add(`${f.name} is not a photo or video.`); continue; }
    if (kind === 'image' ? !cfg.images : !cfg.video) { bad.add(cfg.max ? 'Choose a video for this format.' : 'Ghost notes are text only.'); continue; }
    const problem = validateFile(f, kind);
    if (problem) { bad.add(problem); continue; }
    let meta: { duration: number; width: number; height: number } | null = null;
    // A codec this browser cannot play (HEVC in Chrome) is still fine to upload: the server converts it.
    if (kind === 'video') meta = await videoMeta(f).catch(() => null);
    const secs = meta && Number.isFinite(meta.duration) ? meta.duration : null;
    if (secs && Math.round(secs) > cfg.maxSeconds) { bad.add(cfg.tooLong); continue; }
    const s = getSession(k);
    if (s.items.length >= cfg.max && cfg.max > 1) { bad.add(`You can add up to ${cfg.max} photos and videos.`); break; }
    const item: Item = { ...newItem(f, kind), duration: secs, width: meta?.width, height: meta?.height };
    if (cfg.max === 1) s.items.forEach(release);
    edit(k, { items: cfg.max === 1 ? [item] : [...s.items, item] });
    start(k, item.id);
  }
  return [...bad];
}
export function setThumb(k: Kind, file: File | null): string | null {
  const problem = file && validateFile(file, 'image');
  if (problem) return problem;
  const old = getSession(k).thumb;
  if (old) release(old);
  const thumb = file ? newItem(file, 'image') : null;
  edit(k, { thumb });
  if (thumb) start(k, thumb.id);
  return null;
}
export function reset(k: Kind) {
  const s = useStore.getState().s[k];
  if (s) { s.items.forEach(release); if (s.thumb) release(s.thumb); }
  put(k, undefined);
}
// Unfinished work belongs to one account.
useAuth.subscribe((n, p) => { if (p.me && n.me?.id !== p.me.id) (Object.keys(useStore.getState().s) as Kind[]).forEach(reset); });

// ---------- validation ----------
const files = (s: Session) => [...s.items, ...(s.thumb ? [s.thumb] : [])];
export const isPending = (i: Item) => i.phase === 'preparing' || i.phase === 'queued' || i.phase === 'uploading';
export function uploadPct(s: Session): number | null {
  const f = files(s);
  if (!f.some(isPending)) return null;
  const total = f.reduce((a, i) => a + (i.size || 1), 0);
  return Math.floor((f.reduce((a, i) => a + (i.size || 1) * i.progress, 0) / total) * 100);
}
/** Why the chapters cannot be saved, by chapter id. */
export function chapterErrors(s: Session): Record<string, string> {
  const out: Record<string, string> = {}; const seen = new Set<number>(); const len = s.items[0]?.duration;
  for (const c of s.chapters) {
    const t = parseTime(c.time);
    if (!c.title.trim()) out[c.id] = 'Name this chapter.';
    else if (t === null) out[c.id] = 'Use a time such as 1:30.';
    else if (len && t >= len) out[c.id] = 'This is after the video ends.';
    else if (seen.has(t)) out[c.id] = 'Another chapter starts at this time.';
    if (t !== null) seen.add(t);
  }
  return out;
}
/** What still has to be done before this can be published. null when it is ready. */
export function blocker(k: Kind, s: Session): string | null {
  if (files(s).some((i) => i.phase === 'failed')) return 'Retry or remove the file that did not upload.';
  if (files(s).some(isPending)) return 'Your files are still uploading.';
  if (s.caption.length > CONFIG[k].captionMax) return `Shorten the ${CONFIG[k].captionLabel.toLowerCase()}.`;
  if (k === 'short' && !s.items.length) return 'Add a video to share a short.';
  if (k === 'story' && !s.items.length) return 'Add a photo or video to share a story.';
  if (k === 'vision') {
    if (!s.items.length) return 'Add a video.';
    if (s.title.trim().length < 2) return 'Add a title of at least 2 characters.';
    if (Object.keys(chapterErrors(s)).length) return 'Fix the chapters marked below.';
  }
  if (k === 'ghost_note' && !s.caption.trim()) return 'Write your note first.';
  if (!s.items.length && !s.caption.trim()) return 'Add a photo, a video or some text.';
  return null;
}

// ---------- saving ----------
const seconds = (s: Session) => { const v = s.items.length === 1 && s.items[0].kind === 'video' ? s.items[0].duration : null; return v ? Math.max(1, Math.round(v)) : undefined; };
const chaptersOf = (s: Session): Chapter[] => s.chapters.map((c) => ({ title: c.title.trim(), startSeconds: parseTime(c.time) ?? 0 })).sort((a, b) => a.startSeconds - b.startSeconds);

function payload(k: Kind, s: Session): Record<string, unknown> & { type: PostType } {
  const text = { type: k, caption: s.caption.trim(), hashtags: parseTags(s.caption), hideLikeCount: s.hideLikes, hideShareCount: s.hideShares, commentsDisabled: s.commentsOff };
  // Nothing that could point back to the author goes with a ghost note.
  if (k === 'ghost_note') return { ...text, feedChannel: 'ghost_note', isAnonymous: true, visibility: 'public' };
  const pulse = k === 'post' && s.pulse && s.visibility === 'public' && !s.community;
  const t = s.track;
  return {
    ...text, feedChannel: k === 'verified_voice' ? 'verified' : pulse ? 'global_pulse' : 'general', title: s.title.trim(), category: s.category, location: s.location.trim(), visibility: s.visibility,
    mediaIds: s.items.flatMap((i) => i.mediaId ?? []), taggedUserIds: s.people.map((p) => p.id), ...(seconds(s) ? { durationSeconds: seconds(s) } : {}),
    ...(s.location.trim() ? { city: s.location.split(',')[0].trim().slice(0, 120) } : {}), ...(pulse && s.geo ? s.geo : {}), ...(s.community ? { communityId: s.community.id } : {}),
    ...(t ? { audioTrack: { ...(t.id ? { id: t.id } : {}), ...(t.title ? { title: t.title } : {}), ...(t.artist ? { artist: t.artist } : {}), ...(t.audio_url ? { audio_url: t.audio_url } : {}), startSeconds: t.startSeconds ?? 0, ...(t.endSeconds ? { endSeconds: t.endSeconds } : {}) } } : {}),
  };
}

/** Settings the draft and schedule endpoints drop. Kept on this device so they return when the draft is opened here. */
type Extras = Pick<Session, 'hideLikes' | 'hideShares' | 'commentsOff' | 'pulse' | 'geo' | 'community' | 'chapters'> & { duration?: number | null; thumb?: { mediaId: string } };
const extrasKey = (id: string) => `draft.${id}`;
const keepExtras = (id: string | undefined, s: Session) => {
  if (!id) return;
  const { hideLikes, hideShares, commentsOff, pulse, geo, community, chapters } = s;
  const x: Extras = { hideLikes, hideShares, commentsOff, pulse, geo, community, chapters, duration: s.items[0]?.duration, ...(s.thumb?.mediaId ? { thumb: { mediaId: s.thumb.mediaId } } : {}) };
  storage.set(extrasKey(id), JSON.stringify(x));
};

export async function removeSaved(kind: 'draft' | 'scheduled', id: string) {
  await (kind === 'draft' ? api.posts.deleteDraft(id) : api.posts.unschedule(id));
  storage.remove(extrasKey(id));
}
/** The new copy is saved first, so a failure here leaves a duplicate and never loses work. */
async function dropSource(s: Session): Promise<boolean> {
  const kind = s.draftId ? 'draft' : 'scheduled'; const id = s.draftId ?? s.scheduledId;
  try { if (id) await removeSaved(kind, id); return true; } catch { return false; } finally { void queryClient.invalidateQueries({ queryKey: ['drafts'] }); void queryClient.invalidateQueries({ queryKey: ['scheduled'] }); }
}

/**
 * Always creates a fresh post, even from a draft. PATCH /posts/drafts/:id {publish} skips the 24 hour expiry, the
 * anonymous flag and the follower fan-out, so a ghost note published that way would carry its author's name.
 */
async function send(k: Kind, s: Session): Promise<{ id: string; type: Kind; cleaned: boolean }> {
  let id: string;
  if (k === 'vision') {
    const body = { ...payload(k, s), title: s.title.trim(), description: s.caption.trim(), mediaId: s.items[0].mediaId!, thumbnailMediaId: s.thumb?.mediaId, chapters: chaptersOf(s), durationSeconds: seconds(s), visibility: s.visibility };
    id = (await api.vision.publish(body)).video.id;
  } else id = (await api.posts.create(payload(k, s))).post.id;
  const cleaned = await dropSource(s);
  for (const key of ['feed', 'stories', 'vision', 'user', 'communities', 'hashtags', 'posts', 'profile']) void queryClient.invalidateQueries({ queryKey: [key] });
  return { id, type: k, cleaned };
}
export const publish = (k: Kind) => send(k, getSession(k));

export async function saveDraft(k: Kind) {
  const s = getSession(k);
  const { draft } = await api.posts.saveDraft(payload(k, s));
  keepExtras(draft?.id, s);
  return dropSource(s);
}
export async function schedule(k: Kind, at: Date) {
  const s = getSession(k);
  const { post } = await api.posts.schedule({ ...payload(k, s), scheduledFor: at.toISOString() });
  keepExtras(post?.id, s);
  return dropSource(s);
}

// ---------- drafts back into the studio ----------
type Saved = Post & { tagged_user_ids?: string[] };
async function fromSaved(p: Saved, source: 'draft' | 'scheduled'): Promise<Session> {
  const x = storage.json<Partial<Extras>>(extrasKey(p.id), {});
  const [people, cover] = await Promise.all([
    Promise.all((p.tagged_user_ids ?? []).map((id) => api.users.byId(id).then((r) => r.user as UserSummary, () => null))),
    x.thumb ? api.media.status(x.thumb.mediaId).then((r) => r.media, () => null) : null,
  ]);
  const item = (m: { id: string; kind: 'image' | 'video'; cdn_url: string; thumbnail_url: string | null; status: string }, duration?: number | null): Item => ({
    id: m.id, kind: m.kind, name: m.kind === 'video' ? 'Video' : 'Photo', url: m.cdn_url, poster: m.thumbnail_url, edit: NO_EDIT, progress: 1, mediaId: m.id, duration,
    ...(m.status === 'failed' ? { phase: 'failed' as const, error: 'This file could not be processed. Remove it and add it again.' } : { phase: m.status === 'ready' ? 'ready' as const : 'processing' as const }),
  });
  return {
    ...BLANK, title: p.title ?? '', caption: p.caption ?? '', location: p.location ?? '', category: p.category ?? '', visibility: p.visibility, track: p.audio_track,
    hideLikes: !!x.hideLikes, hideShares: !!x.hideShares, commentsOff: !!x.commentsOff, pulse: !!x.pulse, geo: x.geo ?? null, community: x.community ?? null, chapters: x.chapters ?? [],
    people: people.filter((u): u is UserSummary => !!u), items: (p.media ?? []).map((m) => item(m, x.duration)), thumb: cover ? item(cover) : null, [source === 'draft' ? 'draftId' : 'scheduledId']: p.id,
  };
}
export async function openSaved(k: Kind, p: Saved, source: 'draft' | 'scheduled') { const n = await fromSaved(p, source); reset(k); put(k, n); }
export async function publishSaved(p: Saved, source: 'draft' | 'scheduled') {
  if (!isKind(p.type)) throw new Error('This draft cannot be published from the web.');
  const s = await fromSaved(p, source);
  const why = blocker(p.type, s);
  if (why) throw new Error(why);
  return send(p.type, s);
}
export function draftBlocker(k: Kind, s: Session): string | null {
  if (files(s).some((i) => i.phase === 'failed')) return 'Retry or remove the file that did not upload.';
  if (files(s).some(isPending)) return 'Your files are still uploading.';
  if (s.caption.length > 2200) return 'Drafts keep up to 2,200 characters. Shorten the text first.';
  if (k === 'story' && !s.items.length) return 'Add a photo or video before saving this story.';
  if (!s.items.length && !s.caption.trim() && !s.title.trim()) return 'Add something to save first.';
  return null;
}
