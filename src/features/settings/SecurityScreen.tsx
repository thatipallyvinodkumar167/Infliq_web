import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, KeyRound, LifeBuoy, Mail, Monitor, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react-native';
import { http, tokens } from '@/api/client';
import { api } from '@/api/endpoints';
import type { Session } from '@/api/types';
import { useAuth } from '@/auth/store';
import { Checkbox, PasswordStrength } from '@/features/auth/parts';
import { passwordProblem, serverMessage, useCapsLock } from '@/features/auth/util';
import { dateTime, timeAgo } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Confirm, Dialog, ErrorState, Field, Row, SectionTitle, T, toast } from '@/ui';
import { Group, Note, RowsSkeleton, SettingsPage, ToggleRow, useLast, useOptimistic } from './parts';

const KEY = ['security'];
type Data = Awaited<ReturnType<typeof api.users.security>>;
/** The server names this column last_active_at. */
type Device = Session & { last_active_at?: string };
const maskIp = (ip?: string) => (ip ? (ip.includes(':') ? `${ip.split(':')[0]}:•••` : `${ip.split('.')[0]}.•••.•••.•••`) : null);
const lastSeen = (s: Device) => { const t = timeAgo(s.last_active_at ?? s.last_used_at ?? s.created_at); return t === 'now' ? 'Active now' : `Last active ${/\d[mhd]$/.test(t) ? `${t} ago` : t}`; };

