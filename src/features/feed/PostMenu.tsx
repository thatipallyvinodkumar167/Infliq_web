import React, { Suspense, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Ban, ExternalLink, Flag, Link2, Pencil, Trash2, VolumeX } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { dropPost, patchPost, queryClient } from '@/api/query';
import type { Post } from '@/api/types';
import { useGate } from '@/auth/store';
import { Confirm, MenuDialog, postHref, toast } from '@/ui';
import { isGhost, linkTo, useIsMine } from './lib';
import { ReportDialog } from './ReportDialog';

const EditPostDialog = React.lazy(() => import('./EditPostDialog'));
type View = 'menu' | 'edit' | 'delete' | 'block' | 'report';

const refreshFeeds = () => { void queryClient.invalidateQueries({ queryKey: ['feed'] }); void queryClient.invalidateQueries({ queryKey: ['stories'] }); };

/** "More" menu for any post type: edit / archive / delete for the author; report / mute / block / copy link for others. */
export function PostMenu({ post, open, onClose, onDeleted }: { post: Post; open: boolean; onClose: () => void; onDeleted?: () => void }) {
  const router = useRouter(); const gate = useGate(); const mine = useIsMine(post);
  const [view, setView] = useState<View>('menu'); const next = useRef(false);
  const author = isGhost(post) ? null : post.author; const noun = post.type === 'story' ? 'story' : post.type === 'vision' ? 'video' : post.type === 'short' ? 'short' : 'post';
  const Noun = noun[0].toUpperCase() + noun.slice(1);
  const finish = () => { setView('menu'); onClose(); };
  const gone = (msg: string) => { dropPost(post.id); toast.success(msg); finish(); onDeleted?.(); };
  const fail = (e: unknown) => { toast.error(errorMessage(e)); };
  // MenuDialog closes before it runs the chosen item. Wait a tick, so callers that unmount on close do not lose the follow-up dialog.
  const menuClosed = () => { next.current = false; queueMicrotask(() => { if (!next.current) finish(); }); };
  const show = (v: View) => { next.current = true; setView(v); };

  const del = useMutation({ mutationFn: () => api.posts.remove(post.id), onSuccess: () => gone(`${Noun} deleted`), onError: fail });
  const block = useMutation({ mutationFn: () => api.social.block(author!.id), onSuccess: () => { refreshFeeds(); void queryClient.invalidateQueries({ queryKey: ['stats', author!.id] }); gone(`@${author!.username} is blocked`); }, onError: fail });
  const archive = (on: boolean) => { api.posts.update(post.id, { isArchived: on }).then(() => { if (on) gone(`${Noun} archived`); else { patchPost(post.id, () => ({ is_archived: false })); void queryClient.invalidateQueries(); toast.success(`${Noun} restored`); } }).catch(fail); };
  const mute = () => api.social.mute(author!.id).then(() => {
    refreshFeeds();
    toast.success(`@${author!.username} is muted`, { label: 'Undo', run: () => { api.social.unmute(author!.id).then(refreshFeeds).catch(fail); } });
  }).catch(fail);
  const copy = () => navigator.clipboard.writeText(window.location.origin + linkTo(post)).then(() => toast.success('Link copied'), () => toast.error('Could not copy the link.'));

  return (<>
    <MenuDialog open={open && view === 'menu'} onClose={menuClosed} items={[
      mine && { label: `Edit ${noun}`, icon: Pencil, onPress: () => show('edit') },
      mine && (post.is_archived ? { label: `Restore ${noun}`, icon: ArchiveRestore, onPress: () => archive(false) } : { label: `Archive ${noun}`, icon: Archive, onPress: () => archive(true) }),
      post.type !== 'story' && { label: `Go to ${noun}`, icon: ExternalLink, onPress: () => router.push(postHref(post) as any) },
      { label: 'Copy link', icon: Link2, onPress: () => { void copy(); } },
      !mine && author && { label: `Mute @${author.username}`, icon: VolumeX, onPress: () => gate('mute accounts', () => { void mute(); }) },
      !mine && author && { label: `Block @${author.username}`, icon: Ban, danger: true, onPress: () => gate('block accounts', () => show('block')) },
      !mine && { label: 'Report', icon: Flag, danger: true, onPress: () => gate('report posts', () => show('report')) },
      mine && { label: `Delete ${noun}`, icon: Trash2, danger: true, onPress: () => show('delete') },
    ]} />
    <Confirm open={open && view === 'delete'} onClose={finish} onConfirm={() => del.mutate()} loading={del.isPending} danger title={`Delete this ${noun}?`} body="It will be removed from your profile and from every feed. You cannot undo this. To hide it for now, archive it instead." action="Delete" />
    {author ? <Confirm open={open && view === 'block'} onClose={finish} onConfirm={() => block.mutate()} loading={block.isPending} danger title={`Block @${author.username}?`} body="They will not be able to see your posts or contact you. They are not told. You can unblock them in Settings." action="Block" /> : null}
    <ReportDialog open={open && view === 'report'} onClose={finish} targetType={post.type === 'story' ? 'story' : 'post'} targetId={post.id} />
    {view === 'edit' ? <Suspense fallback={null}><EditPostDialog post={post} open={open} onClose={finish} /></Suspense> : null}
  </>);
}
