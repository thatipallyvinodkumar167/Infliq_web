import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Archive, Bookmark, Briefcase, CalendarClock, ChartNoAxesColumn, Check, CreditCard, Download, FileText, PauseCircle, Sparkles, Trash2, User, type LucideIcon } from 'lucide-react-native';
import { tokens } from '@/api/client';
import { api } from '@/api/endpoints';
import type { Profile } from '@/api/types';
import { useAuth } from '@/auth/store';
import { serverMessage } from '@/features/auth/util';
import { dateTime } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Chip, Confirm, Dialog, ErrorState, Field, Row, SectionTitle, T, Tap, toast } from '@/ui';
import { Group, LinkRow, Note, RowsSkeleton, SettingsPage, useLast } from './parts';

type AccountType = NonNullable<Profile['accountType']>;
const TYPES: { key: AccountType; label: string; body: string; icon: LucideIcon }[] = [
  { key: 'personal', label: 'Personal', body: 'For sharing with friends and following what you love', icon: User },
  { key: 'creator', label: 'Creator', body: 'For artists, writers, influencers and public figures', icon: Sparkles },
  { key: 'business', label: 'Business', body: 'For brands, shops, organisations and services', icon: Briefcase },
];
const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export default function ToolsScreen() {
  const { c } = useTheme(); const me = useAuth((s) => s.me);
  const [dialog, setDialog] = useState<'deactivate' | 'delete' | null>(null); const [ask, setAsk] = useState<AccountType | null>(null); const asked = useLast(ask);
  const type = useMutation({ mutationFn: api.users.setAccountType,
    onMutate: (accountType) => { const prev = useAuth.getState().me; if (prev) useAuth.setState({ me: { ...prev, accountType } }); return prev?.accountType; },
    onSuccess: (_r, t) => toast.success(`You now have a ${t} account`),
    onError: (e, _t, prev) => { const m = useAuth.getState().me; if (m) useAuth.setState({ me: { ...m, accountType: prev } }); toast.error(serverMessage(e)); } });
  const cancel = useMutation({ mutationFn: api.users.cancelDelete, onSuccess: () => { const m = useAuth.getState().me; if (m) useAuth.setState({ me: { ...m, deletionScheduledAt: null, accountStatus: 'active' } }); toast.success('Your account will not be deleted'); }, onError: (e) => toast.error(serverMessage(e)) });
  const current = me?.accountType ?? 'personal';
  return (
    <SettingsPage title="Account tools" subtitle="Your account type, your data and your account itself.">
      {me?.deletionScheduledAt ? (
        <Note icon={CalendarClock} tone="danger" title={`Your account will be deleted on ${longDate(me.deletionScheduledAt)}`}>
          <T size={14} tone="secondary">You can still change your mind.</T><Button title="Keep my account" size="sm" loading={cancel.isPending} onPress={() => cancel.mutate()} style={{ marginTop: 8 }} />
        </Note>
      ) : null}
      <SectionTitle>Account type</SectionTitle>
      <View role="radiogroup" aria-label="Account type" style={{ gap: 10 }}>
        {TYPES.map((t) => { const on = current === t.key; return (
          <Tap key={t.key} role="radio" aria-checked={on} disabled={type.isPending || !me} onPress={() => { if (!on) setAsk(t.key); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 15, borderRadius: 18, borderWidth: on ? 2 : 1, margin: on ? 0 : 1, borderColor: on ? c.primaryText : c.hairline, backgroundColor: on ? c.primarySoft : c.card }}>
            <t.icon size={21} color={on ? c.primaryText : c.text2} /><View style={{ flex: 1 }}><T weight="semibold">{t.label}</T><T size={13.5} tone="secondary">{t.body}</T></View>{on ? <Check size={19} color={c.primaryText} /> : null}
          </Tap>); })}
      </View>
      <SectionTitle>Your content</SectionTitle>
      <Group>
        <LinkRow href="/saved" icon={Bookmark} title="Saved" body="Posts you saved" />
        <LinkRow href="/archive" icon={Archive} title="Archive" body="Archived posts and past stories" />
        <LinkRow href="/insights" icon={ChartNoAxesColumn} title="Insights" body="Views and reach" />
        <LinkRow href="/settings/payments" icon={CreditCard} title="Payments and orders" last />
      </Group>
      <Exports />
      <SectionTitle>Close your account</SectionTitle>
      <Group>
        <Row icon={PauseCircle} title="Deactivate account" body="Hide everything until you log in again" onPress={() => setDialog('deactivate')} />
        <Row icon={Trash2} danger tint={c.danger} title="Delete account" body="Permanent after 30 days" onPress={() => setDialog('delete')} last />
      </Group>
      <Confirm open={!!ask} onClose={() => setAsk(null)} onConfirm={() => { const t = ask!; setAsk(null); type.mutate(t); }} title={`Switch to a ${asked} account?`} body="Your posts, followers and settings stay the same. You can switch back at any time." action="Switch" />
      {dialog ? <CloseAccount kind={dialog} onClose={() => setDialog(null)} /> : null}
    </SettingsPage>
  );
}

