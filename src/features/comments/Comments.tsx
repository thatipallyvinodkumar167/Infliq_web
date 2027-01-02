import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ScrollView, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, CornerUpLeft, Flag, MessageCircle, MessageCircleOff, MoreHorizontal, SendHorizontal, Trash2, X } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { patchPost, queryClient, useOffsetList } from '@/api/query';
import type { Comment } from '@/api/types';
import { useAuth, useGate } from '@/auth/store';
import { RichText } from '@/features/feed/RichText';
import { compact, dateTime, plural, timeAgo } from '@/lib/format';
import { font, useTheme } from '@/theme';
import { Avatar, Button, Confirm, Empty, ErrorState, FingerHeartIcon, IconButton, LikePop, LoadMore, MenuDialog, Skeleton, Spinner, T, Tap, toast, Username } from '@/ui';
import { Once, PopWhen } from '@/ui/Motion';
import { AvatarLink } from '@/features/feed/AvatarLink';
import { ReportDialog } from '@/features/feed/ReportDialog';

type Sort = 'top' | 'newest';
type Page = { items: Comment[]; hasMore?: boolean };
const LIMIT = 20;
const MAX = 1000;
const isTemp = (id: string) => id.startsWith('tmp-');
/** Comments just saved from here. Their row is drawn again with its real id, and glows once. */
const justSaved = new Set<string>();
const entrance = (id: string) => (isTemp(id) ? 'iq-fresh' : justSaved.has(id) ? 'iq-glow' : null);
const repliesKey = (postId: string, id: string) => ['comments', postId, 'replies', id];

/** Edits every cached list of this post's comments: both sort orders and open reply threads. */
const editLists = (postId: string, fn: (items: Comment[]) => Comment[]) => queryClient.setQueriesData<any>({ queryKey: ['comments', postId] }, (d: any) => {
  if (!d) return d;
  if (Array.isArray(d)) return fn(d);
  return { ...d, pages: (d.pages as Page[]).map((p) => ({ ...p, items: fn(p.items) })) };
});
const patchComment = (postId: string, id: string, fn: (c: Comment) => Partial<Comment>) => editLists(postId, (l) => (l.some((x) => x.id === id) ? l.map((x) => (x.id === id ? { ...x, ...fn(x) } : x)) : l));
const bump = (postId: string, by: number) => patchPost(postId, (p) => ({ commentsCount: Math.max(0, (p.commentsCount ?? 0) + by) }));

type Props = {
  postId: string; postAuthorId: string | null; disabled?: boolean; fill?: boolean;
  /** Scrolls with the list, above the first comment (the caption in post dialogs). */ header?: React.ReactNode;
  /** Pinned just above the composer (post actions, emoji). A function gets a way to put text in the comment box. */ above?: React.ReactNode | ((insert: (s: string) => void) => React.ReactNode); autoFocus?: boolean;
};
export const composerId = (postId: string) => `comment-${postId}`;

