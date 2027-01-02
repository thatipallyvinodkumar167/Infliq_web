import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { barStyle } from '@/shell/Backdrop';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AtSign, CalendarClock, EyeOff, Globe, Image as ImageIcon, Info, Lock, MapPin, MessageCircleOff, Music2, Plus, Share2, ShieldCheck, Trash2, Users, X } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import type { Visibility } from '@/api/types';
import { useAuth } from '@/auth/store';
import { duration } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { celebrate } from '@/ui/Motion';
import { Button, Card, Chip, Dialog, Empty, ErrorState, Field, IconButton, Page, postHref, Row, Skeleton, T, toast, Toggle } from '@/ui';
import { ACCEPT, pickFiles } from '@/upload/upload';
import { acceptFor, CATEGORIES, CONFIG, isKind, MAX_TAGS, parseTags, type Kind } from './config';
import { ProgressBar } from './parts';
import { AudioPicker, CommunityPicker, PeoplePicker } from './pickers';
import * as S from './session';
import { AddMore, DropZone, FileRow, FramePicker, Preview } from './Stage';

const ImageEditor = lazy(() => import('./ImageEditor'));
type Params = { type?: string; draft?: string; scheduled?: string; communityId?: string };

export default function StudioScreen() {
  const { type, draft, scheduled } = useLocalSearchParams<Params>(); const router = useRouter();
  const { status, me } = useAuth();
  if (!isKind(type)) return <Page title="Create"><Empty icon={ImageIcon} title="That is not something you can create" action={{ label: 'Create a post', onPress: () => router.replace('/create/post' as any) }} /></Page>;
  if (status === 'loading') return <Loading />;
  // Signed in but the profile request failed: say so and let them retry instead of showing a skeleton for ever.
  if (status === 'authed' && !me) return <NoProfile />;
  if (status === 'guest') return <Page title={CONFIG[type].title}><Empty icon={Lock} title="Log in to create" body="You need an account to share on INFLIQ." action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /></Page>;
  if (type === 'verified_voice' && !me!.isVerified) return <Page title="Verified voice"><Empty icon={ShieldCheck} title="Verified accounts only" body="Verified voice is for accounts we have confirmed, so readers know who is speaking." action={{ label: 'Apply for verification', onPress: () => router.push('/settings/verified' as any) }} /></Page>;
  const id = draft ?? scheduled;
  return id ? <OpenSaved key={id} kind={type} id={id} source={draft ? 'draft' : 'scheduled'} /> : <Studio key={type} kind={type} />;
}

function NoProfile() {
  const refresh = useAuth((s) => s.refreshMe); const [busy, setBusy] = useState(false);
  if (busy) return <Loading />;
  return <Page title="Create"><ErrorState error={new Error('Your profile could not be loaded, so you cannot create yet.')} onRetry={() => { setBusy(true); void refresh().finally(() => setBusy(false)); }} /></Page>;
}

function Loading() {
  const { isMobile } = useLayout();
  return <Page width={1080}><View aria-label="Loading" style={{ gap: 24 }}><Skeleton h={40} w={220} /><View style={{ flexDirection: isMobile ? 'column' : 'row', gap: 32 }}><View style={{ flex: isMobile ? undefined : 1 }}><Skeleton h={isMobile ? 260 : 480} r={24} /></View><View style={{ width: isMobile ? '100%' : 400, gap: 18 }}><Skeleton h={130} r={14} /><Skeleton h={48} r={14} /><Skeleton h={180} r={20} /></View></View></View></Page>;
}

