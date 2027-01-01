import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Camera, Globe, Image as ImageIcon, Mail, MapPin, Phone, Trash2, User } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { queryClient } from '@/api/query';
import type { Me } from '@/api/types';
import { useAuth } from '@/auth/store';
import { INDIA, toE164 } from '@/features/auth/countries';
import { OtpInput, PhoneField, ResendRow, UsernameField } from '@/features/auth/parts';
import { cooldownOf, isEmail, RESEND_SECONDS, serverMessage, useCountdown, useUsernameCheck } from '@/features/auth/util';
import { font, radius, useTheme } from '@/theme';
import { Avatar, Button, Chip, Confirm, Dialog, ErrorState, Field, MenuDialog, Row, SectionTitle, T, Tap, toast } from '@/ui';
import { ACCEPT, pickFiles, uploadFile } from '@/upload/upload';
import { Group, RowsSkeleton, SettingsPage } from './parts';

const GENDERS = [['female', 'Female'], ['male', 'Male'], ['non_binary', 'Non-binary'], ['other', 'Other'], ['prefer_not_to_say', 'Prefer not to say']] as const;
type Form = { name: string; username: string; bio: string; website: string; location: string; dob: string; gender: string };
const toForm = (m: Me): Form => ({ name: m.name ?? '', username: m.username, bio: m.bio ?? '', website: m.website ?? '', location: m.location ?? '', dob: m.dob?.slice(0, 10) ?? '', gender: m.gender ?? '' });
const yearsAgo = (n: number) => { const d = new Date(); d.setFullYear(d.getFullYear() - n); return d.toISOString().slice(0, 10); };

/** Keeps `me` fields the update response leaves out, such as the scheduled deletion date. */
function mergeMe(user: Me) {
  const me = useAuth.getState().me;
  useAuth.setState({ me: me ? { ...me, ...user } : user });
  void queryClient.invalidateQueries({ queryKey: ['user'] });
}

export default function PersonalScreen() {
  const me = useAuth((s) => s.me); const refreshMe = useAuth((s) => s.refreshMe); const status = useAuth((s) => s.status);
  if (!me) return <SettingsPage title="Personal information">{status === 'authed' ? <ErrorState error={new Error('Your details could not be loaded.')} onRetry={() => void refreshMe()} /> : <RowsSkeleton />}</SettingsPage>;
  return <Editor key={me.id} me={me} />;
}

