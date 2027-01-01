import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CloudUpload, Ghost, MapPin, Music2, Pencil, RotateCcw, Trash2, X } from 'lucide-react-native';
import { useAuth } from '@/auth/store';
import { bytes, duration } from '@/lib/format';
import { gradients, useLayout, useTheme } from '@/theme';
import { Avatar, Button, IconButton, T, Tap, VerifiedIcon } from '@/ui';
import { acceptFor, CONFIG, type Kind } from './config';
import { ProgressBar } from './parts';
import { cancelUpload, isPending, moveItem, patchItem, removeItem, retry, type Item, type Session } from './session';

export const ACCEPTS: Record<Kind, string> = {
  post: 'JPEG, PNG, WebP, MP4, MOV or WebM. Up to 10 files.', verified_voice: 'JPEG, PNG, WebP, MP4, MOV or WebM. Up to 10 files, optional.',
  short: 'MP4, MOV or WebM. Vertical 9:16, up to 3 minutes.', story: 'A photo, or a video up to 60 seconds. Vertical 9:16 looks best.',
  vision: 'MP4, MOV or WebM. Up to 4 GB and 4 hours.', ghost_note: '',
};

export function DropZone({ kind, over, onPick }: { kind: Kind; over: boolean; onPick: () => void }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const cfg = CONFIG[kind]; const tall = cfg.ratio < 1;
  const noun = cfg.images && cfg.video ? 'photos and videos' : 'a video';
  return (
    <Tap onPress={onPick} aria-label={`Choose ${noun} from your device`} hover={c.primarySoft} style={{ width: '100%', maxWidth: tall ? 380 : undefined, alignSelf: 'center', aspectRatio: isMobile ? undefined : tall ? 0.68 : cfg.ratio > 1 ? cfg.ratio : 1.12, minHeight: isMobile ? 260 : undefined, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: over ? c.primaryText : c.border, backgroundColor: over ? c.primarySoft : c.subtle, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 28 }}>
      <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><CloudUpload size={32} color={c.primaryText} strokeWidth={1.8} /></View>
      <T size={18} weight="bold" align="center">{over ? 'Drop to add' : isMobile ? `Add ${noun}` : `Drag ${noun} here`}</T>
      <T size={14} tone="secondary" align="center" style={{ maxWidth: 320 }}>{ACCEPTS[kind]}</T>
      <View style={{ marginTop: 6, height: 42, paddingHorizontal: 20, borderRadius: 10, backgroundColor: c.primary, justifyContent: 'center' }}><T weight="semibold" color="#fff">Choose from device</T></View>
      {isMobile ? null : <T size={13} tone="secondary">You can paste from the clipboard too</T>}
    </Tap>
  );
}

function Video({ kind, item, fit, refEl }: { kind: Kind; item: Item; fit: 'cover' | 'contain'; refEl: React.RefObject<HTMLVideoElement | null> }) {
  const [bad, setBad] = useState(false);
  if (bad) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}><T size={14} color="#fff" align="center">This browser cannot preview this video. It will still be converted so everyone can watch it.</T></View>;
  return <video ref={refEl} src={item.url} poster={item.file ? undefined : item.poster ?? undefined} controls playsInline preload="metadata" aria-label="Video preview" onError={() => setBad(true)}
    onLoadedMetadata={(e) => { const v = e.currentTarget; if (!item.duration && Number.isFinite(v.duration)) patchItem(kind, item.id, { duration: v.duration, width: v.videoWidth, height: v.videoHeight }); }}
    style={{ width: '100%', height: '100%', objectFit: fit, display: 'block' }} />;
}