export default function SecurityScreen() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: KEY, queryFn: () => api.users.security() });
  const alerts = useOptimistic<Data, boolean>(KEY, (on) => api.users.updateSecurity({ loginAlertsEnabled: on }), (d, on) => ({ ...d, security: { ...d.security, loginAlertsEnabled: on } }));
  const [open, setOpen] = useState<'password' | '2fa' | 'codes' | 'emails' | null>(null);
  const [ending, setEnding] = useState<Device | 'others' | null>(null); const [busy, setBusy] = useState(false);
  const asked = useLast(ending);
  const close = () => setOpen(null);
  const title = 'Password and security', subtitle = 'How you log in, and where you are logged in.';
  if (!q.data) return <SettingsPage title={title} subtitle={subtitle}>{q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <RowsSkeleton rows={6} />}</SettingsPage>;
  const s = q.data.security; const sessions = q.data.sessions as Device[]; const current = sessions.find((x) => x.isCurrent);
  const others = sessions.filter((x) => !x.isCurrent);

  const end = async () => {
    if (!ending) return;
    setBusy(true);
    try {
      // Without keepSessionId the server logs out this browser too.
      if (ending === 'others') await http.del(`/auth/sessions?keepSessionId=${encodeURIComponent(current!.id)}`); else await api.auth.revokeSession(ending.id);
      const gone = ending; qc.setQueryData<Data>(KEY, (d) => d && { ...d, sessions: d.sessions.filter((x) => (gone === 'others' ? x.isCurrent : x.id !== gone.id)) });
      toast.success(ending === 'others' ? 'All other devices were logged out' : 'Device logged out');
    } catch (e) { toast.error(serverMessage(e)); void q.refetch(); } finally { setBusy(false); setEnding(null); }
  };
  return (
    <SettingsPage title={title} subtitle={subtitle}>
      {s.twoFactorEnabled
        ? <Note icon={ShieldCheck} title="Two-factor authentication is on">New logins need your password and a code.</Note>
        : <Note icon={ShieldAlert} title="Two-factor authentication is off">Turn it on to stop anyone who only has your password.</Note>}
      <SectionTitle>Login and recovery</SectionTitle>
      <Group>
        <Row icon={KeyRound} title="Change password" body="Logs out your other devices" onPress={() => setOpen('password')} />
        <Row icon={ShieldCheck} title="Two-factor authentication" body="A code each time you log in" value={s.twoFactorEnabled ? 'On' : 'Off'} onPress={() => setOpen('2fa')} />
        <Row icon={LifeBuoy} title="Recovery codes" body="Get in without your phone or email" onPress={() => setOpen('codes')} />
        <ToggleRow icon={Mail} title="Login alerts" body="Tell me when someone logs in to my account" value={s.loginAlertsEnabled} onChange={(v) => alerts.mutate(v)} />
        <Row icon={Mail} title="Security emails" body="Recent messages from INFLIQ about your account" onPress={() => setOpen('emails')} last />
      </Group>
      <SectionTitle right={others.length && current ? <Button size="sm" variant="ghost" title="Log out all others" onPress={() => setEnding('others')} /> : undefined}>Where you are logged in</SectionTitle>
      <Group>
        {sessions.map((x, i) => (
          <Row key={x.id} icon={x.device_type === 'ios' || x.device_type === 'android' ? Smartphone : Monitor} last={i === sessions.length - 1} title={x.device_name || 'Unknown device'}
            body={[x.isCurrent ? 'This device' : lastSeen(x), maskIp(x.ip_address), `Logged in ${dateTime(x.created_at)}`].filter(Boolean).join('  ·  ')}
            right={x.isCurrent ? <T size={13} weight="semibold" tone="success">Current</T> : <Button size="sm" variant="secondary" title="Log out" onPress={() => setEnding(x)} />} />
        ))}
      </Group>
      <Confirm open={!!ending} onClose={() => setEnding(null)} onConfirm={() => void end()} loading={busy} danger action="Log out"
        title={asked === 'others' ? `Log out ${others.length} other ${others.length === 1 ? 'device' : 'devices'}?` : 'Log out this device?'} body="It will need your password to get back in. If you do not recognise it, change your password too." />
      {open === 'password' ? <PasswordDialog onClose={close} /> : null}
      {open === '2fa' ? <TwoFactorDialog data={q.data} onClose={close} onEnabled={() => setOpen('codes')} /> : null}
      {open === 'codes' ? <RecoveryDialog onClose={close} twoFactor={s.twoFactorEnabled} /> : null}
      {open === 'emails' ? <EmailsDialog onClose={close} /> : null}
    </SettingsPage>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient(); const caps = useCapsLock();
  const [old, setOld] = useState(''); const [next, setNext] = useState(''); const [again, setAgain] = useState('');
  const [tried, setTried] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const bad = { old: old ? null : 'Enter your current password.', next: passwordProblem(next) || (next === old ? 'Choose a password you are not using now.' : null), again: next === again ? null : 'The passwords do not match.' };
  const save = async () => {
    setTried(true); setError(null);
    if (busy || bad.old || bad.next || bad.again) return;
    setBusy(true);
    try {
      // The server ends every session, including this one, and answers with a new pair.
      const r = await api.auth.changePassword(old, next) as { accessToken?: string; refreshToken?: string };
      if (r.accessToken && r.refreshToken) tokens.set({ accessToken: r.accessToken, refreshToken: r.refreshToken });
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success('Password changed. Your other devices were logged out.'); onClose();
    } catch (e) { setError(serverMessage(e)); setBusy(false); }
  };
  return (
    <Dialog open onClose={onClose} title="Change password" width={440}>
      <Field label="Current password" secret autoFocus value={old} onChangeText={(v) => { setOld(v); setError(null); }} autoComplete="current-password" hint={caps ? 'Caps Lock is on.' : undefined} error={error || (tried ? bad.old : null)} onSubmitEditing={() => void save()} />
      <Field label="New password" secret value={next} onChangeText={setNext} autoComplete="new-password" error={tried ? bad.next : null} onSubmitEditing={() => void save()} />
      <PasswordStrength value={next} quiet={tried} />
      <Field label="Confirm new password" secret value={again} onChangeText={setAgain} autoComplete="new-password" error={tried ? bad.again : null} onSubmitEditing={() => void save()} />
      <Button title="Change password" size="lg" full loading={busy} onPress={() => void save()} />
    </Dialog>
  );
}

function TwoFactorDialog({ data, onClose, onEnabled }: { data: Data; onClose: () => void; onEnabled: () => void }) {
  const qc = useQueryClient(); const me = useAuth((s) => s.me);
  const on = data.security.twoFactorEnabled;
  const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const { recoveryEmail: email, recoveryPhone: phone } = data.security;
  // The order the server uses to choose where the code goes.
  const target = (me?.emailVerified && email) || (me?.phoneVerified && phone) || email || phone;
  const save = async () => {
    if (busy) return;
    if (!on && !password) return setError('Enter your current password.');
    setBusy(true); setError(null);
    try {
      await api.users.updateSecurity(on ? { twoFactorEnabled: false } : { twoFactorEnabled: true, password });
      qc.setQueryData<Data>(KEY, (d) => d && { ...d, security: { ...d.security, twoFactorEnabled: !on } });
      toast.success(`Two-factor authentication is ${on ? 'off' : 'on'}`);
      if (on) onClose(); else onEnabled();
    } catch (e) { setError(serverMessage(e)); setBusy(false); }
  };
  if (on) return (
    <Dialog open onClose={onClose} title="Turn off two-factor authentication?" width={440}>
      <T tone="secondary">Anyone who has your password will be able to log in without a code.</T>
      {error ? <T tone="danger" role="alert">{error}</T> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}><Button title="Keep it on" variant="secondary" onPress={onClose} style={{ flex: 1 }} /><Button title="Turn off" variant="danger" loading={busy} onPress={() => void save()} style={{ flex: 1 }} /></View>
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} title="Turn on two-factor authentication" width={440}>
      {target ? (<>
        <T tone="secondary">Each time you log in, we will send a 6-digit code to <T weight="semibold">{target}</T>. Make sure you can receive messages there before you continue.</T>
        <T tone="secondary">Next, you will get recovery codes in case you lose access to it.</T>
        <Field label="Current password" secret autoFocus value={password} onChangeText={(v) => { setPassword(v); setError(null); }} autoComplete="current-password" error={error} onSubmitEditing={() => void save()} />
        <Button title="Turn on" size="lg" full loading={busy} onPress={() => void save()} />
      </>) : <T tone="secondary">Add an email or mobile number in Personal information first, so there is somewhere to send your codes.</T>}
    </Dialog>
  );
}

