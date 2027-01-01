import React, { Suspense, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Archive, ArchiveRestore, Eye, History, MoreHorizontal, Play, Trash2 } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { api } from '@/api/endpoints';
import { errorMessage, http } from '@/api/client';
import { dropPost, queryClient, useOffsetList } from '@/api/query';
import type { Post, Story } from '@/api/types';
import { useAuth } from '@/auth/store';
import { compact } from '@/lib/format';
import { useLayout, useTheme } from '@/theme';
import { Confirm, Empty, GridSkeleton, IconButton, Img, MenuDialog, mediaThumb, Page, PostGrid, T, Tabs, Tap, toast } from '@/ui';
import { ListStates } from './ProfileGrids';

const HighlightViewer = lazy(() => import('./HighlightViewer'));
type Tab = 'posts' | 'stories';
export default function ArchiveScreen() {
  const status = useAuth((s) => s.status); const router = useRouter();
  const { tab: t } = useLocalSearchParams<{ tab?: string }>(); const tab: Tab = t === 'stories' ? 'stories' : 'posts';
  return (
    <Page title="Archive" subtitle="Hidden from your profile. Only you can see it." width={900}>
      {status === 'guest' ? <Empty icon={Archive} title="Log in to see your archive" action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} /> : status === 'loading' ? <GridSkeleton /> : <>
        <View style={{ marginBottom: 14 }}><Tabs value={tab} onChange={(k) => router.setParams({ tab: k } as any)} tabs={[{ key: 'posts', label: 'Posts', icon: (col) => <Archive size={18} color={col} /> }, { key: 'stories', label: 'Stories', icon: (col) => <History size={18} color={col} /> }]} /></View>
        {tab === 'posts' ? <ArchivedPosts /> : <StoryArchive />}
      </>}
    </Page>
  );
}

function ArchivedPosts() {
  const { isMobile } = useLayout();
  const list = useOffsetList<Post>(['feed', 'archived'], async (p) => ({ items: (await http.get<{ posts: Post[] }>('/posts/archived', p)).posts }), { limit: 12 });
  // Archived stories have their own tab.
  const items = list.items.filter((p) => p.type !== 'story');
  const [menu, setMenu] = useState<Post | null>(null); const [del, setDel] = useState<Post | null>(null); const [busy, setBusy] = useState(false);
  const restore = async (p: Post) => {
    try {
      await api.posts.update(p.id, { isArchived: false });
      dropPost(p.id); refreshLists(); toast.success('Restored to your profile');
    } catch (e) { toast.error(errorMessage(e)); }
  };
  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try { await api.posts.remove(del.id); dropPost(del.id); setDel(null); toast.success('Post deleted'); } catch (e) { toast.error(errorMessage(e)); }
    setBusy(false);
  };
  return (
    <ListStates list={{ ...list, items }} skeleton={<GridSkeleton />} empty={<Empty icon={Archive} title="No archived posts" body="Archive a post from its menu to hide it from your profile without deleting it." />}>
      <View style={{ display: 'grid', gridTemplateColumns: `repeat(${isMobile ? 2 : 3}, minmax(0, 1fr))`, gap: 6 } as any}>
        {items.map((p) => (
          <View key={p.id}>
            <PostGrid posts={[p]} columns={1} />
            <IconButton label="Post options" size={34} bg="rgba(8,8,20,0.62)" onPress={() => setMenu(p)} icon={<MoreHorizontal size={18} color="#fff" />} style={{ position: 'absolute', left: 8, top: 8 }} />
          </View>
        ))}
      </View>
      <MenuDialog open={!!menu} onClose={() => setMenu(null)} items={menu ? [
        { label: 'Restore to profile', icon: ArchiveRestore, onPress: () => void restore(menu) },
        { label: 'Delete', icon: Trash2, danger: true, onPress: () => setDel(menu) },
      ] : []} />
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={() => void remove()} loading={busy} danger title="Delete this post?" body="It will be removed from INFLIQ. You cannot undo this." action="Delete post" />
    </ListStates>
  );
}
function refreshLists() {
  void queryClient.invalidateQueries({ queryKey: ['feed'] }); void queryClient.invalidateQueries({ queryKey: ['vision'] });
}

function StoryArchive() {
  const { c } = useTheme(); const { isMobile } = useLayout(); const cols = isMobile ? 3 : 5; const me = useAuth((s) => s.me);
  const list = useOffsetList<Story>(['feed', 'story-archive'], async (p) => ({ items: (await api.posts.storyArchive(p)).stories }), { limit: 12 });
  const [open, setOpen] = useState<Story | null>(null);
  return (
    <ListStates list={list} skeleton={<GridSkeleton count={10} columns={cols} ratio={9 / 16} />} empty={<Empty icon={History} title="No archived stories" body="Your stories are kept here after 24 hours. You can add them to highlights on your profile." />}>
      <View style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 6 } as any}>
        {list.items.map((s) => {
          const day = new Date(s.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
          return (
            <Tap key={s.id} hover={false} aria-label={`Open story from ${day}, ${s.viewersCount} viewers`} onPress={() => setOpen(s)} style={{ aspectRatio: 9 / 16, borderRadius: 12, overflow: 'hidden', backgroundColor: c.elevated }}>
              <Img uri={mediaThumb(s)} alt={s.caption || `Story from ${day}`} style={StyleSheet.absoluteFill} />
              {s.media?.[0]?.kind === 'video' ? <View style={{ position: 'absolute', right: 8, top: 8 }}><Play size={16} color="#fff" fill="#fff" /></View> : null}
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 9, paddingTop: 26, backgroundImage: 'linear-gradient(transparent, rgba(0,0,0,0.7))' } as any}>
                <T size={12.5} weight="semibold" color="#fff">{day}</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Eye size={13} color="#fff" /><T size={12} color="#fff">{compact(s.viewersCount)}</T></View>
              </View>
            </Tap>
          );
        })}
      </View>
      {open && me ? <Suspense fallback={null}><HighlightViewer highlight={{ id: open.id, title: 'Story archive', stories: [open] }} user={me} onClose={() => setOpen(null)} actions={[]} /></Suspense> : null}
    </ListStates>
  );
}