/** Threaded comments with composer. `fill` = take the parent's height with the composer pinned to the bottom (side panels); otherwise flows in the page. */
export function Comments({ postId, postAuthorId, disabled, fill, header, above: aboveProp, autoFocus }: Props) {
  const { c } = useTheme(); const me = useAuth((s) => s.me); const gate = useGate();
  const [sort, setSort] = useState<Sort>('top');
  const [replyTo, setReplyTo] = useState<{ root: string; username: string } | null>(null);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState<Comment | null>(null); const [target, setTarget] = useState<Comment | null>(null); const [ask, setAsk] = useState<'delete' | 'report' | null>(null);
  const insertRef = useRef<((s: string) => void) | null>(null);
  const above = typeof aboveProp !== 'function' ? aboveProp : disabled ? null : aboveProp((s) => gate('comment', () => insertRef.current?.(s)));
  const q = useOffsetList<Comment>(['comments', postId, sort], (p) => api.engage.comments(postId, { ...p, sort }).then((r) => ({ items: r.comments, hasMore: r.comments.length >= p.limit })), { limit: LIMIT, enabled: !disabled });
  const list = q.items.filter((x) => !x.parent_id);

  const add = (body: string, restore: () => void) => {
    if (!me) return;
    const parent = replyTo?.root ?? null; const tmp = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const draft: Comment = { id: tmp, post_id: postId, author_id: me.id, parent_id: parent, body, likes_count: 0, created_at: new Date().toISOString(), repliesCount: 0, isLiked: false, author: me };
    if (parent) {
      queryClient.setQueryData<Comment[]>(repliesKey(postId, parent), (d) => d && [...d, draft]);
      patchComment(postId, parent, (x) => ({ repliesCount: x.repliesCount + 1 }));
      setOpened((o) => ({ ...o, [parent]: true }));
    } else {
      (['top', 'newest'] as const).forEach((s) => queryClient.setQueryData<any>(['comments', postId, s], (d: any) => d && { ...d, pages: d.pages.map((p: Page, i: number) => (i ? p : { ...p, items: [draft, ...p.items] })) }));
    }
    bump(postId, 1); setReplyTo(null);
    api.engage.comment(postId, body, parent ?? undefined).then(({ comment }) => {
      const saved = { ...draft, ...comment, author: comment?.author ?? me, repliesCount: comment?.repliesCount ?? 0, isLiked: false };
      justSaved.add(saved.id); setTimeout(() => justSaved.delete(saved.id), 2000);
      editLists(postId, (l) => (l.some((x) => x.id === tmp) ? l.map((x) => (x.id === tmp ? saved : x)) : l));
      // The thread was not loaded yet, or a fetch replaced the optimistic row.
      if (parent && !queryClient.getQueryData<Comment[]>(repliesKey(postId, parent))?.some((x) => x.id === saved.id)) void queryClient.invalidateQueries({ queryKey: repliesKey(postId, parent) });
    }).catch((e) => {
      editLists(postId, (l) => l.filter((x) => x.id !== tmp));
      if (parent) patchComment(postId, parent, (x) => ({ repliesCount: Math.max(0, x.repliesCount - 1) }));
      bump(postId, -1); restore(); toast.error(errorMessage(e));
    });
  };
  const remove = (x: Comment) => {
    const guess = 1 + (x.repliesCount || 0);
    editLists(postId, (l) => l.filter((y) => y.id !== x.id && y.parent_id !== x.id));
    if (x.parent_id) patchComment(postId, x.parent_id, (p) => ({ repliesCount: Math.max(0, p.repliesCount - 1) }));
    bump(postId, -guess); setAsk(null);
    api.engage.deleteComment(x.id).then((r) => { if (typeof r?.removedCount === 'number') bump(postId, guess - r.removedCount); toast.success('Comment deleted'); })
      .catch((e) => { bump(postId, guess); void queryClient.invalidateQueries({ queryKey: ['comments', postId] }); toast.error(errorMessage(e)); });
  };
  const likeBusy = useRef(new Set<string>());
  const like = (x: Comment) => gate('like comments', () => {
    if (likeBusy.current.has(x.id)) return;
    likeBusy.current.add(x.id);
    const apply = (on: boolean) => patchComment(postId, x.id, (y) => ({ isLiked: on, likes_count: Math.max(0, Number(y.likes_count ?? 0) + (on ? 1 : -1)) }));
    apply(!x.isLiked);
    (x.isLiked ? api.engage.unlikeComment(x.id) : api.engage.likeComment(x.id)).catch((e) => { apply(!!x.isLiked); toast.error(errorMessage(e)); }).finally(() => likeBusy.current.delete(x.id));
  });
  const reply = (x: Comment) => gate('reply', () => {
    setReplyTo({ root: x.parent_id ?? x.id, username: x.author?.username ?? '' });
    requestAnimationFrame(() => document.getElementById(composerId(postId))?.focus());
  });
  const itemProps = { onLike: like, onReply: reply, onMenu: setMenu, postAuthorId };
  const canDelete = (x: Comment) => !!me && (x.author_id === me.id || postAuthorId === me.id);

  const composer = disabled ? null : <Composer postId={postId} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onSend={add} autoFocus={autoFocus} insertRef={insertRef} />;
  const body = disabled ? <Empty icon={MessageCircleOff} title="Comments are turned off" body="The author of this post is not taking comments." /> : (
    <View>
      {list.length > 1 || sort === 'newest' ? (
        <View role="radiogroup" aria-label="Sort comments" style={{ flexDirection: 'row', gap: 6, marginBottom: 8, marginLeft: -8 }}>
          {(['top', 'newest'] as const).map((s) => <Tap key={s} role="radio" aria-checked={sort === s} onPress={() => setSort(s)} style={{ height: 30, paddingHorizontal: 11, borderRadius: 30, justifyContent: 'center', backgroundColor: sort === s ? c.primarySoft : undefined }}><T size={13} weight="semibold" tone={sort === s ? 'primary' : 'secondary'}>{s === 'top' ? 'Top' : 'Newest'}</T></Tap>)}
        </View>
      ) : null}
      {q.isPending ? <CommentsSkeleton /> : q.isError && !list.length ? <ErrorState error={q.error} onRetry={() => { void q.refetch(); }} />
        : !list.length ? <Empty icon={MessageCircle} title="No comments yet" body="Start the conversation." />
          : <View role="list" style={{ gap: 16 }}>{list.map((x) => (
            <View key={x.id} role="listitem">
              <Item comment={x} {...itemProps} />
              {x.repliesCount > 0 ? <Replies postId={postId} root={x} open={!!opened[x.id]} onToggle={() => setOpened((o) => ({ ...o, [x.id]: !o[x.id] }))} {...itemProps} /> : null}
            </View>
          ))}</View>}
      <LoadMore enabled={q.hasNextPage && !q.isFetchNextPageError} loading={q.isFetchingNextPage} onReach={() => { void q.fetchNextPage(); }} />
      {q.isFetchNextPageError ? <Button title="Load more comments" variant="ghost" size="sm" onPress={() => { void q.fetchNextPage(); }} /> : null}
    </View>
  );
  const dialogs = (<>
    <MenuDialog open={!!menu} onClose={() => setMenu(null)} items={menu ? [
      { label: 'Reply', icon: CornerUpLeft, onPress: () => reply(menu) },
      menu.author_id !== me?.id && { label: 'Report comment', icon: Flag, danger: true, onPress: () => gate('report comments', () => { setTarget(menu); setAsk('report'); }) },
      canDelete(menu) && { label: 'Delete comment', icon: Trash2, danger: true, onPress: () => { setTarget(menu); setAsk('delete'); } },
    ] : []} />
    <Confirm open={ask === 'delete'} onClose={() => setAsk(null)} onConfirm={() => target && remove(target)} danger title="Delete this comment?" body={target?.repliesCount ? 'Its replies will be deleted too. You cannot undo this.' : 'You cannot undo this.'} action="Delete" />
    {target ? <ReportDialog open={ask === 'report'} onClose={() => setAsk(null)} targetType="comment" targetId={target.id} /> : null}
  </>);

  if (!fill) return <View style={{ gap: 18 }}>{header}{above}{composer}{body}{dialogs}</View>;
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 18, flexGrow: 1 }} keyboardShouldPersistTaps="handled">{header}{body}</ScrollView>
      {above ? <View style={{ borderTopWidth: 1, borderColor: c.hairline, paddingHorizontal: 16, paddingVertical: 8 }}>{above}</View> : null}
      {composer ? <View style={{ borderTopWidth: 1, borderColor: c.hairline, padding: 12, paddingBottom: 'max(12px, env(safe-area-inset-bottom))' as any }}>{composer}</View> : null}
      {dialogs}
    </View>
  );
}

