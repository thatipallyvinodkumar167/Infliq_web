import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, CircleDashed, CirclePlus, Eye, MoreHorizontal, Pause, Play, Send, SendHorizontal, Volume2, VolumeX, X } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { patchPost } from '@/api/query';
import type { Story } from '@/api/types';
import { usePostActions } from '@/api/usePostActions';
import { useAuth, useGate } from '@/auth/store';
import { linkTo, recordView, stillOf, useOpened } from '@/features/feed/lib';
import { RichText } from '@/features/feed/RichText';
import { plural, timeAgo } from '@/lib/format';
import { DarkZone, font, gradients, useLayout, useTheme } from '@/theme';
import { Avatar, Empty, ErrorState, BurstOnLike, FingerHeartIcon, IconButton, Img, LikePop, mediaThumb, Spinner, T, Tap, toast, Username } from '@/ui';
import { AvatarLink } from '@/features/feed/AvatarLink';
import { FollowButton, useStats } from '@/ui/FollowButton';
import { useSound, VideoPlayer, type VideoHandle } from '@/video/VideoPlayer';
import { useStories, type StoryGroup } from './useStories';

const PeopleDialog = lazy(() => import('@/features/feed/PeopleDialog'));
const PostMenu = lazy(() => import('@/features/feed/PostMenu').then((m) => ({ default: m.PostMenu })));
const HighlightDialog = lazy(() => import('./HighlightDialog'));
const IMAGE_MS = 5000;
const glass = 'rgba(12,12,24,0.5)';

export default function StoryScreen() { return <DarkZone><Stage /></DarkZone>; }

function Stage() {
  const { username, story } = useLocalSearchParams<{ username: string; story?: string }>();
  const router = useRouter(); const { isMobile, width, height } = useLayout(); const status = useAuth((s) => s.status);
  const { groups, isPending, isError, error, refetch } = useStories();
  // The server reorders by "seen", so the running order is fixed when the viewer opens.
  const order = useRef<string[]>([]);
  for (const g of groups) if (!order.current.includes(g.user.username)) order.current.push(g.user.username);
  const list = order.current.map((u) => groups.find((g) => g.user.username === u)).filter(Boolean) as StoryGroup[];
  const at = list.findIndex((g) => g.user.username.toLowerCase() === String(username).toLowerCase());
  const group = list[at];
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/' as any)), [router]);
  const go = (d: number) => { const g = list[at + d]; if (g) router.setParams({ username: g.user.username, story: undefined } as any); else if (d > 0) close(); };
  useEffect(() => { document.title = `${username}'s story · INFLIQ`; }, [username]);
  // The page behind must not scroll while the stage is up.
  useEffect(() => { const b = document.body.style; const was = b.overflow; b.overflow = 'hidden'; return () => { b.overflow = was; }; }, []);
  useEffect(() => { if (group) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [group, close]);

  const fh = isMobile ? height : Math.min(height - 40, 940); const fw = isMobile ? width : (fh * 9) / 16;
  const pw = fw * 0.42; const side = (width - 76 - fw) / 2;
  const n = isMobile ? 0 : Math.max(0, Math.min(2, Math.floor((side - 76) / (pw + 26))));
  const base = { height: '100dvh' as any, backgroundColor: '#07080F', overflow: 'hidden', justifyContent: 'center' } as const;

  if (!group) return (
    <View role="main" style={base}>
      <View style={{ position: 'absolute', top: 16, right: 16 }}><IconButton label="Close" onPress={close} bg={glass} icon={<X size={22} color="#fff" />} /></View>
      {isPending ? <Spinner /> : isError ? <ErrorState error={error} onRetry={() => { void refetch(); }} />
        : status === 'guest' ? <Empty icon={CircleDashed} title="Log in to watch stories" body="Stories last 24 hours and are shared with followers." action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} />
          : <Empty icon={CircleDashed} title="No active stories" body={`@${username} has nothing in their story right now. Stories disappear after 24 hours.`} action={{ label: 'View profile', onPress: () => router.replace(`/u/${username}` as any) }} />}
    </View>
  );
  const previews = (from: number, dir: -1 | 1) => Array.from({ length: n }, (_, i) => list[from + dir * i]).filter(Boolean).map((g) => <Preview key={g.user.id} group={g} w={pw} onPress={() => router.setParams({ username: g.user.username, story: undefined } as any)} />);
  return (
    <View role="main" style={base}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {!isMobile ? <View style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 26, paddingRight: 76 }}>{previews(at - 1, -1)}</View> : null}
        <Player key={group.user.id} group={group} start={story} w={fw} h={fh} framed={!isMobile} onNextGroup={() => go(1)} onPrevGroup={() => go(-1)} hasPrevGroup={at > 0} hasNextGroup={at < list.length - 1} onClose={close} />
        {!isMobile ? <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 26, paddingLeft: 76 }}>{previews(at + 1, 1)}</View> : null}
      </View>
      {!isMobile ? <View style={{ position: 'absolute', top: 16, right: 16 }}><IconButton label="Close" size={44} onPress={close} bg={glass} icon={<X size={22} color="#fff" />} /></View> : null}
    </View>
  );
}

