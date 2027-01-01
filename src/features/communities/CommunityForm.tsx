import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation } from '@tanstack/react-query';
import { ImagePlus, MapPin } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Community } from '@/api/types';
import { gradients, useTheme } from '@/theme';
import { Button, Chip, Dialog, Field, Img, T, Tap, Toggle, toast } from '@/ui';
import { ACCEPT, pickFiles, uploadFile, validateFile } from '@/upload/upload';
import { CATEGORIES } from './lib';

export type Shot = { url: string | null; preview: string | null; progress: number | null; error: string | null };
/** One uploaded picture with a local preview. Uploads on pick, so submitting is instant. */
export function useShot(initial?: string | null) {
  const [s, set] = useState<Shot>({ url: initial ?? null, preview: initial ?? null, progress: null, error: null });
  const ctl = useRef<AbortController | null>(null); const local = useRef<string | null>(null);
  useEffect(() => () => { ctl.current?.abort(); if (local.current) URL.revokeObjectURL(local.current); }, []);
  const pick = async () => {
    const [f] = await pickFiles(ACCEPT.image); if (!f) return;
    const bad = validateFile(f, 'image'); if (bad) return set((x) => ({ ...x, error: bad }));
    ctl.current?.abort(); const ac = new AbortController(); ctl.current = ac;
    if (local.current) URL.revokeObjectURL(local.current);
    const preview = URL.createObjectURL(f); local.current = preview; set({ url: null, preview, progress: 0, error: null });
    try { const up = await uploadFile(f, 'image', { signal: ac.signal, onState: (u) => { if (!ac.signal.aborted) set((x) => ({ ...x, progress: u.progress })); } }); if (!ac.signal.aborted) set({ url: up.cdnUrl, preview, progress: null, error: null }); }
    catch (e) { if (!ac.signal.aborted) set({ url: initial ?? null, preview: initial ?? null, progress: null, error: errorMessage(e) }); }
  };
  return { ...s, pick, busy: s.progress !== null };
}
export function CoverPicker({ shot, label, height = 140 }: { shot: ReturnType<typeof useShot>; label: string; height?: number }) {
  return (
    <View style={{ gap: 6 }}>
      <Tap onPress={() => void shot.pick()} aria-label={shot.preview ? `Change ${label}` : `Add ${label}`} hover={false} style={{ height, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {shot.preview ? <Img uri={shot.preview} alt={label} style={StyleSheet.absoluteFill} /> : <LinearGradient colors={gradients.hero} style={StyleSheet.absoluteFill} />}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: 'rgba(8,8,20,0.6)', borderRadius: 20, paddingHorizontal: 14, height: 36 }}><ImagePlus size={17} color="#fff" /><T size={13.5} weight="semibold" color="#fff">{shot.busy ? `Uploading ${Math.round((shot.progress ?? 0) * 100)}%` : shot.preview ? 'Change cover' : 'Add a cover'}</T></View>
      </Tap>
      {shot.error ? <T size={13} tone="danger" role="alert">{shot.error}</T> : null}
    </View>
  );
}

export default function CommunityForm({ onClose, community, onDone }: { onClose: () => void; community?: Community; onDone?: (c: Community) => void }) {
  const { c } = useTheme(); const edit = !!community;
  const [name, setName] = useState(community?.name ?? ''); const [description, setDescription] = useState(community?.description ?? ''); const [category, setCategory] = useState(community?.category || 'General');
  const [location, setLocation] = useState(community?.location ?? ''); const [isPrivate, setPrivate] = useState(community?.is_private ?? false); const [isNsfw, setNsfw] = useState(community?.is_nsfw ?? false);
  const cover = useShot(community?.coverUrl), icon = useShot(community?.iconUrl); const [tried, setTried] = useState(false);
  const nameError = name.trim().length < 2 ? 'Use at least 2 characters.' : null;
  const save = useMutation({
    mutationFn: () => {
      const b = { name: name.trim(), description: description.trim(), category, isPrivate, isNsfw, ...(cover.url ? { coverUrl: cover.url } : {}), ...(icon.url ? { iconUrl: icon.url } : {}), ...(location.trim() ? { location: location.trim() } : {}) };
      return edit ? api.communities.update(community.id, { ...b, location: location.trim() || null }) : api.communities.create(b);
    },
    onSuccess: ({ community: saved }) => { void queryClient.invalidateQueries({ queryKey: ['communities'] }); toast.success(edit ? 'Changes saved' : 'Community created'); onClose(); onDone?.(saved); },
  });
  const cats = CATEGORIES.includes(category) ? CATEGORIES : [category, ...CATEGORIES]; const busy = cover.busy || icon.busy;
  const submit = () => { setTried(true); if (!nameError && !busy) save.mutate(); };
  const toggle = (title: string, body: string, value: boolean, set: (v: boolean) => void) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><View style={{ flex: 1 }}><T weight="medium">{title}</T><T size={13} tone="secondary">{body}</T></View><Toggle label={title} value={value} onChange={set} /></View>;
  return (
    <Dialog open onClose={onClose} title={edit ? 'Edit community' : 'Create a community'} width={540} footer={<View style={{ gap: 10 }}>{save.isError ? <T size={13.5} tone="danger" role="alert">{errorMessage(save.error)}</T> : null}<Button title={edit ? 'Save changes' : 'Create community'} full size="lg" loading={save.isPending} disabled={busy} onPress={submit} /></View>}>
      <View>
        <CoverPicker shot={cover} label="cover photo" />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: -34, marginLeft: 16 }}>
          <Tap onPress={() => void icon.pick()} aria-label={icon.preview ? 'Change icon' : 'Add icon'} hover={c.elevated} style={{ width: 76, height: 76, borderRadius: 24, borderWidth: 4, borderColor: c.card, backgroundColor: c.elevated, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {icon.preview ? <Img uri={icon.preview} alt="Community icon" style={StyleSheet.absoluteFill} /> : <ImagePlus size={22} color={c.primaryText} />}
            {icon.busy ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,8,20,0.55)', alignItems: 'center', justifyContent: 'center' }]}><T size={12.5} weight="bold" color="#fff">{Math.round((icon.progress ?? 0) * 100)}%</T></View> : null}
          </Tap>
          <T size={13} tone={icon.error ? 'danger' : 'secondary'} style={{ paddingBottom: 6 }}>{icon.error ?? 'Community icon'}</T>
        </View>
      </View>
      <Field label="Name" value={name} onChangeText={setName} maxLength={120} placeholder="Hyderabad creators" error={tried ? nameError : null} />
      <Field label="Description" value={description} onChangeText={setDescription} maxLength={1000} multiline placeholder="What is this community about?" hint={`${description.length}/1000`} />
      <View style={{ gap: 8 }}><T size={13} weight="medium" tone="secondary">Category</T><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{cats.map((x) => <Chip key={x} label={x} active={x === category} onPress={() => setCategory(x)} />)}</ScrollView></View>
      <Field label="Location (optional)" icon={MapPin} value={location} onChangeText={setLocation} maxLength={120} placeholder="City or region" />
      {toggle('Private', 'People ask to join, and only members see posts.', isPrivate, setPrivate)}
      {toggle('18+ community', 'People confirm their age before they see content.', isNsfw, setNsfw)}
    </Dialog>
  );
}