/** How it will look once shared. */
export function Preview({ kind, s, index, setIndex, video }: { kind: Kind; s: Session; index: number; setIndex: (i: number) => void; video: React.RefObject<HTMLVideoElement | null> }) {
  const { c } = useTheme(); const me = useAuth((a) => a.me); const cfg = CONFIG[kind];
  const cur = s.items[Math.min(index, s.items.length - 1)];
  const tall = cfg.ratio < 1; const first = s.items[0];
  const own = first?.width && first.height ? first.width / first.height : 1;
  const ratio = tall || kind === 'vision' ? cfg.ratio : Math.min(1.91, Math.max(0.8, own));

  if (kind === 'ghost_note') return (
    <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, minHeight: 380, padding: 28, gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 44, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}><Ghost size={22} color="#fff" /></View>
        <View><T weight="bold" color="#fff">Ghost Note</T><T size={13} color="rgba(255,255,255,0.82)">Gone in 24 hours</T></View>
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}><T size={s.caption.length > 220 ? 17 : 24} weight="semibold" color={s.caption ? '#fff' : 'rgba(255,255,255,0.7)'} style={{ overflowWrap: 'anywhere' } as any}>{s.caption || 'Your note will appear here'}</T></View>
    </LinearGradient>
  );

  const step = (label: string, to: number, icon: React.ReactNode, side: 'left' | 'right') => <View style={{ position: 'absolute', top: '50%', marginTop: -20, [side]: 10 }}><IconButton label={label} bg="rgba(16,24,40,0.6)" onPress={() => setIndex(to)} icon={icon} /></View>;
  const media = cur ? (
    <View style={{ width: '100%', aspectRatio: ratio, backgroundColor: '#000', overflow: 'hidden', borderRadius: tall || kind === 'vision' ? 24 : 0 }}>
      {cur.kind === 'video' ? <Video key={cur.id} kind={kind} item={cur} refEl={video} fit={tall || kind === 'vision' ? 'contain' : 'cover'} />
        : <img src={cur.url} alt={s.caption || 'Photo preview'} style={{ width: '100%', height: '100%', objectFit: tall ? 'contain' : 'cover', display: 'block' }} />}
      {index > 0 ? step('Previous file', index - 1, <ChevronLeft size={20} color="#fff" />, 'left') : null}
      {index < s.items.length - 1 ? step('Next file', index + 1, <ChevronRight size={20} color="#fff" />, 'right') : null}
      {s.items.length > 1 ? <View style={{ position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(16,24,40,0.6)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}><T size={12} weight="semibold" color="#fff">{index + 1}/{s.items.length}</T></View> : null}
      {tall ? (
        <LinearGradient colors={['rgba(0,0,0,0.6)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: 16, gap: 8, pointerEvents: 'none' } as any}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Avatar user={me} size={30} /><T size={14} weight="semibold" color="#fff">{me?.username ?? ''}</T></View>
          {s.caption ? <T size={13.5} color="#fff" numberOfLines={3}>{s.caption}</T> : null}
          {s.track ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Music2 size={13} color="#fff" /><T size={12.5} color="#fff" numberOfLines={1}>{[s.track.title, s.track.artist].filter(Boolean).join(' · ')}</T></View> : null}
        </LinearGradient>
      ) : null}
    </View>
  ) : null;
  if (tall) return <View style={{ width: '100%', maxWidth: 380, alignSelf: 'center' }}>{media}</View>;
  if (kind === 'vision') return <View style={{ gap: 12 }}>{media}<T size={18} weight="bold" tone={s.title ? 'default' : 'secondary'} numberOfLines={2}>{s.title || 'Your title'}</T></View>;
  return (
    <View style={{ borderRadius: 20, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
        <Avatar user={me} size={38} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><T size={14} weight="semibold" numberOfLines={1}>{me?.username ?? ''}</T>{me?.isVerified ? <VerifiedIcon size={14} /> : null}</View>
          {s.location || s.community ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>{s.location ? <MapPin size={12} color={c.muted} /> : null}<T size={12.5} tone="secondary" numberOfLines={1}>{[s.location, s.community?.name].filter(Boolean).join(' · ')}</T></View> : null}
        </View>
      </View>
      {media}
      {s.caption || s.track ? (
        <View style={{ padding: 14, gap: 6 }}>
          {s.track ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Music2 size={13} color={c.muted} /><T size={12.5} tone="secondary" numberOfLines={1}>{[s.track.title, s.track.artist].filter(Boolean).join(' · ')}</T></View> : null}
          {s.caption ? <T size={cur ? 14.5 : 18} numberOfLines={cur ? 4 : 12} style={{ overflowWrap: 'anywhere' } as any}>{s.caption.split(/(#[\p{L}\p{M}\p{N}_]+)/u).map((t, i) => (i % 2 ? <T key={i} size={cur ? 14.5 : 18} tone="primary" weight="medium">{t}</T> : t))}</T> : null}
        </View>
      ) : null}
    </View>
  );
}

const PHASE: Record<Item['phase'], string> = { preparing: 'Preparing', queued: 'Waiting to upload', uploading: 'Uploading', processing: 'Uploaded. Processing continues after you share.', ready: 'Ready', failed: '' };
/** One uploading or uploaded file: progress, speed, order and actions. */
export function FileRow({ kind, item, index, count, selected, onSelect, onEdit }: { kind: Kind; item: Item; index: number; count: number; selected: boolean; onSelect: () => void; onEdit: () => void }) {
  const { c } = useTheme(); const busy = isPending(item); const n = count > 1 ? ` ${index + 1}` : ''; const noun = item.kind === 'video' ? 'video' : 'photo';
  const line = item.phase === 'uploading' ? [`${Math.floor(item.progress * 100)}%`, item.size ? `${bytes(item.progress * item.size)} of ${bytes(item.size)}` : '', item.bps ? `${bytes(item.bps)}/s` : ''].filter(Boolean).join(' · ') : item.error || [PHASE[item.phase], item.duration ? duration(item.duration) : ''].filter(Boolean).join(' · ');
  const act = (label: string, icon: React.ReactNode, onPress: () => void, disabled?: boolean) => <IconButton key={label} label={label} size={34} icon={icon} onPress={onPress} disabled={disabled} />;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: item.error ? c.danger : selected && count > 1 ? c.primaryText : c.hairline, padding: 8, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Tap aria-label={`Preview ${noun}${n}`} hover={false} onPress={onSelect} style={{ width: 52, height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: c.elevated }}>
          {item.kind === 'image' || item.poster ? <img src={item.kind === 'image' ? item.url : item.poster!} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <video src={item.url} muted playsInline preload="metadata" tabIndex={-1} aria-hidden style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </Tap>
        <View style={{ flex: 1, minWidth: 0 }}><T size={13.5} weight="medium" numberOfLines={1}>{item.name}</T><T size={12.5} tone={item.error ? 'danger' : 'secondary'} role={item.error ? 'alert' : undefined} numberOfLines={3}>{line}</T></View>
        <View style={{ flexDirection: 'row' }}>
          {count > 1 ? <View style={{ marginVertical: -4 }}><IconButton label={`Move ${noun}${n} earlier`} size={28} disabled={index === 0} onPress={() => moveItem(kind, item.id, -1)} icon={<ChevronUp size={17} color={c.text} />} /><IconButton label={`Move ${noun}${n} later`} size={28} disabled={index === count - 1} onPress={() => moveItem(kind, item.id, 1)} icon={<ChevronDown size={17} color={c.text} />} /></View> : null}
          {item.kind === 'image' && item.file ? act(`Edit photo${n}`, <Pencil size={17} color={c.text} />, onEdit) : null}
          {item.phase === 'failed' && item.file ? act(`Retry ${noun}${n}`, <RotateCcw size={17} color={c.text} />, () => retry(kind, item.id)) : null}
          {busy ? act(`Cancel upload of ${noun}${n}`, <X size={18} color={c.text} />, () => cancelUpload(kind, item.id)) : act(`Remove ${noun}${n}`, <Trash2 size={17} color={c.danger} />, () => removeItem(kind, item.id))}
        </View>
      </View>
      {busy ? <ProgressBar value={item.progress} /> : null}
    </View>
  );
}
export const AddMore = ({ kind, count, onPick }: { kind: Kind; count: number; onPick: () => void }) => {
  const cfg = CONFIG[kind];
  return count >= cfg.max && cfg.max > 1 ? null : <Button size="sm" variant="secondary" icon={CloudUpload} title={cfg.max > 1 ? `Add more (${count} of ${cfg.max})` : cfg.images ? 'Replace file' : 'Replace video'} onPress={onPick} />;
};
export { acceptFor };

/** Scrub through the picked video and keep one frame as a JPEG. */
export function FramePicker({ item, onPick, onClose }: { item: Item; onPick: (f: File) => void; onClose: () => void }) {
  const { c } = useTheme(); const v = useRef<HTMLVideoElement>(null); const [t, setT] = useState(0); const [ready, setReady] = useState(false); const [bad, setBad] = useState(false);
  useEffect(() => { if (v.current && ready) v.current.currentTime = t; }, [t, ready]);
  const take = () => {
    const el = v.current!; const cv = document.createElement('canvas'); const k = Math.min(1, 1280 / el.videoWidth);
    cv.width = Math.round(el.videoWidth * k); cv.height = Math.round(el.videoHeight * k);
    cv.getContext('2d')!.drawImage(el, 0, 0, cv.width, cv.height);
    cv.toBlob((b) => { if (b) onPick(new File([b], 'thumbnail.jpg', { type: 'image/jpeg' })); else setBad(true); }, 'image/jpeg', 0.9);
  };
  if (bad) return <View style={{ gap: 10 }}><T size={14} tone="secondary">This browser cannot read frames from this video. Upload an image instead.</T><Button title="Close" size="sm" variant="secondary" onPress={onClose} /></View>;
  return (
    <View style={{ gap: 10, padding: 12, borderRadius: 16, backgroundColor: c.subtle }}>
      <View style={{ aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' }}><video ref={v} src={item.url} muted playsInline preload="auto" aria-label="Frame preview" onLoadedData={() => setReady(true)} onError={() => setBad(true)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></View>
      <input type="range" aria-label="Position in the video" aria-valuetext={duration(t)} min={0} max={Math.max(0.1, (item.duration ?? 1) - 0.1)} step={0.1} value={t} onChange={(e) => setT(Number(e.target.value))} style={{ width: '100%', margin: 0, accentColor: c.primary }} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><T size={13} tone="secondary" style={{ flex: 1 }}>{duration(t)}</T><Button title="Cancel" size="sm" variant="secondary" onPress={onClose} /><Button title="Use this frame" size="sm" disabled={!ready} onPress={take} /></View>
    </View>
  );
}