type ItemProps = { onLike: (c: Comment) => void; onReply: (c: Comment) => void; onMenu: (c: Comment) => void; postAuthorId: string | null };
function Item({ comment: x, small, onLike, onReply, onMenu, postAuthorId }: ItemProps & { comment: Comment; small?: boolean }) {
  const { c } = useTheme(); const n = Number(x.likes_count ?? 0); const pending = isTemp(x.id);
  return (
    <Once name={entrance(x.id)}><View style={{ flexDirection: 'row', gap: 11, opacity: pending ? 0.6 : 1 }}>
      <AvatarLink user={x.author} size={small ? 28 : 36} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {x.author ? <Username user={x.author} size={13.5} /> : <T size={13.5} weight="semibold">Deleted account</T>}
          {postAuthorId && x.author_id === postAuthorId ? <View style={{ backgroundColor: c.primarySoft, borderRadius: 5, paddingHorizontal: 5 }}><T size={11} weight="semibold" tone="primary">Author</T></View> : null}
          <T size={12.5} tone="secondary" aria-label={dateTime(x.created_at)}>{pending ? 'Posting' : timeAgo(x.created_at)}</T>
        </View>
        <RichText text={x.body} size={14.5} clamp={320} />
        {pending ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -8, marginTop: 1 }}>
            <Tap onPress={() => onReply(x)} style={{ height: 28, paddingHorizontal: 8, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 5 }}><CornerUpLeft size={14} color={c.text2} /><T size={12.5} weight="semibold" tone="secondary">Reply</T></Tap>
            <IconButton size={28} label="Comment options" onPress={() => onMenu(x)} icon={<MoreHorizontal size={16} color={c.muted} />} />
          </View>
        )}
      </View>
      <Tap disabled={pending} aria-label={x.isLiked ? 'Unlike comment' : 'Like comment'} aria-pressed={x.isLiked} onPress={() => onLike(x)} style={{ alignItems: 'center', width: 34, height: 42, justifyContent: 'center', borderRadius: 12, gap: 1 }}>
        <LikePop on={!!x.isLiked}><FingerHeartIcon size={17} color={x.isLiked ? c.like : c.text2} /></LikePop>{n ? <T size={11.5} weight="medium" color={x.isLiked ? c.like : c.text2}>{compact(n)}</T> : null}
      </Tap>
    </View></Once>
  );
}