function Preview({ group, w, onPress }: { group: StoryGroup; w: number; onPress: () => void }) {
  const s = group.items.find((x) => !x.hasSeen) ?? group.items[0]; const thumb = mediaThumb(s);
  return (
    <Tap onPress={onPress} hover={false} aria-label={`Watch ${group.user.username}'s story`} style={{ width: w, height: (w * 16) / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: '#171C30', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      {thumb ? <Img uri={thumb} alt="" style={StyleSheet.absoluteFill} /> : <LinearGradient colors={gradients.brand} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(7,8,15,0.58)' }]} />
      <Avatar user={group.user} size={52} ring={group.unseen ? 'unseen' : 'seen'} />
      <T size={14} weight="semibold" color="#fff" numberOfLines={1} style={{ maxWidth: w - 20 }}>{group.user.username}</T>
      <T size={12.5} color="#D5D7DE">{timeAgo(s.created_at)}</T>
    </Tap>
  );
}

type PlayerProps = { group: StoryGroup; start?: string; w: number; h: number; framed: boolean; onNextGroup: () => void; onPrevGroup: () => void; hasPrevGroup: boolean; hasNextGroup: boolean; onClose: () => void };
function Player({ group, start, w, h, framed, onNextGroup, onPrevGroup, hasPrevGroup, hasNextGroup, onClose }: PlayerProps) {
  const { c } = useTheme(); const items = group.items; const act = usePostActions(); const { muted, toggle } = useSound();
  const [idx, setIdx] = useState(() => { const s = start ? items.findIndex((x) => x.id === start) : -1; return s >= 0 ? s : Math.max(0, items.findIndex((x) => !x.hasSeen)); });
  const i = Math.min(idx, items.length - 1); const cur = items[i]; const after = items[i + 1];
  const [stopped, setStopped] = useState(false); const [held, setHeld] = useState(false); const [typing, setTyping] = useState(false); const [hidden, setHidden] = useState(() => document.hidden);
  const [sheet, setSheet] = useState<'viewers' | 'menu' | 'highlight' | null>(null); const [ready, setReady] = useState<Record<string, boolean>>({}); const [broken, setBroken] = useState<Record<string, boolean>>({});
  const sheets = { viewers: useOpened(sheet === 'viewers'), menu: useOpened(sheet === 'menu'), highlight: useOpened(sheet === 'highlight') };
  const paused = stopped || held || typing || hidden || !!sheet;
  const media = cur.media?.[0]; const isVideo = media?.kind === 'video' && !broken[cur.id]; const loaded = !media || !!ready[cur.id] || !!broken[cur.id];
  const bar = useRef<HTMLDivElement>(null); const elapsed = useRef(0); const video = useRef<VideoHandle>(null);

  const next = () => (i < items.length - 1 ? setIdx(i + 1) : onNextGroup());
  const prev = () => { if (i > 0) setIdx(i - 1); else if (hasPrevGroup) onPrevGroup(); else { elapsed.current = 0; video.current?.seek(0); } };
  const nextRef = useRef(next); nextRef.current = next;

  useEffect(() => { elapsed.current = 0; if (bar.current) bar.current.style.transform = 'scaleX(0)'; }, [cur.id]);
  useEffect(() => { const v = () => setHidden(document.hidden); document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  // One clock for both kinds: photos count time, videos report their own position.
  useEffect(() => {
    if (paused || !loaded) return;
    let raf = 0; let last = performance.now(); let done = false;
    const tick = (t: number) => {
      let p: number;
      if (isVideo) { const el = video.current?.el; p = el && el.duration > 0 && Number.isFinite(el.duration) ? el.currentTime / el.duration : 0; }
      else { elapsed.current += Math.min(250, t - last); p = elapsed.current / IMAGE_MS; if (p >= 1 && !done) { done = true; nextRef.current(); return; } }
      last = t;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, p)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, loaded, isVideo, cur.id]);

  useEffect(() => {
    if (!loaded || group.own || cur.isOwn) return;
    recordView(cur.id, () => patchPost(cur.id, () => ({ hasSeen: true } as Partial<Story>)));
  }, [loaded, cur.id, cur.isOwn, group.own]);

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const t = e.target as HTMLElement;
    if (sheet || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA)$/.test(t.tagName)) { if (e.key === 'Escape') t.blur(); return; }
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') prev();
    else if (e.key === ' ' && !t.closest('a,button,[role="button"],[role="link"]')) { e.preventDefault(); setStopped((s) => !s); }
    else if (e.key === 'm') toggle();
  };
  useEffect(() => { const k = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);

  // Quick tap: left third goes back, the rest goes on. Hold pauses. Swipe sideways changes person, swipe down closes.
  const down = useRef<{ x: number; y: number; t: number; hold: ReturnType<typeof setTimeout> } | null>(null);
  const release = (e: React.PointerEvent<HTMLDivElement>, cancelled?: boolean) => {
    const d = down.current; down.current = null;
    if (!d) return;
    clearTimeout(d.hold); setHeld(false);
    if (cancelled) return;
    const dx = e.clientX - d.x; const dy = e.clientY - d.y;
    if (dy > 90 && dy > Math.abs(dx)) return onClose();
    if (Math.abs(dx) > 60) { if (dx < 0) onNextGroup(); else if (hasPrevGroup) onPrevGroup(); return; }
    if (Math.abs(dy) > 24 || performance.now() - d.t > 260) return;
    if (typing) { (document.activeElement as HTMLElement | null)?.blur(); return; }
    const r = e.currentTarget.getBoundingClientRect();
    if ((e.clientX - r.left) / r.width < 0.33) prev(); else next();
  };
  const removed = () => { setSheet(null); if (items.length <= 1) { if (hasNextGroup) onNextGroup(); else onClose(); } else if (i === items.length - 1) setIdx(i - 1); };
  const arrow = (side: 'left' | 'right', label: string, onPress: () => void) => <View style={{ position: 'absolute', top: h / 2 - 22, [side]: -60 } as any}><IconButton size={44} bg="rgba(255,255,255,0.12)" label={label} onPress={onPress} icon={side === 'left' ? <ChevronLeft size={22} color="#fff" /> : <ChevronRight size={22} color="#fff" />} /></View>;

  return (
    <View style={{ width: w, height: h }}>
      <View style={{ flex: 1, borderRadius: framed ? 22 : 0, overflow: 'hidden', backgroundColor: '#000' }}>
        {[cur, after].filter(Boolean).map((s) => <Media key={s.id} story={s} current={s === cur} play={s === cur && !paused} handle={s === cur ? video : undefined} broken={!!broken[s.id]}
          onReady={() => setReady((r) => (r[s.id] ? r : { ...r, [s.id]: true }))} onBroken={() => setBroken((r) => ({ ...r, [s.id]: true }))} onEnded={() => { if (s === cur) nextRef.current(); }} />)}
        {!loaded ? <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', pointerEvents: 'none' }]}><Spinner /></View> : null}
        <div aria-hidden style={{ position: 'absolute', inset: 0, touchAction: 'none', cursor: 'pointer', userSelect: 'none' }} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); down.current = { x: e.clientX, y: e.clientY, t: performance.now(), hold: setTimeout(() => setHeld(true), 200) }; }} onPointerUp={(e) => release(e)} onPointerCancel={(e) => release(e, true)} />

        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: 12, paddingTop: 'max(12px, env(safe-area-inset-top))' as any, paddingBottom: 34, gap: 12, pointerEvents: 'box-none', opacity: held ? 0 : 1, transitionProperty: 'opacity', transitionDuration: '160ms', backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,.6), rgba(0,0,0,0))' } as any}>
          <View role="progressbar" aria-label={`Story ${i + 1} of ${items.length}`} aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={i + 1} style={{ flexDirection: 'row', gap: 4 }}>
            {items.map((s, k) => <div key={s.id} style={{ flex: 1, height: 3, borderRadius: 3, background: 'rgba(255,255,255,.36)', overflow: 'hidden' }}><div ref={k === i ? bar : undefined} key={k === i ? 'now' : 'rest'} style={{ height: '100%', background: '#fff', borderRadius: 3, transformOrigin: 'left', transform: `scaleX(${k < i ? 1 : 0})` }} /></div>)}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <AvatarLink user={group.user} size={36} />
            <Username user={group.user} size={14.5} color="#fff" /><T size={13} color="rgba(255,255,255,.8)">{timeAgo(cur.created_at)}</T>
            {group.own ? null : <FollowState key={group.user.id} userId={group.user.id} username={group.user.username} />}
            <View style={{ flex: 1 }} />
            {isVideo ? <IconButton size={36} label={muted ? 'Turn sound on' : 'Turn sound off'} onPress={toggle} icon={muted ? <VolumeX size={19} color="#fff" /> : <Volume2 size={19} color="#fff" />} /> : null}
            <IconButton size={36} label={stopped ? 'Play' : 'Pause'} onPress={() => setStopped(!stopped)} icon={stopped ? <Play size={19} color="#fff" fill="#fff" /> : <Pause size={19} color="#fff" fill="#fff" />} />
            <IconButton size={36} label="Story options" onPress={() => setSheet('menu')} icon={<MoreHorizontal size={20} color="#fff" />} />
            {framed ? null : <IconButton size={36} label="Close" onPress={onClose} icon={<X size={22} color="#fff" />} />}
          </View>
        </View>

        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14, paddingTop: 44, paddingBottom: 'max(14px, env(safe-area-inset-bottom))' as any, gap: 12, pointerEvents: 'box-none', opacity: held ? 0 : 1, transitionProperty: 'opacity', transitionDuration: '160ms', backgroundImage: 'linear-gradient(0deg, rgba(0,0,0,.66), rgba(0,0,0,0))' } as any}>
          {cur.caption && media ? <RichText text={cur.caption} color="#fff" accent="#EAFF00" size={15} clamp={140} /> : null}
          {group.own ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Tap onPress={() => setSheet('viewers')} hover="rgba(255,255,255,0.24)" style={pill}><Eye size={18} color="#fff" /><T size={14} weight="semibold" color="#fff">{plural(cur.viewersCount ?? 0, 'viewer')}</T></Tap>
              <Tap onPress={() => setSheet('highlight')} hover="rgba(255,255,255,0.24)" style={pill}><CirclePlus size={18} color="#fff" /><T size={14} weight="semibold" color="#fff">Highlight</T></Tap>
            </View>
          ) : <ReplyBar key={cur.id} story={cur} onFocus={setTyping} onLike={() => act.toggleLike(cur)} onShare={() => { void act.share(cur, linkTo(cur)); }} />}
        </View>
        <BurstOnLike key={`burst-${cur.id}`} on={!!cur.isLiked} size={98} />
      </View>
      {framed ? <>{i > 0 || hasPrevGroup ? arrow('left', 'Previous story', prev) : null}{arrow('right', i < items.length - 1 || hasNextGroup ? 'Next story' : 'Finish', next)}</> : null}
      <Suspense fallback={null}>
        {sheets.viewers ? <PeopleDialog open={sheet === 'viewers'} onClose={() => setSheet(null)} title="Viewers" icon={Eye} queryKey={['story-viewers', cur.id]} load={() => api.posts.viewers(cur.id).then((r) => r.viewers)} emptyTitle="No viewers yet" emptyBody="People who watch this story will appear here." /> : null}
        {sheets.highlight ? <HighlightDialog story={cur} open={sheet === 'highlight'} onClose={() => setSheet(null)} /> : null}
        {sheets.menu ? <PostMenu post={cur} open={sheet === 'menu'} onClose={() => setSheet(null)} onDeleted={removed} /> : null}
      </Suspense>
      <View aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}><T size={10} color={c.text}>{`${group.user.username}, story ${i + 1} of ${items.length}${stopped ? ', paused' : ''}`}</T></View>
    </View>
  );
}
const pill = { flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, paddingHorizontal: 16, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.16)' } as const;