function RecoveryDialog({ onClose, twoFactor }: { onClose: () => void; twoFactor: boolean }) {
  const { c } = useTheme();
  const [codes, setCodes] = useState<string[] | null>(null); const [saved, setSaved] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const create = async () => { setBusy(true); setError(null); try { const r = await api.auth.recoveryCodes(); const list = r.recoveryCodes ?? r.codes ?? []; if (!list.length) throw new Error('No codes came back. Please try again.'); setCodes(list); } catch (e) { setError(serverMessage(e)); } finally { setBusy(false); } };
  const text = () => `INFLIQ recovery codes\nCreated ${new Date().toLocaleString()}\nEach code works once.\n\n${codes!.join('\n')}\n`;
  const copy = async () => { try { await navigator.clipboard.writeText(codes!.join('\n')); toast.success('Recovery codes copied'); } catch { toast.error('Copying was blocked by your browser. Download them instead.'); } };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain' }));
    const a = document.createElement('a'); a.href = url; a.download = 'infliq-recovery-codes.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  // No title bar and an inert backdrop here: closing by accident would lose codes that are shown only once.
  if (codes) return (
    <Dialog open onClose={() => { if (saved) onClose(); }} width={460}>
      <T size={19} weight="bold" role="heading" aria-level={2}>Save your recovery codes</T>
      <T tone="secondary">Each code works once. We will not show them again.</T>
      <View style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 18, borderRadius: 16, backgroundColor: c.elevated } as any}>{codes.map((x) => <T key={x} selectable size={16} weight="semibold" align="center" style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace' }}>{x}</T>)}</View>
      <View style={{ flexDirection: 'row', gap: 10 }}><Button title="Copy" icon={Copy} variant="secondary" onPress={() => void copy()} style={{ flex: 1 }} /><Button title="Download" icon={Download} variant="secondary" onPress={download} style={{ flex: 1 }} /></View>
      <Checkbox checked={saved} onChange={setSaved} label="I have saved these codes somewhere safe" />
      <Button title="Done" size="lg" full disabled={!saved} onPress={onClose} />
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} title="Recovery codes" width={440}>
      <T tone="secondary">You get 8 codes. Use one in place of the login code if you cannot receive messages. Creating new codes stops any old ones from working.</T>
      {twoFactor ? null : <T tone="secondary">They are only needed once two-factor authentication is on.</T>}
      {error ? <T tone="danger" role="alert">{error}</T> : null}
      <Button title="Create new codes" size="lg" full loading={busy} onPress={() => void create()} />
    </Dialog>
  );
}

function EmailsDialog({ onClose }: { onClose: () => void }) {
  const { c } = useTheme();
  const q = useQuery({ queryKey: ['security', 'emails'], queryFn: () => api.users.securityEmails() });
  const list = (q.data?.emails ?? []) as { id: string; subject: string; sent_at?: string; created_at?: string }[];
  return (
    <Dialog open onClose={onClose} title="Security emails" width={480}>
      <T size={14} tone="secondary">If a message claims to be from INFLIQ and is not listed here, do not trust it.</T>
      {q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <RowsSkeleton rows={3} /> : list.length === 0 ? <T tone="secondary" align="center" style={{ paddingVertical: 28 }}>Nothing sent yet.</T> : (
        <View>{list.map((m, i) => <View key={m.id} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.hairline }}><T weight="medium">{m.subject}</T><T size={13} tone="secondary">{dateTime(m.sent_at ?? m.created_at)}</T></View>)}</View>
      )}
    </Dialog>
  );
}