const REPLY_LIMIT = 50;
function Replies({ postId, root, open, onToggle, ...p }: ItemProps & { postId: string; root: Comment; open: boolean; onToggle: () => void }) {
  const { c } = useTheme(); const [more, setMore] = useState(false);
  const load = useCallback((offset: number) => api.engage.comments(postId, { parentId: root.id, sort: 'newest', limit: REPLY_LIMIT, offset }).then((r) => r.comments), [postId, root.id]);
  const q = useQuery({ queryKey: repliesKey(postId, root.id), queryFn: () => load(0), enabled: open });
  const items = [...(q.data ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const older = async () => {
    setMore(true);
    try {
      const next = await load(q.data?.length ?? 0);
      if (!next.length) patchComment(postId, root.id, () => ({ repliesCount: items.length }));
      queryClient.setQueryData<Comment[]>(repliesKey(postId, root.id), (d) => [...(d ?? []), ...next.filter((n) => !d?.some((x) => x.id === n.id))]);
    } catch (e) { toast.error(errorMessage(e)); } finally { setMore(false); }
  };
  const link = (label: string, icon: React.ReactNode, onPress: () => void) => <Tap onPress={onPress} aria-expanded={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 8, marginLeft: -8, borderRadius: 16, alignSelf: 'flex-start' }}>{icon}<T size={13} weight="semibold" tone="secondary">{label}</T></Tap>;
  return (
    <View style={{ marginLeft: 47, marginTop: 4, gap: 12 }}>
      {link(open ? 'Hide replies' : `View ${plural(root.repliesCount, 'reply', 'replies')}`, open ? <ChevronUp size={15} color={c.text2} /> : <ChevronDown size={15} color={c.text2} />, onToggle)}
      {!open ? null : q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => { void q.refetch(); }} /> : (<>
        {items.length >= REPLY_LIMIT && items.length < root.repliesCount ? <Button title="Show earlier replies" size="sm" variant="ghost" loading={more} onPress={() => { void older(); }} /> : null}
        {items.map((x) => <Item key={x.id} comment={x} small {...p} />)}
      </>)}
    </View>
  );
}