/** Loads a draft or scheduled post into the studio, without silently replacing other unfinished work. */
function OpenSaved({ kind, id, source }: { kind: Kind; id: string; source: 'draft' | 'scheduled' }) {
  const s = S.useSession(kind); const router = useRouter();
  const open = (s.draftId ?? s.scheduledId) === id;
  const [conflict, setConflict] = useState(!open && s.dirty);
  const q = useQuery({
    queryKey: ['open-saved', source, id], enabled: !open && !conflict, gcTime: 0, staleTime: Infinity,
    queryFn: async () => {
      const list = source === 'draft' ? (await api.posts.drafts()).drafts : (await api.posts.scheduled()).posts;
      const p = list.find((x) => x.id === id);
      if (!p) throw new Error('This item is no longer here. It may have been published or deleted.');
      await S.openSaved(kind, p, source);
      return true;
    },
  });
  // Once open it stays mounted: publishing clears the session while the next page is still loading.
  const [shown, setShown] = useState(open);
  useEffect(() => { if (open) setShown(true); }, [open]);
  if (shown || open) return <Studio kind={kind} />;
  if (conflict) return (
    <Page title={CONFIG[kind].title}><Card style={{ gap: 12 }} pad={24}>
      <T size={18} weight="bold">You have unfinished work here</T><T tone="secondary">Opening this one discards what you were working on before.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><Button title="Keep working on it" onPress={() => router.replace(`/create/${kind}` as any)} /><Button title="Discard and open" variant="secondary" onPress={() => { S.reset(kind); setConflict(false); }} /></View>
    </Card></Page>
  );
  return q.isError ? <Page title={CONFIG[kind].title}><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page> : <Loading />;
}

const VIS: { key: Visibility; label: string; icon: typeof Globe; note: string }[] = [
  { key: 'public', label: 'Everyone', icon: Globe, note: 'Anyone on INFLIQ can see this.' }, { key: 'followers', label: 'Followers', icon: Users, note: 'Only people who follow you can see this.' }, { key: 'private', label: 'Only me', icon: Lock, note: 'Nobody else can see this.' },
];
type Busy = 'publish' | 'draft' | 'schedule' | null;

