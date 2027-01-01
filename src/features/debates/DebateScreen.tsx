import React, { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Clock, Lock, MessageCircle, SendHorizontal, Share2, Vote } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { ApiError, errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Debate } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { compact, plural, timeAgo } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Avatar, Card, Empty, ErrorState, IconButton, Page, SectionTitle, Skeleton, T, Tap, toast, Username } from '@/ui';
import { FollowButton } from '@/ui/FollowButton';
import { shareLink } from '../explore/share';
import { closesIn, isClosed, optionsOf } from './lib';

type Data = { debate: Debate };
export default function DebateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const router = useRouter(); const { c } = useTheme(); const { isMobile } = useLayout(); const gate = useGate(); const me = useAuth((s) => s.me); const status = useAuth((s) => s.status);
  const key = ['debates', 'detail', id]; const f = useQuery({ queryKey: key, queryFn: () => api.debates.get(id), enabled: status !== 'loading' }); const d = f.data?.debate;
  const [text, setText] = useState(''); const input = useRef<any>(null);
  useEffect(() => { document.title = `${d?.topic ?? 'Debate'} · INFLIQ`; }, [d?.topic]);
  const vote = useMutation({
    mutationFn: (i: number) => api.debates.vote(id, i),
    onMutate: (i) => {
      const before = queryClient.getQueryData<Data>(key);
      queryClient.setQueryData<Data>(key, (x) => {
        if (!x) return x;
        const n = { ...x.debate.voteCounts }; const old = x.debate.myVoteOptionIndex; if (typeof old === 'number') n[old] = Math.max(0, (n[old] ?? 1) - 1); n[i] = (n[i] ?? 0) + 1;
        return { ...x, debate: { ...x.debate, voteCounts: n, myVoteOptionIndex: i } };
      });
      return { before };
    },
    onSuccess: (r) => queryClient.setQueryData<Data>(key, (x) => x && { ...x, debate: { ...x.debate, voteCounts: r.voteCounts ?? x.debate.voteCounts } }),
    onError: (e, _, ctx) => { if (ctx?.before) queryClient.setQueryData(key, ctx.before); toast.error(errorMessage(e)); },
  });
  const comment = useMutation({ mutationFn: (body: string) => api.debates.comment(id, body), onSuccess: () => { setText(''); toast.success('Comment posted'); void queryClient.invalidateQueries({ queryKey: key }); }, onError: (e) => toast.error(errorMessage(e)) });
  if (f.isPending) return <Page back title="Debate" width={720}><View aria-busy style={{ gap: 16 }}><Skeleton w="50%" h={40} /><Skeleton h={34} /><Skeleton w="70%" h={34} /><Skeleton h={76} r={18} /><Skeleton h={76} r={18} /></View></Page>;
  if (!d) return <Page back title="Debate" width={720}>{f.error instanceof ApiError && f.error.status === 404 ? <Empty icon={Vote} title="This debate is not available" body="It may have been removed, or the link is wrong." action={{ label: 'See all debates', onPress: () => router.replace('/debates' as any) }} /> : <ErrorState error={f.error} onRetry={() => void f.refetch()} />}</Page>;
  const opts = optionsOf(d); const counts = opts.map((_, i) => Number(d.voteCounts?.[i] ?? 0)); const total = counts.reduce((a, b) => a + b, 0); const best = Math.max(...counts, 0);
  const closed = isClosed(d); const mine = typeof d.myVoteOptionIndex === 'number' ? d.myVoteOptionIndex : null; const comments = d.comments ?? []; const body = text.trim();
  const send = () => { if (body && !comment.isPending) gate('comment', () => comment.mutate(body)); };
  return (
    <Page back title="Debate" width={720} right={<IconButton label="Share debate" bg={c.elevated} onPress={() => void shareLink(`/debates/${d.id}`, d.topic)} icon={<Share2 size={18} color={c.text} />} />}>
      <View style={{ gap: 18 }}>
        {d.author ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar user={d.author} size={46} link /><View style={{ flex: 1, minWidth: 0 }}><Username user={d.author} size={15} /><T size={13} tone="secondary">{timeAgo(d.created_at)}</T></View><FollowButton userId={d.author.id} username={d.author.username} /></View> : null}
        <View style={{ gap: 6 }}>{d.category ? <T size={13} weight="bold" tone="primary">{d.category[0].toUpperCase() + d.category.slice(1)}</T> : null}<T size={isMobile ? 26 : 34} weight="bold" role="heading" aria-level={2}>{d.topic}</T></View>
        {d.description ? <T size={16} lh={26} tone="secondary">{d.description}</T> : null}
        <Card pad={isMobile ? 14 : 20} style={{ backgroundColor: c.subtle }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 6 }}>
            <T size={17} weight="bold" style={{ flex: 1 }}>{closed ? 'Final result' : mine === null ? 'Where do you stand?' : 'Your vote is in'}</T>{closed ? <Lock size={14} color={c.muted} /> : <Clock size={14} color={c.muted} />}<T size={13} tone="secondary">{closesIn(d)}</T>
          </View>
          <View role="radiogroup" aria-label={d.topic} style={{ gap: 10 }}>{opts.map((o, i) => <Option key={`${i}${o}`} label={o} count={counts[i]} pct={total ? (counts[i] / total) * 100 : 0} mine={mine === i} lead={total > 0 && counts[i] === best} disabled={closed || vote.isPending} closed={closed} onPress={() => { if (mine !== i) gate('vote', () => vote.mutate(i)); }} />)}</View>
          <T size={13} tone="secondary" style={{ marginTop: 14 }}>{plural(total, 'vote')}{closed ? '' : mine === null ? '. Choose an option to vote.' : '. Choose another option to change your vote.'}</T>
        </Card>
        <View>
          <SectionTitle>{comments.length ? `Comments (${comments.length === 50 ? '50+' : comments.length})` : 'Comments'}</SectionTitle>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginBottom: 18 }}>
            <Avatar user={me} size={40} />
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', borderRadius: 22, backgroundColor: c.elevated, paddingLeft: 16, paddingRight: 4, paddingVertical: 2 }}>
              <TextInput ref={input} aria-label="Add a comment" placeholder="Add a comment" placeholderTextColor={c.muted} value={text} onChangeText={setText} maxLength={1000} multiline rows={1}
                onKeyPress={(e) => { const n = e.nativeEvent as any; if (n.key === 'Enter' && !n.shiftKey && !n.isComposing) { e.preventDefault(); send(); } }} onFocus={() => { if (status === 'guest') { input.current?.blur(); gate('comment', () => {}); } }}
                style={{ flex: 1, minWidth: 0, minHeight: 40, maxHeight: 140, paddingVertical: 10, color: c.text, fontFamily: 'DMSans_400Regular', fontSize: 15, outlineStyle: 'none', fieldSizing: 'content' } as any} />
              <IconButton label="Post comment" disabled={!body || comment.isPending} onPress={send} icon={<SendHorizontal size={19} color={c.primaryText} />} />
            </View>
          </View>
          {comments.length ? <View style={{ gap: 18 }}>{comments.map((x) => (
            <View key={x.id} style={{ flexDirection: 'row', gap: 12 }}>
              <Avatar user={x.author} size={36} link />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{x.author ? <Username user={x.author} /> : <T size={14} weight="semibold">Account unavailable</T>}<T size={12.5} tone="secondary">{timeAgo(x.created_at)}</T>{x.side ? <T size={12.5} weight="semibold" tone="primary">{x.side}</T> : null}</View><T lh={22} style={{ overflowWrap: 'anywhere' } as any}>{x.body}</T></View>
            </View>))}</View> : <Empty icon={MessageCircle} title="No comments yet" body="Say why you voted the way you did." />}
        </View>
      </View>
    </Page>
  );
}