function Composer({ postId, replyTo, onCancelReply, onSend, autoFocus, insertRef }: { postId: string; replyTo: { root: string; username: string } | null; onCancelReply: () => void; onSend: (body: string, restore: () => void) => void; autoFocus?: boolean; insertRef: React.RefObject<((s: string) => void) | null> }) {
  const { c } = useTheme(); const { me, status } = useAuth();
  const [text, setText] = useState(''); const [focus, setFocus] = useState(false); const [h, setH] = useState(22);
  useEffect(() => {
    // Emoji go in where the cursor is, and the cursor lands after them so several can be tapped in a row.
    insertRef.current = (s) => {
      const el = document.getElementById(composerId(postId)) as HTMLTextAreaElement | null; if (!el) return;
      const from = el.selectionStart ?? el.value.length; const to = el.selectionEnd ?? from;
      const next = el.value.slice(0, from) + s + el.value.slice(to);
      if (next.length > MAX) return;
      flushSync(() => setText(next));
      el.focus(); el.setSelectionRange(from + s.length, from + s.length);
    };
    return () => { insertRef.current = null; };
  }, [insertRef, postId]);
  if (status === 'guest') return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar size={34} /><T size={14} tone="secondary"><Link href={'/login' as any}><T size={14} weight="semibold" tone="primary">Log in</T></Link> to join the conversation.</T></View>;
  const ready = !!text.trim() && !!me;
  const send = () => {
    const typed = text.trim();
    if (!ready) return;
    const body = replyTo?.username && !typed.startsWith(`@${replyTo.username}`) ? `@${replyTo.username} ${typed}` : typed;
    setText(''); setH(22);
    onSend(body, () => setText((now) => now || typed));
  };
  return (
    <View style={{ gap: 8 }}>
      {replyTo ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 46 }}><T size={13} tone="secondary" style={{ flex: 1 }} numberOfLines={1}>Replying to {replyTo.username ? `@${replyTo.username}` : 'a comment'}</T><IconButton size={28} label="Cancel reply" onPress={onCancelReply} icon={<X size={15} color={c.text2} />} /></View> : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        <View style={{ paddingBottom: 5 }}><Avatar user={me} size={34} /></View>
        <View style={{ flex: 1, minWidth: 0, borderRadius: 22, backgroundColor: c.elevated, borderWidth: 1, borderColor: focus ? c.primaryText : 'transparent', paddingHorizontal: 16, paddingVertical: 10 }}>
          <TextInput id={composerId(postId)} aria-label={replyTo ? 'Write a reply' : 'Write a comment'} placeholder={replyTo ? 'Write a reply' : 'Add a comment'} placeholderTextColor={c.muted} value={text} multiline maxLength={MAX} autoFocus={autoFocus}
            onChangeText={(v) => { setText(v); if (!v) setH(22); }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onContentSizeChange={(e) => setH(Math.min(110, Math.max(22, e.nativeEvent.contentSize.height)))}
            onKeyPress={(e: any) => { if (e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            style={{ height: h, color: c.text, fontFamily: font.regular, fontSize: 15, lineHeight: 22, padding: 0, outlineStyle: 'none', resize: 'none' } as any} />
        </View>
        <PopWhen on={ready}><Tap aria-label={replyTo ? 'Post reply' : 'Post comment'} disabled={!ready} onPress={send} hover={c.primaryPressed} style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}><SendHorizontal size={19} color="#fff" /></Tap></PopWhen>
      </View>
    </View>
  );
}

export function CommentsSkeleton({ n = 4 }: { n?: number }) {
  return <View aria-busy aria-label="Loading comments" style={{ gap: 20 }}>{Array.from({ length: n }, (_, i) => <View key={i} style={{ flexDirection: 'row', gap: 11 }}><Skeleton w={36} h={36} r={36} /><View style={{ flex: 1, gap: 8 }}><Skeleton w="32%" h={12} /><Skeleton w={i % 2 ? '58%' : '84%'} h={13} /></View></View>)}</View>;
}