function Media({ story, current, play, handle, broken, onReady, onBroken, onEnded }: { story: Story; current: boolean; play: boolean; handle?: React.Ref<VideoHandle>; broken: boolean; onReady: () => void; onBroken: () => void; onEnded: () => void }) {
  const m = story.media?.[0]; const [ratio, setRatio] = useState(9 / 16);
  const wrap: React.CSSProperties = { position: 'absolute', inset: 0, opacity: current ? 1 : 0, zIndex: 0, pointerEvents: 'none' };
  if (!m) return <div style={wrap} aria-hidden={!current}><LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, height: '100%', justifyContent: 'center', padding: 34 }}><T size={story.caption.length > 120 ? 21 : 29} weight="bold" color="#fff" align="center">{story.caption || story.title}</T></LinearGradient></div>;
  if (broken) return <div style={wrap} aria-hidden={!current}><View style={{ height: '100%', justifyContent: 'center', padding: 30 }}><T color="#fff" align="center">This story could not be loaded.</T></View></div>;
  const whole = ratio > 0.7; const still = stillOf(m);
  return (
    <div style={wrap} aria-hidden={!current}>
      {whole && still ? <img src={still} alt="" aria-hidden draggable={false} style={{ position: 'absolute', inset: '-10%', width: '120%', height: '120%', objectFit: 'cover', filter: 'blur(34px) brightness(.5)' }} /> : null}
      <div style={{ position: 'absolute', inset: 0 }}>
        {m.kind === 'video'
          ? <VideoPlayer ref={handle} hls={m.hls_url} src={m.cdn_url} poster={m.thumbnail_url} active={play} preload fit={whole ? 'contain' : 'cover'} label={story.caption || 'Story video'} onRatio={(r) => { setRatio(r); onReady(); }} onEnded={onEnded} onError={onBroken} />
          : <img src={m.cdn_url || m.thumbnail_url || ''} alt={story.caption || 'Story photo'} draggable={false} onLoad={(e) => { setRatio(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight)); onReady(); }} onError={onBroken} style={{ width: '100%', height: '100%', objectFit: whole ? 'contain' : 'cover' }} />}
      </div>
    </div>
  );
}