function Studio({ kind }: { kind: Kind }) {
  const { c } = useTheme(); const { isMobile, isDesktop } = useLayout(); const router = useRouter();
  const { communityId } = useLocalSearchParams<Params>();
  const cfg = CONFIG[kind]; const s = S.useSession(kind); const set = (p: Partial<S.Session>) => S.edit(kind, p);
  const [resumed, setResumed] = useState(() => s.dirty);
  const [index, setIndex] = useState(0); const [over, setOver] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'people' | 'audio' | 'community' | 'schedule' | null>(null);
  const [busy, setBusy] = useState<Busy>(null); const [error, setError] = useState(''); const [tried, setTried] = useState(false);
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const at = Math.min(index, Math.max(0, s.items.length - 1));
  const pct = S.uploadPct(s); const why = S.blocker(kind, s); const noDraft = S.draftBlocker(kind, s);

  // The message names one thing to fix, so it goes once that changes.
  useEffect(() => { setError(''); }, [why]);
  useEffect(() => { document.title = `${cfg.title} · INFLIQ`; }, [cfg.title]);
  // Opened from a community page with ?communityId=
  const joined = useQuery({ queryKey: ['communities', 'mine'], queryFn: api.communities.mine, enabled: !!communityId && !!cfg.community });
  useEffect(() => {
    const m = joined.data?.communities.find((x) => x.id === communityId);
    if (m && !S.getSession(kind).community) S.edit(kind, { community: { id: m.id, name: m.name } });
  }, [joined.data, communityId, kind]);

  const add = useCallback(async (files: File[]) => { (await S.addFiles(kind, files)).forEach((m) => toast.error(m)); }, [kind]);
  const pick = async () => add(await pickFiles(acceptFor(kind), cfg.max > 1));

  // Drop and paste work anywhere on the page. Without this a missed drop makes the browser open the file.
  useEffect(() => {
    let depth = 0;
    const has = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => { if (has(e)) { depth++; setOver(true); } };
    const out = (e: DragEvent) => { if (has(e) && --depth <= 0) { depth = 0; setOver(false); } };
    const hold = (e: DragEvent) => { if (has(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); void add(Array.from(e.dataTransfer!.files)); };
    const paste = (e: ClipboardEvent) => { const f = Array.from(e.clipboardData?.files ?? []); if (f.length) { e.preventDefault(); void add(f); } };
    window.addEventListener('dragenter', enter); window.addEventListener('dragleave', out); window.addEventListener('dragover', hold); window.addEventListener('drop', drop); window.addEventListener('paste', paste);
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragleave', out); window.removeEventListener('dragover', hold); window.removeEventListener('drop', drop); window.removeEventListener('paste', paste); };
  }, [add]);

  // Unsaved work: the browser asks on reload or close, we ask on in-app links, and the back button keeps the work for later.
  useEffect(() => {
    if (!s.dirty) return;
    const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.origin !== location.origin) return;
      e.preventDefault(); e.stopPropagation(); setLeave({ go: () => router.push((a.pathname + a.search) as any) });
    };
    window.addEventListener('beforeunload', unload); document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); };
  }, [s.dirty, router]);
  useEffect(() => () => {
    if (S.getSession(kind).dirty) toast.success('Your unfinished work is kept until you close this tab.', { label: 'Continue', run: () => router.push(`/create/${kind}` as any) });
    else S.reset(kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/' as any));
  const close = () => (s.dirty ? setLeave({ go: back }) : (S.reset(kind), back()));
  // On phones the message box can be off screen.
  const fail = (m: string) => { setError(m); if (isMobile) toast.error(m); };
  const run = async (b: Busy, f: () => Promise<void>) => {
    if (busy) return;
    setBusy(b); setError('');
    try { await f(); } catch (e) { fail(errorMessage(e)); setLeave(null); } finally { setBusy(null); }
  };
  const publish = () => {
    setTried(true);
    if (why) return fail(why);
    void run('publish', async () => {
      const processing = s.items.some((i) => i.phase === 'processing');
      const p = await S.publish(kind);
      S.reset(kind);
      celebrate('published');
      toast.success(`${cfg.done}.${processing ? ' The video is still processing and may take a few minutes to play smoothly.' : ''}`);
      if (!p.cleaned) toast.error('The saved copy could not be removed. Delete it from Drafts and scheduled.');
      const name = useAuth.getState().me?.username;
      router.replace((kind === 'story' && name ? `/stories/${name}` : postHref(p)) as any);
    });
  };
  const draft = (then: () => void) => run('draft', async () => {
    const clean = await S.saveDraft(kind); S.reset(kind);
    toast.success('Draft saved.'); if (!clean) toast.error('The older copy could not be removed. Delete it from Drafts.');
    then();
  });
  const schedule = (d: Date) => run('schedule', async () => {
    const clean = await S.schedule(kind, d); S.reset(kind);
    toast.success('Scheduled.'); if (!clean) toast.error('The older copy could not be removed. Delete it from Drafts and scheduled.');
    router.replace('/drafts?tab=scheduled' as any);
  });

  const editItem = s.items.find((i) => i.id === editing);
  const publishTitle = busy === 'publish' ? 'Sharing' : pct !== null ? `Uploading ${pct}%` : cfg.publish;
  const wide = !isMobile;

  return (
    <Page width={1080}>
      <View style={{ position: 'sticky' as any, top: 0, zIndex: 15, ...barStyle, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, marginTop: isMobile ? -12 : -20, marginBottom: 12 }}>
        <IconButton label="Close" bg={c.elevated} onPress={close} icon={<X size={20} color={c.text} />} />
        <T size={isMobile ? 19 : 24} weight="bold" role="heading" aria-level={1} style={{ flex: 1 }} numberOfLines={1}>{s.draftId ? 'Edit draft' : s.scheduledId ? 'Edit scheduled' : cfg.title}</T>
        <Button title={isMobile && pct === null && busy !== 'publish' ? 'Share' : publishTitle} size={isMobile ? 'sm' : 'md'} loading={busy === 'publish'} disabled={pct !== null || !!busy} onPress={publish} />
      </View>
      {pct !== null ? <View style={{ marginBottom: 16 }}><ProgressBar value={pct / 100} /></View> : null}
      {resumed ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.primarySoft, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 16 }}>
          <T size={14} style={{ flex: 1 }}>You are back where you left off.</T><Button title="Start over" size="sm" variant="ghost" onPress={() => { S.reset(kind); setResumed(false); setIndex(0); }} />
        </View>
      ) : null}

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: isDesktop ? 40 : 24, alignItems: wide ? 'flex-start' : 'stretch' }}>
        <View style={[{ gap: 14 }, wide ? { flex: 1, minWidth: 0, position: 'sticky' as any, top: 80 } : null]}>
          {cfg.max > 0 && !s.items.length ? <DropZone kind={kind} over={over} onPick={() => void pick()} /> : <Preview kind={kind} s={s} index={at} setIndex={setIndex} video={video} />}
          {s.items.length ? (
            <View style={{ gap: 8 }}>
              {s.items.map((i, n) => <FileRow key={i.id} kind={kind} item={i} index={n} count={s.items.length} selected={n === at} onSelect={() => setIndex(n)} onEdit={() => setEditing(i.id)} />)}
              <AddMore kind={kind} count={s.items.length} onPick={() => void pick()} />
              {over ? <T size={14} weight="semibold" tone="primary">Drop to add</T> : null}
            </View>
          ) : null}
          <Fit kind={kind} s={s} />
        </View>

        <View style={{ width: wide ? (isDesktop ? 420 : 340) : '100%', gap: 20 }}>
          {error ? <View role="alert" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: c.danger, padding: 14 }}><Info size={18} color={c.danger} /><T size={14} tone="danger" style={{ flex: 1 }}>{error}</T></View> : null}
          {kind === 'ghost_note' ? <Notice title="Posted anonymously" body="Your name, photo and profile are never shown with this note, and it disappears after 24 hours. Ghost notes are text only, because photos can give away who you are. INFLIQ can still act on reported notes." /> : null}
          {kind === 'story' ? <Notice title="Visible for 24 hours" body="After that your story moves to your private archive, where you can add it to a highlight." /> : null}

          {kind === 'vision' ? <Field label="Title" value={s.title} onChangeText={(title) => set({ title })} maxLength={200} placeholder="Enter a catchy title" error={tried && s.title.trim().length < 2 ? 'Add a title of at least 2 characters.' : null} hint={`${s.title.length}/200`} /> : null}
          <Caption kind={kind} s={s} set={set} />

          {cfg.category ? <View style={{ gap: 10 }}><T size={13} weight="medium" tone="secondary">Category</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CATEGORIES.map((x) => <Chip key={x} label={x} active={s.category === x} onPress={() => set({ category: s.category === x ? '' : x })} />)}</View></View> : null}
          {cfg.location ? <Field label="Location" icon={MapPin} value={s.location} onChangeText={(v) => set({ location: v })} maxLength={140} placeholder="City, country" /> : null}

          {cfg.people || cfg.audio || cfg.community ? (
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {cfg.community ? <Row icon={Users} title="Post to" value={s.community?.name ?? 'Your profile'} onPress={() => setDialog('community')} /> : null}
              {cfg.audio ? <Row icon={Music2} title="Music" body={s.track ? [s.track.title, s.track.artist].filter(Boolean).join(' · ') : 'Add a track'} onPress={() => setDialog('audio')} /> : null}
              {cfg.people ? <Row icon={AtSign} title="Tag people" body={s.people.length ? s.people.map((p) => `@${p.username}`).join(', ') : 'Who is in this?'} onPress={() => setDialog('people')} last /> : null}
            </Card>
          ) : null}

          {kind === 'vision' ? <VisionExtras s={s} set={set} tried={tried} video={video} /> : null}

          {cfg.visibility ? (
            <View style={{ gap: 10 }}>
              <T size={13} weight="medium" tone="secondary">Who can see this</T>
              <View role="radiogroup" aria-label="Who can see this" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{VIS.map((v) => <Chip key={v.key} label={v.label} active={s.visibility === v.key} onPress={() => set({ visibility: v.key })} icon={<v.icon size={15} color={s.visibility === v.key ? c.onPrimary : c.text} />} />)}</View>
              <T size={13} tone="secondary">{VIS.find((v) => v.key === s.visibility)?.note}</T>
            </View>
          ) : null}
          {cfg.pulse && s.visibility === 'public' && !s.community ? <Pulse s={s} set={set} /> : null}

          <View style={{ gap: 10 }}>
            <T size={13} weight="medium" tone="secondary">Advanced</T>
            <Card pad={0}>
              <Row icon={EyeOff} title="Hide like count" right={<Toggle label="Hide like count" value={s.hideLikes} onChange={(hideLikes) => set({ hideLikes })} />} />
              <Row icon={Share2} title="Hide share count" right={<Toggle label="Hide share count" value={s.hideShares} onChange={(hideShares) => set({ hideShares })} />} />
              <Row icon={MessageCircleOff} title="Turn off comments" right={<Toggle label="Turn off comments" value={s.commentsOff} onChange={(commentsOff) => set({ commentsOff })} />} last />
            </Card>
          </View>

          <View style={{ gap: 10 }}>
            <Button title={publishTitle} size="lg" full loading={busy === 'publish'} disabled={pct !== null || !!busy} onPress={publish} />
            {cfg.draft ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button title="Save draft" variant="secondary" style={{ flex: 1 }} loading={busy === 'draft'} disabled={!!noDraft || !!busy} onPress={() => void draft(() => router.replace('/drafts' as any))} />
                {cfg.schedule ? <Button title="Schedule" icon={CalendarClock} variant="secondary" style={{ flex: 1 }} disabled={pct !== null || !!busy} onPress={() => { setTried(true); if (why) fail(why); else if (s.community) fail('Posts to a community cannot be scheduled. Share it now, or post to your profile.'); else { setError(''); setDialog('schedule'); } }} /> : null}
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {dialog === 'people' ? <PeoplePicker value={s.people} onChange={(people) => set({ people })} onClose={() => setDialog(null)} /> : null}
      {dialog === 'audio' ? <AudioPicker value={s.track} onChange={(track) => set({ track })} onClose={() => setDialog(null)} /> : null}
      {dialog === 'community' ? <CommunityPicker value={s.community} onChange={(community) => set({ community })} onClose={() => setDialog(null)} /> : null}
      {dialog === 'schedule' ? <ScheduleDialog s={s} busy={busy === 'schedule'} error={error} onClose={() => setDialog(null)} onSave={(d) => void schedule(d)} /> : null}
      {editItem?.file ? <Suspense fallback={null}><ImageEditor file={editItem.file} value={editItem.edit} vertical={cfg.ratio < 1} onClose={() => setEditing(null)} onSave={(e) => { setEditing(null); S.applyEdit(kind, editItem.id, e); }} /></Suspense> : null}
      <Dialog open={!!leave} onClose={() => setLeave(null)} title="Leave without sharing?" width={400}>
        <T tone="secondary">{cfg.draft ? 'Save this as a draft to finish it later, or discard it.' : 'What you wrote will be lost.'}</T>
        {cfg.draft ? <Button title="Save draft" full loading={busy === 'draft'} disabled={!!noDraft || !!busy} onPress={() => { const go = leave?.go; void draft(() => go?.()); }} /> : null}
        {cfg.draft && noDraft ? <T size={13} tone="secondary">{noDraft}</T> : null}
        <Button title="Discard" variant="danger" full disabled={!!busy} onPress={() => { const go = leave?.go; S.reset(kind); setLeave(null); go?.(); }} />
        <Button title="Keep editing" variant="secondary" full onPress={() => setLeave(null)} />
      </Dialog>
    </Page>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  const { c } = useTheme();
  return <View style={{ gap: 4, padding: 16, borderRadius: 16, backgroundColor: c.primarySoft }}><T weight="semibold">{title}</T><T size={14}>{body}</T></View>;
}
/** Says so when a video will not fill its frame. */
function Fit({ kind, s }: { kind: Kind; s: S.Session }) {
  const i = s.items[0];
  if (!i?.width || !i.height || (kind !== 'short' && kind !== 'vision')) return null;
  const portrait = i.height > i.width;
  if (portrait === (kind === 'short')) return null;
  return <T size={13} tone="secondary">{kind === 'short' ? 'This video is landscape, so it will have bars above and below. Vertical video fills the screen.' : 'This video is vertical, so it will have bars at the sides. Vision looks best at 16:9.'}</T>;
}
function Caption({ kind, s, set }: { kind: Kind; s: S.Session; set: (p: Partial<S.Session>) => void }) {
  const cfg = CONFIG[kind]; const tags = parseTags(s.caption); const { c } = useTheme(); const left = cfg.captionMax - s.caption.length;
  return (
    <View style={{ gap: 8 }}>
      <Field label={cfg.captionLabel} multiline value={s.caption} onChangeText={(caption) => set({ caption })} maxLength={cfg.captionMax} placeholder={cfg.captionHint} style={{ minHeight: kind === 'ghost_note' ? 180 : 120 }} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tags.map((t) => <View key={t} style={{ backgroundColor: c.primarySoft, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 }}><T size={12.5} weight="medium" tone="primary">#{t}</T></View>)}</View>
        <T size={12.5} tone={left < 50 ? 'danger' : 'secondary'} aria-label={`${left} characters left`}>{s.caption.length.toLocaleString()}/{cfg.captionMax.toLocaleString()}</T>
      </View>
      {tags.length >= MAX_TAGS ? <T size={13} tone="secondary">Only the first {MAX_TAGS} hashtags count.</T> : null}
    </View>
  );
}
function Pulse({ s, set }: { s: S.Session; set: (p: Partial<S.Session>) => void }) {
  const [busy, setBusy] = useState(false);
  const locate = () => {
    if (!navigator.geolocation) return toast.error('This browser cannot share your location.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      // Two decimals is about 1 km: enough for a map pin, not enough to find a home.
      (p) => { setBusy(false); set({ geo: { lat: Math.round(p.coords.latitude * 100) / 100, lng: Math.round(p.coords.longitude * 100) / 100 } }); },
      () => { setBusy(false); toast.error('Your location is not available. Allow it in the browser and try again.'); }, { timeout: 10_000 });
  };
  return (
    <Card pad={0}>
      <Row icon={Globe} title="Show in Global Pulse" body="Share it with people discovering posts around the world" right={<Toggle label="Show in Global Pulse" value={s.pulse} onChange={(pulse) => set({ pulse, ...(pulse ? {} : { geo: null }) })} />} last={!s.pulse} />
      {s.pulse ? <Row icon={MapPin} title={s.geo ? 'Pinned to your area' : 'Pin to the map'} body="Uses your approximate area, within about 1 km" right={<Button size="sm" variant={s.geo ? 'secondary' : 'soft'} loading={busy} title={s.geo ? 'Remove' : 'Use my area'} onPress={() => (s.geo ? set({ geo: null }) : locate())} />} last /> : null}
    </Card>
  );
}
function VisionExtras({ s, set, tried, video }: { s: S.Session; set: (p: Partial<S.Session>) => void; tried: boolean; video: React.RefObject<HTMLVideoElement | null> }) {
  const { c } = useTheme(); const [framing, setFraming] = useState(false);
  const main = s.items[0]; const errs = S.chapterErrors(s); const t = s.thumb;
  const use = (f: File) => { const bad = S.setThumb('vision', f); if (bad) toast.error(bad); setFraming(false); };
  const chapter = (id: string, p: Partial<S.ChapterDraft>) => set({ chapters: s.chapters.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  return (<>
    <View style={{ gap: 10 }}>
      <T size={13} weight="medium" tone="secondary">Thumbnail</T>
      {t ? (
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <img src={t.url} alt="Custom thumbnail" style={{ width: 144, aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 12 }} />
          <View style={{ flex: 1, gap: 6 }}>
            <T size={13} tone={t.error ? 'danger' : 'secondary'}>{t.error ?? (S.isPending(t) ? `Uploading ${Math.floor(t.progress * 100)}%` : 'Ready')}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>{t.phase === 'failed' && t.file ? <Button title="Retry" size="sm" variant="soft" onPress={() => S.retry('vision', t.id)} /> : null}<Button title="Remove" size="sm" variant="secondary" onPress={() => S.setThumb('vision', null)} /></View>
          </View>
        </View>
      ) : <T size={14} tone="secondary">Choose your own, or we will take one from the video.</T>}
      {framing && main?.file ? <FramePicker item={main} onPick={use} onClose={() => setFraming(false)} /> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button title="Upload image" size="sm" variant="secondary" icon={ImageIcon} onPress={() => void pickFiles(ACCEPT.image).then(([f]) => f && use(f))} />
          {main?.file ? <Button title="Pick a frame" size="sm" variant="secondary" onPress={() => { video.current?.pause(); setFraming(true); }} /> : null}
        </View>
      )}
    </View>
    <View style={{ gap: 10 }}>
      <T size={13} weight="medium" tone="secondary">Chapters</T>
      {s.chapters.length ? null : <T size={14} tone="secondary">Help viewers jump to the part they want.</T>}
      {s.chapters.map((x, n) => (
        <View key={x.id} style={{ borderWidth: 1, borderColor: c.hairline, borderRadius: 16, padding: 12, gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ width: 92 }}><Field label="Starts at" value={x.time} onChangeText={(time) => chapter(x.id, { time })} placeholder="0:00" aria-label={`Chapter ${n + 1} start time`} /></View>
            <View style={{ flex: 1, minWidth: 0 }}><Field label={`Chapter ${n + 1}`} value={x.title} onChangeText={(title) => chapter(x.id, { title })} maxLength={120} placeholder="Chapter title" /></View>
            <IconButton label={`Remove chapter ${n + 1}`} onPress={() => set({ chapters: s.chapters.filter((y) => y.id !== x.id) })} icon={<Trash2 size={18} color={c.danger} />} />
          </View>
          {errs[x.id] && (tried || x.time) && (tried || x.title) ? <T size={13} tone="danger" role="alert">{errs[x.id]}</T> : null}
        </View>
      ))}
      {s.chapters.length < 50 ? <Button title={s.chapters.length ? 'Add chapter at the current time' : 'Add chapter'} size="sm" variant="secondary" icon={Plus} onPress={() => set({ chapters: [...s.chapters, { id: crypto.randomUUID(), title: '', time: s.chapters.length ? duration(video.current?.currentTime ?? 0) : '0:00' }] })} /> : null}
    </View>
  </>);
}

const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
function ScheduleDialog({ s, busy, error, onClose, onSave }: { s: S.Session; busy: boolean; error: string; onClose: () => void; onSave: (d: Date) => void }) {
  const { c, isDark } = useTheme();
  const [v, setV] = useState(() => { const d = new Date(Date.now() + 3600_000); d.setMinutes(0, 0, 0); return localInput(d.getTime() < Date.now() + 5 * 60_000 ? new Date(d.getTime() + 3600_000) : d); });
  const d = new Date(v); const bad = !v || Number.isNaN(d.getTime()) ? 'Choose a date and time.' : d.getTime() <= Date.now() + 60_000 ? 'Choose a time in the future.' : '';
  const lost = [s.hideLikes && 'hidden like count', s.hideShares && 'hidden share count', s.commentsOff && 'comments off', s.pulse && s.geo && 'map pin'].filter(Boolean).join(', ');
  return (
    <Dialog open onClose={onClose} title="Schedule" width={420} footer={<Button title="Schedule" size="lg" full disabled={!!bad} loading={busy} onPress={() => onSave(d)} />}>
      <View style={{ gap: 6 }}>
        <T size={13} weight="medium" tone="secondary">Date and time</T>
        <input type="datetime-local" aria-label="Date and time" aria-invalid={!!bad} value={v} min={localInput(new Date())} onChange={(e) => setV(e.target.value)} style={{ height: 48, borderRadius: 14, border: `1px solid ${bad ? c.danger : c.border}`, background: c.bg, color: c.text, padding: '0 14px', font: '15px DMSans_400Regular, sans-serif', colorScheme: isDark ? 'dark' : 'light', width: '100%', boxSizing: 'border-box' }} />
        <T size={13} tone={bad ? 'danger' : 'secondary'}>{bad || `Your time zone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`}</T>
      </View>
      {lost ? <T size={14} tone="secondary">Scheduled posts do not keep these settings: {lost}. You can change them after it is posted.</T> : null}
      {error ? <T size={14} tone="danger" role="alert">{error}</T> : null}
    </Dialog>
  );
}