type ExportJob = { id: string; status: string; format?: string; download_url?: string | null; created_at: string; expires_at?: string | null };
const EXPORT_STATUS: Record<string, string> = { queued: 'Waiting to start', processing: 'Being prepared', ready: 'Ready to download', failed: 'Could not be prepared. Request it again.' };
function Exports() {
  const qc = useQueryClient(); const [format, setFormat] = useState<'html' | 'json'>('html'); const [open, setOpen] = useState(false);
  const waiting = (l?: ExportJob[]) => !!l?.some((x) => x.status === 'queued' || x.status === 'processing');
  const q = useQuery({ queryKey: ['exports'], queryFn: async () => (await api.users.exports()).exports as ExportJob[], refetchInterval: ({ state }) => (waiting(state.data) ? 60_000 : false) });
  const request = useMutation({ mutationFn: () => api.users.requestExport(format), onSuccess: () => { setOpen(false); toast.success('Download requested'); void qc.invalidateQueries({ queryKey: ['exports'] }); }, onError: (e) => toast.error(serverMessage(e)) });
  const busy = waiting(q.data);
  return (<>
    <SectionTitle>Your data</SectionTitle>
    {q.error && !q.data ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : !q.data ? <RowsSkeleton rows={2} /> : (
      <Group>
        <Row icon={Download} title="Download your information" body={busy ? 'We are working on your last request' : 'A copy of your profile, posts and activity'} last={!q.data.length} right={<Button size="sm" variant="soft" title="Request" disabled={busy} onPress={() => setOpen(true)} />} />
        {q.data.map((x, i) => {
          const expired = !!x.expires_at && new Date(x.expires_at) < new Date(); const url = x.status === 'ready' && !expired && /^https:\/\//.test(x.download_url ?? '') ? x.download_url! : null;
          return <Row key={x.id} icon={FileText} title={`${(x.format ?? 'json').toUpperCase()} copy, ${longDate(x.created_at)}`} body={expired ? 'This download has expired' : url && x.expires_at ? `Available until ${longDate(x.expires_at)}` : EXPORT_STATUS[x.status] ?? x.status} last={i === q.data.length - 1}
            right={url ? <Button size="sm" title="Download" onPress={() => window.open(url, '_blank', 'noopener')} /> : undefined} />;
        })}
      </Group>
    )}
    <Dialog open={open} onClose={() => setOpen(false)} title="Download your information" width={440}>
      <T tone="secondary">Choose a format. Your file appears on this page when it is ready, so check back later.</T>
      <View style={{ flexDirection: 'row', gap: 8 }}><Chip label="HTML, easy to read" active={format === 'html'} onPress={() => setFormat('html')} /><Chip label="JSON, for other apps" active={format === 'json'} onPress={() => setFormat('json')} /></View>
      <Button title="Request download" size="lg" full loading={request.isPending} onPress={() => request.mutate()} />
    </Dialog>
  </>);
}

function CloseAccount({ kind, onClose }: { kind: 'deactivate' | 'delete'; onClose: () => void }) {
  const { c } = useTheme(); const router = useRouter(); const me = useAuth((s) => s.me);
  const [password, setPassword] = useState(''); const [reason, setReason] = useState(''); const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const del = kind === 'delete'; const sure = !del || typed.trim().toLowerCase() === me?.username.toLowerCase();
  const go = async () => {
    if (busy || !sure) return;
    if (!password) return setError('Enter your password.');
    setBusy(true); setError(null);
    try {
      const r = del ? await api.users.requestDelete({ password, ...(reason.trim() ? { reason: reason.trim() } : {}) }) as { scheduledFor?: string } : (await api.users.deactivate(password), {});
      // The server has already ended every session, so a logout call would only fail.
      tokens.set(null);
      router.replace('/login' as any);
      toast.success(del ? `Your account will be deleted${r.scheduledFor ? ` on ${longDate(r.scheduledFor)}` : ' in 30 days'}. Log in before then to keep it.` : 'Account deactivated. Log in at any time to bring it back.');
    } catch (e) { setError(serverMessage(e)); setBusy(false); }
  };
  const points = del
    ? ['You are logged out everywhere and your profile is hidden straight away.', 'For 30 days you can log in to cancel the deletion.', 'After that your profile, posts, stories and messages are permanently deleted.']
    : ['Your profile, posts and stories are hidden.', 'You are logged out on every device.', 'Everything comes back when you log in again.'];
  return (
    <Dialog open onClose={onClose} title={del ? 'Delete your account' : 'Deactivate your account'} width={460}>
      <View style={{ gap: 9 }}>{points.map((p) => <View key={p} style={{ flexDirection: 'row', gap: 10 }}><View style={{ width: 5, height: 5, borderRadius: 5, marginTop: 9, backgroundColor: c.text2 }} /><T tone="secondary" style={{ flex: 1 }}>{p}</T></View>)}</View>
      {del ? <Field label="Why are you leaving? (optional)" multiline value={reason} onChangeText={setReason} maxLength={500} style={{ minHeight: 72 }} /> : null}
      <Field label="Password" secret value={password} onChangeText={(v) => { setPassword(v); setError(null); }} autoComplete="current-password" error={error} hint="Don't know it? Log out and choose Forgot password first." onSubmitEditing={() => void go()} />
      {del ? <Field label={`Type ${me?.username} to confirm`} value={typed} onChangeText={setTyped} autoCapitalize="none" autoCorrect={false} autoComplete="off" onSubmitEditing={() => void go()} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}><Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} /><Button title={del ? 'Delete account' : 'Deactivate'} variant="danger" disabled={!sure} loading={busy} onPress={() => void go()} style={{ flex: 1 }} /></View>
    </Dialog>
  );
}
