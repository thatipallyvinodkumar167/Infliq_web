import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CircleHelp, LifeBuoy, Mail } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import type { Ticket } from '@/api/types';
import { useAuth } from '@/auth/store';
import { serverMessage } from '@/features/auth/util';
import { timeAgo } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Chip, Dialog, ErrorState, Field, Row, SectionTitle, T, Tap, toast } from '@/ui';
import { Accordion, Group, LinkRow, Note, RowsSkeleton, SearchBox, SettingsPage, useLast } from './parts';

const CATEGORIES = [['account', 'My account'], ['bug', 'Something is broken'], ['safety', 'Safety'], ['billing', 'Payments'], ['feature', 'An idea'], ['general', 'Something else']] as const;
const STATUS: Record<string, string> = { open: 'Open', in_progress: 'In progress', pending: 'In progress', resolved: 'Resolved', closed: 'Closed' };
export const aboutQuery = { queryKey: ['content', 'about'], queryFn: () => api.content.about(), staleTime: 60 * 60_000 };

export default function HelpScreen() {
  const router = useRouter(); const authed = useAuth((s) => s.status === 'authed');
  const [text, setText] = useState(''); const [writing, setWriting] = useState(false);
  const topics = useQuery({ queryKey: ['content', 'help'], queryFn: () => api.content.helpTopics(), staleTime: 60 * 60_000 });
  const about = useQuery(aboutQuery); const email = about.data?.about.supportEmail;
  const s = text.trim().toLowerCase();
  const list = topics.data?.topics.filter((t) => `${t.title} ${t.description} ${t.content}`.toLowerCase().includes(s)) ?? [];
  return (
    <SettingsPage title="Help" subtitle="Find an answer, or ask our team.">
      <SearchBox value={text} onChange={setText} placeholder="Search help" />
      <SectionTitle>Topics</SectionTitle>
      {topics.error && !topics.data ? <ErrorState error={topics.error} onRetry={() => void topics.refetch()} /> : !topics.data ? <RowsSkeleton rows={4} /> : list.length === 0 ? <T tone="secondary" align="center" style={{ padding: 24 }}>No topics match "{text.trim()}". Try the questions below or contact us.</T> : (
        <Group>{list.map((t, i) => <Accordion key={t.id} title={t.title} body={t.description} last={i === list.length - 1}>{t.content}</Accordion>)}</Group>
      )}
      <View style={{ height: 12 }} />
      <Group><LinkRow href="/settings/faq" icon={CircleHelp} title="Common questions" body="Short answers to what people ask most" last /></Group>
      {authed ? <Tickets /> : null}
      <SectionTitle>Contact us</SectionTitle>
      <Note icon={LifeBuoy} title="Still need a hand?">
        <T size={14} tone="secondary">Tell us what happened and our team will reply on this page.</T>
        <Button title={authed ? 'Contact support' : 'Log in to contact support'} style={{ marginTop: 10 }} onPress={() => (authed ? setWriting(true) : router.push('/login?next=/settings/help' as any))} />
      </Note>
      {email ? <View style={{ marginTop: 12 }}><Group><Row icon={Mail} title="Email" body={email} onPress={() => void Linking.openURL(`mailto:${email}`)} last /></Group></View> : null}
      {writing ? <ContactDialog onClose={() => setWriting(false)} /> : null}
    </SettingsPage>
  );
}

function Tickets() {
  const { c } = useTheme(); const [open, setOpen] = useState<Ticket | null>(null); const shown = useLast(open);
  const q = useQuery({ queryKey: ['tickets'], queryFn: () => api.support.list() });
  const list = q.data?.tickets ?? [];
  const reply = shown?.admin_reply ?? shown?.adminReply;
  return (<>
    <SectionTitle>Your requests</SectionTitle>
    {q.error && !q.data ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <RowsSkeleton rows={2} /> : !list.length ? <T tone="secondary" size={14}>You have not contacted support yet.</T> : (
      <Group>{list.map((t, i) => { const answered = !!(t.admin_reply ?? t.adminReply); return (
        <Tap key={t.id} onPress={() => setOpen(t)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderColor: c.hairline }}>
          <View style={{ flex: 1, minWidth: 0 }}><T weight="medium" numberOfLines={1}>{t.subject}</T><T size={13} tone="secondary">Sent {timeAgo(t.created_at ?? t.createdAt)}{answered ? '  ·  We replied' : ''}</T></View>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: answered ? c.primarySoft : c.elevated }}><T size={12.5} weight="semibold" color={answered ? c.primaryText : c.text2}>{STATUS[t.status] ?? t.status}</T></View>
        </Tap>); })}</Group>
    )}
    <Dialog open={!!open} onClose={() => setOpen(null)} title={shown?.subject} width={500}>
      {shown ? (<>
        <View style={{ gap: 4 }}><T size={13} weight="semibold" tone="secondary">You wrote</T><T>{shown.description}</T></View>
        <View style={{ gap: 4, padding: 16, borderRadius: 16, backgroundColor: reply ? c.primarySoft : c.elevated }}><T size={13} weight="semibold" tone="secondary">INFLIQ support</T><T tone={reply ? 'default' : 'secondary'}>{reply || 'No reply yet. It will appear here.'}</T></View>
      </>) : null}
    </Dialog>
  </>);
}

function ContactDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [category, setCategory] = useState<string>('account'); const [subject, setSubject] = useState(''); const [description, setDescription] = useState(''); const [tried, setTried] = useState(false);
  const bad = { subject: subject.trim().length < 3 ? 'Give it a short title.' : null, description: description.trim().length < 5 ? 'Tell us a little more.' : null };
  const send = useMutation({ mutationFn: () => api.support.create({ category, subject: subject.trim(), description: description.trim() }), onSuccess: () => { toast.success('Message sent. We will reply on this page.'); void qc.invalidateQueries({ queryKey: ['tickets'] }); onClose(); } });
  return (
    <Dialog open onClose={onClose} title="Contact support" width={500}>
      <View role="group" aria-label="What is it about?" style={{ gap: 8 }}><T size={13} weight="medium" tone="secondary">What is it about?</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CATEGORIES.map(([k, l]) => <Chip key={k} label={l} active={category === k} onPress={() => setCategory(k)} />)}</View></View>
      <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={200} error={tried ? bad.subject : null} />
      <Field label="Message" multiline value={description} onChangeText={setDescription} maxLength={3000} placeholder="What happened, and what did you expect?" error={tried ? bad.description : null} hint="Never include your password or a login code." />
      {send.error ? <T tone="danger" role="alert">{serverMessage(send.error)}</T> : null}
      <Button title="Send message" size="lg" full loading={send.isPending} onPress={() => { setTried(true); if (!bad.subject && !bad.description) send.mutate(); }} />
    </Dialog>
  );
}