function Editor({ me }: { me: Me }) {
  const saved = useMemo(() => toForm(me), [me]);
  const [f, setF] = useState(saved); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const check = useUsernameCheck(f.username, me.username);
  const set = (k: keyof Form) => (v: string) => { setF((x) => ({ ...x, [k]: v })); setError(null); };
  const site = f.website.trim() && !/^https?:\/\//i.test(f.website.trim()) ? `https://${f.website.trim()}` : f.website.trim();
  const next: Form = { ...f, name: f.name.trim(), bio: f.bio.trim(), location: f.location.trim(), website: site };
  const changed = (Object.keys(next) as (keyof Form)[]).filter((k) => next[k] !== saved[k]);
  let siteOk = true; if (site) try { siteOk = new URL(site).hostname.includes('.'); } catch { siteOk = false; }
  const bad = {
    name: next.name ? null : 'Enter your name.', username: f.username ? null : 'Enter a username.',
    website: siteOk ? null : 'Enter a full web address, like example.com.', dob: f.dob && (f.dob > yearsAgo(13) || f.dob < yearsAgo(120)) ? 'You must be at least 13 years old.' : null,
  };
  const blocked = Object.values(bad).some(Boolean) || check.state === 'bad' || check.state === 'checking';
  useEffect(() => {
    if (!changed.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed.length]);
  const save = async () => {
    if (!changed.length || blocked || busy) return;
    setBusy(true); setError(null);
    // Only text fields accept an empty string; these three clear with null.
    const body = Object.fromEntries(changed.map((k) => [k, next[k] || (k === 'website' || k === 'dob' || k === 'gender' ? null : '')]));
    try { const { user } = await api.users.updateMe(body); mergeMe(user); setF(toForm(user)); toast.success('Changes saved'); } catch (e) { setError(serverMessage(e)); } finally { setBusy(false); }
  };
  return (
    <SettingsPage title="Personal information" subtitle="How you appear on INFLIQ, and how we reach you.">
      <AvatarEditor me={me} />
      <SectionTitle>Profile</SectionTitle>
      <View style={{ gap: 18 }}>
        <Field label="Name" icon={User} value={f.name} onChangeText={set('name')} maxLength={120} autoComplete="name" error={bad.name} onSubmitEditing={() => void save()} />
        <UsernameField value={f.username} onChange={set('username')} check={check.state === 'idle' ? { ...check, message: 'You can change this once every 14 days.' } : check} error={bad.username} onSubmit={() => void save()} />
        <Field label="Bio" multiline value={f.bio} onChangeText={set('bio')} maxLength={500} placeholder="Tell people about yourself" hint={`${f.bio.length} of 500`} />
        <Field label="Website" icon={Globe} value={f.website} onChangeText={set('website')} maxLength={255} inputMode="url" autoCapitalize="none" autoCorrect={false} placeholder="example.com" error={bad.website} onSubmitEditing={() => void save()} />
        <Field label="Location" icon={MapPin} value={f.location} onChangeText={set('location')} maxLength={120} placeholder="City, country" onSubmitEditing={() => void save()} />
        <DateField label="Date of birth" value={f.dob} onChange={set('dob')} min={yearsAgo(120)} max={yearsAgo(13)} error={bad.dob} hint="Not shown on your profile." />
        <View style={{ gap: 8 }}><T size={13} weight="medium" tone="secondary">Gender</T><View role="group" aria-label="Gender" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{GENDERS.map(([k, l]) => <Chip key={k} label={l} active={f.gender === k} onPress={() => set('gender')(f.gender === k ? '' : k)} />)}</View></View>
        {error ? <T tone="danger" role="alert">{error}</T> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}><Button title="Save changes" size="lg" disabled={!changed.length || blocked} loading={busy} onPress={() => void save()} />{changed.length ? <Button title="Undo" size="lg" variant="secondary" disabled={busy} onPress={() => { setF(saved); setError(null); }} /> : null}</View>
      </View>
      <SectionTitle>Contact details</SectionTitle>
      <T size={14} tone="secondary" style={{ marginBottom: 12 }}>Used to log in and recover your account. Never shown on your profile.</T>
      <Contacts me={me} />
    </SettingsPage>
  );
}

function AvatarEditor({ me }: { me: Me }) {
  const { c } = useTheme();
  const [menu, setMenu] = useState(false); const [ask, setAsk] = useState(false); const [progress, setProgress] = useState<number | null>(null);
  const put = async (avatar: string | null) => { mergeMe((await api.users.updateMe({ avatar })).user); toast.success(avatar ? 'Profile photo updated' : 'Profile photo removed'); };
  const upload = async () => {
    const [file] = await pickFiles(ACCEPT.image);
    if (!file) return;
    setProgress(0);
    try { const up = await uploadFile(file, 'image', { onState: (s) => setProgress(s.progress) }); await put(up.cdnUrl); } catch (e) { toast.error(serverMessage(e)); } finally { setProgress(null); }
  };
  const remove = async () => { setProgress(1); try { await put(null); } catch (e) { toast.error(serverMessage(e)); } finally { setProgress(null); setAsk(false); } };
  const open = () => (me.avatar ? setMenu(true) : void upload());
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
      <Tap aria-label="Change profile photo" onPress={open} disabled={progress !== null} hover={false} style={{ borderRadius: 90 }}>
        <Avatar user={me} size={84} />
        <View style={{ position: 'absolute', right: 0, bottom: 0, width: 30, height: 30, borderRadius: 30, backgroundColor: c.primary, borderWidth: 2.5, borderColor: c.bg, alignItems: 'center', justifyContent: 'center' }}><Camera size={14} color="#fff" /></View>
      </Tap>
      <View style={{ flex: 1, minWidth: 0, gap: 7 }}>
        <View><T size={17} weight="bold" numberOfLines={1}>{me.name || me.username}</T><T size={14} tone="secondary">@{me.username}</T></View>
        {progress === null ? <Button title="Change photo" size="sm" variant="soft" onPress={open} /> : <T size={13.5} tone="secondary" aria-live="polite">{progress < 1 ? `Uploading ${Math.round(progress * 100)}%` : 'Saving'}</T>}
      </View>
      <MenuDialog open={menu} onClose={() => setMenu(false)} items={[{ label: 'Upload a new photo', icon: ImageIcon, onPress: () => void upload() }, { label: 'Remove photo', icon: Trash2, danger: true, onPress: () => setAsk(true) }]} />
      <Confirm open={ask} onClose={() => setAsk(false)} onConfirm={() => void remove()} loading={progress !== null} danger title="Remove your photo?" body="People will see a blank profile picture until you add another one." action="Remove photo" />
    </View>
  );
}

/** React Native has no date input, so this is the browser's own, styled like Field. */
function DateField({ label, value, onChange, min, max, error, hint }: { label: string; value: string; onChange: (v: string) => void; min: string; max: string; error?: string | null; hint?: string }) {
  const { c, isDark } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T size={13} weight="medium" tone="secondary">{label}</T>
      <input type="date" aria-label={label} aria-invalid={!!error} value={value} min={min} max={max} autoComplete="bday" onChange={(e) => onChange(e.target.value)}
        style={{ height: 50, boxSizing: 'border-box', width: '100%', borderRadius: radius.input, border: `1px solid ${error ? c.danger : c.border}`, background: c.bg, color: value ? c.text : c.muted, padding: '0 14px', fontFamily: font.regular, fontSize: 15, colorScheme: isDark ? 'dark' : 'light' }} />
      <T size={13} tone={error ? 'danger' : 'secondary'} role={error ? 'alert' : undefined}>{error || hint}</T>
    </View>
  );
}

