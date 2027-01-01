import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { AtSign, Check, Link2, MapPin, UserRound } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { ApiError, errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Me } from '@/api/types';
import { useAuth } from '@/auth/store';
import { useTheme } from '@/theme';
import { ACCEPT, pickFiles, uploadFile, validateFile } from '@/upload/upload';
import { Avatar, Button, Card, Chip, Confirm, Empty, ErrorState, Field, Page, Skeleton, Spinner, T, toast } from '@/ui';
import { safeUrl, useDebounced } from './lib';

const AvatarCropper = lazy(() => import('./AvatarCropper'));
const BIO_MAX = 500;
const GENDERS = [['female', 'Female'], ['male', 'Male'], ['non_binary', 'Non-binary'], ['other', 'Other'], ['prefer_not_to_say', 'Prefer not to say']] as const;

/** Applies a saved profile everywhere it is shown. */
function applyMe(user: Partial<Me>) {
  const { me } = useAuth.getState();
  if (me) useAuth.setState({ me: { ...me, ...user } });
  void queryClient.invalidateQueries({ queryKey: ['user'] });
  void queryClient.invalidateQueries({ queryKey: ['feed'] });
}

export default function EditProfileScreen() {
  const { me, status } = useAuth(); const router = useRouter(); const refreshMe = useAuth((s) => s.refreshMe);
  if (status === 'guest') return <Page title="Edit profile"><Empty icon={UserRound} title="Log in to edit your profile" action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /></Page>;
  if (status === 'loading') return <Page title="Edit profile" width={620}><View style={{ gap: 18 }}><View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}><Skeleton w={84} h={84} r={84} /><Skeleton w={160} /></View>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={48} r={14} />)}</View></Page>;
  if (!me) return <Page title="Edit profile"><ErrorState error={new Error('Your profile could not be loaded.')} onRetry={() => void refreshMe()} /></Page>;
  return <Form key={me.id} me={me} />;
}

type Values = { name: string; username: string; bio: string; website: string; location: string; gender: string | null };
const from = (m: Me): Values => ({ name: m.name ?? '', username: m.username, bio: m.bio ?? '', website: m.website ?? '', location: m.location ?? '', gender: m.gender ?? null });

