import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Check, Music2, Pause, Play, Search, SearchX, Users } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import type { AudioTrack, AudioTrackRef, UserSummary } from '@/api/types';
import { duration, plural } from '@/lib/format';
import { useTheme } from '@/theme';
import { Avatar, Button, Dialog, Empty, ErrorState, Field, IconButton, Img, Skeleton, T, Tap, toast, VerifiedIcon } from '@/ui';
import { MAX_PEOPLE } from './config';
import { Slider, useDebounced } from './parts';

const Rows = () => <View style={{ gap: 14 }}>{[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Skeleton w={44} h={44} r={14} /><View style={{ flex: 1, gap: 7 }}><Skeleton w="45%" /><Skeleton w="30%" h={11} /></View></View>)}</View>;
const Mark = ({ on }: { on: boolean }) => { const { c } = useTheme(); return <View style={{ width: 24, height: 24, borderRadius: 24, borderWidth: on ? 0 : 1.5, borderColor: c.border, backgroundColor: on ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Check size={15} color="#fff" strokeWidth={3} /> : null}</View>; };
const rowStyle = { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, marginHorizontal: -8, borderRadius: 14 } as const;

export function PeoplePicker({ value, onChange, onClose }: { value: UserSummary[]; onChange: (u: UserSummary[]) => void; onClose: () => void }) {
  const [q, setQ] = useState(''); const term = useDebounced(q.trim());
  const r = useQuery({ queryKey: ['user-search', term], queryFn: ({ signal }) => api.users.search(term, signal), enabled: term.length > 0 });
  const list = term ? r.data?.users ?? [] : value;
  const toggle = (u: UserSummary) => {
    if (value.some((x) => x.id === u.id)) return onChange(value.filter((x) => x.id !== u.id));
    if (value.length >= MAX_PEOPLE) return toast.error(`You can tag up to ${MAX_PEOPLE} people.`);
    onChange([...value, u]);
  };
  return (
    <Dialog open onClose={onClose} title="Tag people" footer={<Button title={value.length ? `Done, ${plural(value.length, 'person', 'people')} tagged` : 'Done'} full onPress={onClose} />}>
      <Field label="Search people" icon={Search} placeholder="Name or username" value={q} onChangeText={setQ} autoFocus autoCapitalize="none" />
      <View style={{ minHeight: 260, gap: 2 }}>
        {term && r.isPending ? <Rows /> : term && r.isError ? <ErrorState error={r.error} onRetry={() => void r.refetch()} />
          : term && !list.length ? <Empty icon={SearchX} title="No one found" body="Check the spelling, or try their username." />
          : !list.length ? <Empty icon={Users} title="Who is in this?" body="Search for people to tag. They can see they were tagged." />
          : list.map((u) => {
            const on = value.some((x) => x.id === u.id);
            return (
              <Tap key={u.id} role="checkbox" aria-checked={on} aria-label={`Tag ${u.username}`} onPress={() => toggle(u)} style={rowStyle}>
                <Avatar user={u} size={44} />
                <View style={{ flex: 1, minWidth: 0 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T size={14} weight="semibold" numberOfLines={1}>{u.username}</T>{u.isVerified ? <VerifiedIcon size={14} /> : null}</View><T size={13} tone="secondary" numberOfLines={1}>{u.name}</T></View>
                <Mark on={on} />
              </Tap>
            );
          })}
      </View>
    </Dialog>
  );
}

export function AudioPicker({ value, onChange, onClose }: { value: AudioTrackRef | null; onChange: (t: AudioTrackRef | null) => void; onClose: () => void }) {
  const { c } = useTheme();
  const [q, setQ] = useState(''); const term = useDebounced(q.trim());
  const r = useQuery({ queryKey: ['tracks', term], queryFn: () => (term ? api.media.tracks(term) : api.media.trendingTracks()) });
  const [pick, setPick] = useState<AudioTrackRef | null>(value);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const stop = () => { audio.current?.pause(); setPlaying(null); };
  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);
  const play = (id: string, url: string, from = 0) => {
    if (playing === id) return stop();
    const a = (audio.current ??= new Audio()); a.pause();
    document.querySelectorAll('video').forEach((v) => v.pause());
    a.src = url; a.currentTime = from; a.onended = () => setPlaying(null);
    setPlaying(id);
    a.play().catch((e: Error) => { if (e.name === 'AbortError') return; setPlaying(null); toast.error('This track could not be played. Try another one.'); });
  };
  const choose = (t: AudioTrack) => setPick(pick?.id === t.id ? null : { id: t.id, title: t.title, artist: t.artist, audio_url: t.audio_url, startSeconds: 0, endSeconds: t.duration_seconds || null });
  const tracks = r.data?.tracks ?? []; const len = pick?.endSeconds ?? 0;
  return (
    <Dialog open onClose={onClose} title="Add music" footer={
      <View style={{ gap: 14 }}>
        {pick && len > 5 ? <Slider label={`Start "${pick.title}" at`} min={0} max={len - 5} step={1} value={pick.startSeconds ?? 0} format={duration} onChange={(startSeconds) => { stop(); setPick({ ...pick, startSeconds }); }} /> : null}
        <Button title={pick ? 'Use this track' : value ? 'Remove music' : 'Done'} full onPress={() => { onChange(pick); onClose(); }} />
      </View>}>
      <Field label="Search music" icon={Search} placeholder="Song or artist" value={q} onChangeText={setQ} />
      <T size={13} weight="semibold" tone="secondary">{term ? 'Results' : 'Trending now'}</T>
      <View style={{ minHeight: 260, gap: 2 }}>
        {r.isPending ? <Rows /> : r.isError ? <ErrorState error={r.error} onRetry={() => void r.refetch()} />
          : !tracks.length ? <Empty icon={Music2} title={term ? 'No tracks found' : 'No music yet'} body={term ? 'Try another song or artist.' : 'Trending tracks will show up here.'} />
          : tracks.map((t) => {
            const on = pick?.id === t.id;
            return (
              <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <IconButton label={playing === t.id ? `Pause ${t.title}` : `Play ${t.title}`} size={44} bg={c.primarySoft} onPress={() => play(t.id, t.audio_url, on ? pick?.startSeconds ?? 0 : 0)} icon={playing === t.id ? <Pause size={18} color={c.primaryText} fill={c.primaryText} /> : <Play size={18} color={c.primaryText} fill={c.primaryText} />} />
                <Tap role="radio" aria-checked={on} aria-label={`Use ${t.title} by ${t.artist}`} onPress={() => choose(t)} style={[rowStyle, { flex: 1, minWidth: 0, marginHorizontal: 0 }]}>
                  {t.cover_url ? <Img uri={t.cover_url} alt="" style={{ width: 40, height: 40, borderRadius: 10 }} /> : null}
                  <View style={{ flex: 1, minWidth: 0 }}><T size={14} weight="semibold" numberOfLines={1}>{t.title}</T><T size={13} tone="secondary" numberOfLines={1}>{[t.artist, duration(t.duration_seconds)].filter(Boolean).join(' · ')}</T></View>
                  <Mark on={on} />
                </Tap>
              </View>
            );
          })}
      </View>
    </Dialog>
  );
}

export function CommunityPicker({ value, onChange, onClose }: { value: { id: string; name: string } | null; onChange: (v: { id: string; name: string } | null) => void; onClose: () => void }) {
  const { c } = useTheme();
  const r = useQuery({ queryKey: ['communities', 'mine'], queryFn: api.communities.mine });
  const row = (id: string | null, name: string, icon: string | null) => {
    const on = (value?.id ?? null) === id;
    return (
      <Tap key={id ?? 'profile'} role="radio" aria-checked={on} aria-label={`Post to ${name}`} onPress={() => { onChange(id ? { id, name } : null); onClose(); }} style={rowStyle}>
        {icon ? <Img uri={icon} alt="" style={{ width: 44, height: 44, borderRadius: 14 }} /> : <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Users size={20} color={c.primaryText} /></View>}
        <T weight="medium" style={{ flex: 1 }} numberOfLines={1}>{name}</T><Mark on={on} />
      </Tap>
    );
  };
  return (
    <Dialog open onClose={onClose} title="Post to">
      {row(null, 'Your profile', null)}
      {r.isPending ? <Rows /> : r.isError ? <ErrorState error={r.error} onRetry={() => void r.refetch()} />
        : r.data.communities.length ? r.data.communities.map((m) => row(m.id, m.name, m.iconUrl)) : <T size={14} tone="secondary">Communities you join will show up here.</T>}
    </Dialog>
  );
}