type Channel = 'email' | 'phone';
function Contacts({ me }: { me: Me }) {
  const [edit, setEdit] = useState<Channel | null>(null);
  const status = (v?: string | null, ok?: boolean) => (v ? `${v}${ok ? '' : '  ·  Not verified'}` : 'Not added');
  return (<>
    <Group>
      <Row icon={Mail} title="Email" body={status(me.email, me.emailVerified)} value={me.email ? 'Change' : 'Add'} onPress={() => setEdit('email')} />
      <Row icon={Phone} title="Mobile number" body={status(me.phone, me.phoneVerified)} value={me.phone ? 'Change' : 'Add'} onPress={() => setEdit('phone')} last />
    </Group>
    {edit ? <ContactDialog channel={edit} me={me} onClose={() => setEdit(null)} /> : null}
  </>);
}
function ContactDialog({ channel, me, onClose }: { channel: Channel; me: Me; onClose: () => void }) {
  const { c } = useTheme();
  const noun = channel === 'email' ? 'email' : 'mobile number';
  const current = channel === 'email' ? me.email : me.phone; const other = channel === 'email' ? me.phone : me.email;
  const [email, setEmail] = useState(''); const [country, setCountry] = useState(INDIA); const [national, setNational] = useState('');
  const [sent, setSent] = useState<string | null>(null); const [code, setCode] = useState(''); const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const resend = useCountdown();
  const send = async () => {
    const r = channel === 'email' ? (isEmail(email) ? { phone: email.trim().toLowerCase() } : { error: 'Enter a valid email address.' }) : toE164(country, national);
    if ('error' in r) return setError(r.error);
    if (r.phone === current) return setError(`This is already your ${noun}.`);
    setBusy(true); setError(null);
    try { await api.auth.sendOtp(channel, r.phone, 'verify_contact'); setSent(r.phone); setCode(''); resend.start(RESEND_SECONDS); } catch (e) { const wait = cooldownOf(e); if (wait && sent) resend.start(wait); else setError(serverMessage(e)); } finally { setBusy(false); }
  };
  const update = async (value: string | null, otp?: string) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { mergeMe((await api.users.updateMe({ [channel]: value, ...(otp ? { otp } : {}) })).user); toast.success(value ? `${channel === 'email' ? 'Email' : 'Mobile number'} updated` : `${channel === 'email' ? 'Email' : 'Mobile number'} removed`); onClose(); } catch (e) { setError(serverMessage(e)); setBusy(false); }
  };
  const verify = (v = code) => (v.length === 6 ? void update(sent, v) : setError('Enter all 6 digits.'));
  if (removing) return (
    <Dialog open onClose={onClose} title={`Remove your ${noun}?`} width={420}>
      <T tone="secondary">You will no longer be able to log in or recover your account with {current}.</T>
      {error ? <T tone="danger" role="alert">{error}</T> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}><Button title="Cancel" variant="secondary" onPress={() => setRemoving(false)} style={{ flex: 1 }} /><Button title="Remove" variant="danger" loading={busy} onPress={() => void update(null)} style={{ flex: 1 }} /></View>
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} title={sent ? 'Enter the code' : `${current ? 'Change' : 'Add'} ${noun}`} width={440}>
      {sent ? (<>
        <T tone="secondary">We sent a 6-digit code to <T weight="semibold">{sent}</T>.</T>
        <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} onComplete={verify} error={error} disabled={busy} />
        <Button title="Verify and save" size="lg" full loading={busy} onPress={() => verify()} />
        <ResendRow left={resend.left} busy={busy} onResend={() => void send()} />
        <Button title={`Use a different ${noun}`} variant="ghost" full onPress={() => { setSent(null); setError(null); }} />
      </>) : (<>
        <T tone="secondary">We will send a code to check that it is yours.</T>
        {channel === 'email' ? <Field label="New email address" icon={Mail} autoFocus value={email} onChangeText={(v) => { setEmail(v); setError(null); }} inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect={false} error={error} onSubmitEditing={() => void send()} />
          : <PhoneField country={country} onCountry={setCountry} value={national} onChange={(v) => { setNational(v); setError(null); }} error={error} onSubmit={() => void send()} />}
        <Button title="Send code" size="lg" full loading={busy} onPress={() => void send()} />
        {current && other ? <Tap onPress={() => { setRemoving(true); setError(null); }} style={{ alignSelf: 'center', padding: 8, borderRadius: 8 }}><T size={14} weight="semibold" color={c.danger}>Remove {current}</T></Tap> : null}
      </>)}
    </Dialog>
  );
}