function usernameProblem(u: string): string | null {
  if (u.length < 3) return 'Use at least 3 characters.';
  if (u.length > 40) return 'Use 40 characters or fewer.';
  if (!/^[a-zA-Z0-9._]+$/.test(u)) return 'Use only letters, numbers, dots and underscores.';
  if (!/[a-zA-Z]/.test(u)) return 'Include at least one letter.';
  if (u.startsWith('.') || u.endsWith('.') || u.includes('..')) return 'Dots cannot be first, last or next to each other.';
  return null;
}
/** Adds https:// when the scheme was left out. Null means it is not a usable web address. */
function cleanSite(raw: string): string | null {
  const t = raw.trim(); const u = safeUrl(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
  return u && u.hostname.includes('.') && u.href.length <= 255 ? u.href : null;
}

function Form({ me }: { me: Me }) {
  const { c } = useTheme(); const router = useRouter();
  const [start, setStart] = useState(() => from(me)); const [f, setF] = useState(start);
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [crop, setCrop] = useState<File | null>(null); const [removing, setRemoving] = useState(false); const [askRemove, setAskRemove] = useState(false);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const set = (k: keyof Values) => (v: string | null) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); setFormError(null); };

  const handle = f.username.trim().toLowerCase(); const changedName = handle !== start.username.toLowerCase();
  const localProblem = changedName ? usernameProblem(handle) : null;
  const probe = useDebounced(handle, 400);
  const check = useQuery({ queryKey: ['username-check', probe], queryFn: ({ signal }) => api.auth.checkUsername(probe, signal), enabled: changedName && !localProblem && probe === handle, staleTime: 30_000 });
  const checked = changedName && !localProblem && probe === handle ? check.data : undefined;
  const taken = checked && !checked.available ? checked.reason || 'This username is taken.' : null;

  const dirty = useMemo(() => (Object.keys(f) as (keyof Values)[]).some((k) => (f[k] ?? '') !== (start[k] ?? '')), [f, start]);
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;
  useEffect(() => {
    const unload = (e: BeforeUnloadEvent) => { if (dirtyRef.current) e.preventDefault(); };
    // Capture phase, so this runs before the link's own handler.
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!dirtyRef.current || !a || a.target === '_blank' || a.origin !== window.location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault(); e.stopImmediatePropagation(); setLeaveTo(a.pathname + a.search);
    };
    window.addEventListener('beforeunload', unload); document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); };
  }, []);

  const choose = async () => {
    const [file] = await pickFiles(ACCEPT.image);
    if (!file) return;
    const bad = validateFile(file, 'image');
    if (bad) toast.error(bad); else setCrop(file);
  };
  const saveAvatar = async (file: File) => {
    const { cdnUrl } = await uploadFile(file, 'image');
    applyMe((await api.users.updateMe({ avatar: cdnUrl })).user);
    setCrop(null); toast.success('Profile photo updated');
  };
  const removeAvatar = async () => {
    setRemoving(true);
    try { applyMe((await api.users.updateMe({ avatar: null })).user); setAskRemove(false); toast.success('Profile photo removed'); } catch (e) { toast.error(errorMessage(e)); }
    setRemoving(false);
  };

  const save = async () => {
    const er: typeof errors = {};
    const name = f.name.trim(); const site = f.website.trim() ? cleanSite(f.website) : null;
    if (!name) er.name = 'Enter your name.';
    if (localProblem || taken) er.username = localProblem ?? taken!;
    if (f.website.trim() && !site) er.website = 'Enter a web address, such as https://example.com.';
    setErrors(er); setFormError(null);
    if (Object.values(er).some(Boolean)) return;
    const next: Values = { name, username: handle, bio: f.bio.trim(), website: site ?? '', location: f.location.trim(), gender: f.gender };
    const body: Record<string, unknown> = {};
    for (const k of Object.keys(next) as (keyof Values)[]) if ((next[k] ?? '') !== (start[k] ?? '')) body[k] = k === 'website' ? site : next[k];
    if (body.username && !changedName) delete body.username;
    if (!Object.keys(body).length) { setF(start); return; }
    setSaving(true);
    try {
      const { user } = await api.users.updateMe(body);
      applyMe(user);
      dirtyRef.current = false; const saved = from({ ...me, ...user }); setStart(saved); setF(saved);
      toast.success('Changes saved'); router.replace(`/u/${user.username}` as any);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (body.username && (code === 'USERNAME_COOLDOWN' || (e instanceof ApiError && e.status === 409))) setErrors({ username: errorMessage(e) }); else setFormError(errorMessage(e));
    }
    setSaving(false);
  };
  const leave = () => { const to = leaveTo; dirtyRef.current = false; setLeaveTo(null); if (to) router.push(to as any); };
  const nameHint = !changedName ? 'You can change your username once every 14 days.' : checked?.available ? `@${handle} is available. You will not be able to change it again for 14 days.` : check.isError ? 'Availability could not be checked. It is checked again when you save.' : 'Checking availability…';

  return (
    <Page title="Edit profile" subtitle="This is how other people see you on INFLIQ." width={620} right={<Button size="sm" variant="secondary" title="Cancel" onPress={() => (dirty ? setLeaveTo(`/u/${start.username}`) : router.push(`/u/${start.username}` as any))} />}>
      <View style={{ gap: 20 }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <Avatar user={me} size={84} ring="unseen" />
            <View style={{ flex: 1, gap: 10, minWidth: 0 }}>
              <T size={16} weight="bold" numberOfLines={1}>{me.username}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Button size="sm" variant="soft" title="Change photo" onPress={() => void choose()} />{me.avatar ? <Button size="sm" variant="secondary" title="Remove" onPress={() => setAskRemove(true)} /> : null}</View>
            </View>
          </View>
        </Card>
        <Field label="Name" icon={UserRound} value={f.name} onChangeText={set('name')} maxLength={120} autoComplete="name" error={errors.name} />
        <View style={{ gap: 8 }}>
          <Field label="Username" icon={AtSign} value={f.username} onChangeText={(v) => set('username')(v.replace(/\s/g, ''))} maxLength={40} autoCapitalize="none" autoCorrect={false} autoComplete="username"
            error={errors.username ?? localProblem ?? taken} hint={nameHint} right={checked?.available ? <Check size={18} color={c.success} aria-label="Available" /> : null} />
          {taken && checked?.suggestions?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{checked.suggestions.slice(0, 4).map((s) => <Chip key={s} label={s} onPress={() => set('username')(s)} />)}</View> : null}
        </View>
        <View style={{ gap: 4 }}>
          <Field label="Bio" multiline value={f.bio} onChangeText={set('bio')} maxLength={BIO_MAX} placeholder="Tell people about yourself" />
          <T size={12.5} align="right" tone={f.bio.length >= BIO_MAX ? 'danger' : 'secondary'}>{f.bio.length} / {BIO_MAX}</T>
        </View>
        <Field label="Website" icon={Link2} value={f.website} onChangeText={set('website')} inputMode="url" autoCapitalize="none" autoCorrect={false} placeholder="https://example.com" error={errors.website} />
        <Field label="Location" icon={MapPin} value={f.location} onChangeText={set('location')} maxLength={120} placeholder="City, country" />
        <View style={{ gap: 8 }}>
          <T size={13} weight="medium" tone="secondary">Gender</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{GENDERS.map(([k, l]) => <Chip key={k} label={l} active={f.gender === k} onPress={() => set('gender')(f.gender === k ? null : k)} />)}</View>
          <T size={13} tone="secondary">Optional. Select it again to clear it.</T>
        </View>
        {formError ? <T tone="danger" role="alert">{formError}</T> : null}
        <Button size="lg" full title="Save changes" loading={saving} disabled={!dirty || !!localProblem || !!taken} onPress={() => void save()} />
      </View>
      {crop ? <Suspense fallback={<Spinner />}><AvatarCropper file={crop} onClose={() => setCrop(null)} onDone={saveAvatar} /></Suspense> : null}
      <Confirm open={askRemove} onClose={() => setAskRemove(false)} onConfirm={() => void removeAvatar()} loading={removing} danger title="Remove your photo?" body="Your profile will show a blank picture until you add another one." action="Remove photo" />
      <Confirm open={!!leaveTo} onClose={() => setLeaveTo(null)} onConfirm={leave} danger title="Discard your changes?" body="You have changes that are not saved. They will be lost if you leave this page." action="Discard changes" />
    </Page>
  );
}
