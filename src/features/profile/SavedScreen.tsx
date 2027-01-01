import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bookmark, Heart } from 'lucide-react-native';
import { useAuth } from '@/auth/store';
import { Empty, GridSkeleton, Page, PostGrid, Tabs } from '@/ui';
import { useGappyPosts } from './lib';
import { ListStates, SavedPosts } from './ProfileGrids';

type Tab = 'saved' | 'liked';
export default function SavedScreen() {
  const status = useAuth((s) => s.status); const router = useRouter();
  const { tab: t } = useLocalSearchParams<{ tab?: string }>(); const tab: Tab = t === 'liked' ? 'liked' : 'saved';
  return (
    <Page title="Your collections" subtitle="Only you can see these." width={900}>
      {status === 'guest' ? <Empty icon={Bookmark} title="Log in to see your collections" body="Posts you save and like are kept with your account." action={{ label: 'Log in', onPress: () => router.push('/login' as any) }} />
        : status === 'loading' ? <GridSkeleton /> : <>
          <View style={{ marginBottom: 14 }}><Tabs value={tab} onChange={(k) => router.setParams({ tab: k } as any)} tabs={[{ key: 'saved', label: 'Saved', icon: (col) => <Bookmark size={18} color={col} /> }, { key: 'liked', label: 'Liked', icon: (col) => <Heart size={18} color={col} /> }]} /></View>
          {tab === 'saved' ? <SavedPosts /> : <Liked />}
        </>}
    </Page>
  );
}
function Liked() {
  const list = useGappyPosts(['feed', 'liked-grid'], '/engagement/liked', true);
  const items = list.items.filter((p) => p.isLiked !== false);
  return <ListStates list={{ ...list, items }} skeleton={<GridSkeleton />} empty={<Empty icon={Heart} title="No liked posts yet" body="Posts you like appear here so you can find them again." />}><PostGrid posts={items} /></ListStates>;
}