function Option({ label, count, pct, mine, lead, disabled, closed, onPress }: { label: string; count: number; pct: number; mine: boolean; lead: boolean; disabled: boolean; closed: boolean; onPress: () => void }) {
  const { c } = useTheme(); const [w, setW] = useState(0);
  useEffect(() => { const t = setTimeout(() => setW(pct), 40); return () => clearTimeout(t); }, [pct]);
  const inner = (<>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: 24, borderWidth: 2, borderColor: mine ? c.primary : c.border, backgroundColor: mine ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{mine ? <Check size={14} color={c.onPrimary} strokeWidth={3} /> : null}</View>
      <T size={15.5} weight="semibold" style={{ flex: 1 }}>{label}</T><T size={13} tone="secondary">{compact(count)}</T><T size={16} weight="bold" color={mine || lead ? c.primaryText : c.text2} align="right" style={{ minWidth: 44 }}>{Math.round(pct)}%</T>
    </View>
    <View style={{ height: 8, borderRadius: 8, backgroundColor: c.elevated, overflow: 'hidden' }}><View style={{ height: 8, borderRadius: 8, width: `${w}%`, backgroundColor: mine || lead ? c.primary : c.muted, transitionProperty: 'width', transitionDuration: '700ms', transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)' } as any} /></View>
  </>);
  const st = { borderRadius: 16, borderWidth: 1.5, borderColor: mine ? c.primaryText : c.hairline, backgroundColor: c.card, padding: 16, gap: 12 } as const;
  if (closed) return <View role="radio" aria-checked={mine} aria-disabled style={st}>{inner}</View>;
  return <Tap role="radio" aria-checked={mine} aria-label={`${label}, ${Math.round(pct)} percent, ${plural(count, 'vote')}`} aria-disabled={disabled} onPress={disabled ? undefined : onPress} style={st}>{inner}</Tap>;
}