/** "Following" is a label here, not a button: an unfollow dialog could outlive the story it was opened from. */
function FollowState({ userId, username }: { userId: string; username: string }) {
  const authed = useAuth((s) => s.status === 'authed'); const { data } = useStats(authed ? userId : null);
  if (!authed || !data) return null;
  return data.isFollowing ? <View style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,.7)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 }}><T size={12} weight="semibold" color="#fff">Following</T></View> : <FollowButton userId={userId} username={username} />;
}

function ReplyBar({ story, onFocus, onLike, onShare }: { story: Story; onFocus: (f: boolean) => void; onLike: () => void; onShare: () => void }) {
  const { c } = useTheme(); const gate = useGate(); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const input = useRef<any>(null);
  useEffect(() => () => onFocus(false), [onFocus]);
  const send = () => {
    const body = text.trim();
    if (!body || busy) return;
    gate('reply to stories', () => {
      setBusy(true);
      api.engage.storyComment(story.id, body).then(() => { setText(''); input.current?.blur(); toast.success('Reply sent'); }).catch((e) => toast.error(errorMessage(e))).finally(() => setBusy(false));
    });
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {story.commentsDisabled ? <T size={13.5} color="rgba(255,255,255,.8)" style={{ flex: 1 }}>Replies are turned off</T> : (
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', height: 46, borderRadius: 46, borderWidth: 1, borderColor: 'rgba(255,255,255,.65)', backgroundColor: 'rgba(0,0,0,.24)', paddingLeft: 18, paddingRight: 5 }}>
          <TextInput ref={input} value={text} onChangeText={setText} maxLength={1000} aria-label="Reply to this story" placeholder={`Reply to ${story.author?.username ?? 'story'}`} placeholderTextColor="rgba(255,255,255,.78)" onFocus={() => onFocus(true)} onBlur={() => onFocus(false)} onSubmitEditing={send} submitBehavior="submit"
            style={{ flex: 1, minWidth: 0, height: 44, color: '#fff', fontFamily: font.regular, fontSize: 15, outlineStyle: 'none' } as any} />
          {text.trim() ? <IconButton size={36} label="Send reply" bg={c.primary} disabled={busy} onPress={send} icon={<SendHorizontal size={17} color="#fff" />} /> : null}
        </View>
      )}
      <IconButton size={42} label={story.isLiked ? 'Unlike story' : 'Like story'} onPress={onLike} icon={<LikePop on={!!story.isLiked}><FingerHeartIcon size={25} color={story.isLiked ? c.like : '#fff'} /></LikePop>} />
      <IconButton size={42} label="Share story" onPress={onShare} icon={<Send size={22} color="#fff" />} />
    </View>
  );
}
