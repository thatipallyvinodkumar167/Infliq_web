import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Clapperboard, FileClock, Ghost, Image as ImageIcon, CirclePlay, Lock, Radio, ShieldCheck, Video, type LucideIcon } from 'lucide-react-native';
import { useAuth } from '@/auth/store';
import { useTheme } from '@/theme';
import { Button, Dialog, T, Tap } from '@/ui';

type Item = { icon: LucideIcon; title: string; body: string; href: string; tag?: string };
const ITEMS: Item[] = [
  { icon: ImageIcon, title: 'Post', body: 'Up to 10 photos and videos', href: '/create/post' },
  { icon: Clapperboard, title: 'Short', body: 'Vertical video, up to 3 minutes', href: '/create/short' },
  { icon: Video, title: 'Vision', body: 'Long video, up to 4 hours', href: '/create/vision' },
  { icon: CirclePlay, title: 'Story', body: 'Disappears after 24 hours', href: '/create/story' },
  { icon: Ghost, title: 'Ghost note', body: 'Anonymous text, gone in 24 hours', href: '/create/ghost_note' },
];

export default function CreateMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme(); const router = useRouter();
  const verified = useAuth((s) => !!s.me?.isVerified);
  const [why, setWhy] = useState(false);
  const go = (href: string) => { onClose(); router.push(href as any); };
  const row = (i: Item, onPress = () => go(i.href), end: React.ReactNode = <ChevronRight size={18} color={c.muted} />) => (
    <Tap key={i.title} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 16 }}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><i.icon size={22} color={c.primaryText} /></View>
      <View style={{ flex: 1, minWidth: 0 }}><T weight="semibold">{i.title}</T><T size={13} tone="secondary">{i.body}</T></View>
      {i.tag ? <View style={{ backgroundColor: c.elevated, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}><T size={12} weight="medium" tone="secondary">{i.tag}</T></View> : end}
    </Tap>
  );
  return (
    <Dialog open={open} onClose={onClose} title="Create" width={420} pad={false}>
      <View style={{ padding: 8 }}>
        {ITEMS.map((i) => row(i))}
        {row({ icon: ShieldCheck, title: 'Verified voice', body: 'Statements from verified accounts', href: '/create/verified_voice' }, verified ? undefined : () => setWhy(!why), verified ? undefined : <Lock size={17} color={c.primaryText} aria-label="Locked" />)}
        {why && !verified ? (
          <View style={{ marginHorizontal: 12, marginVertical: 6, padding: 16, gap: 12, borderRadius: 16, backgroundColor: c.primarySoft }}>
            <T size={14}>Only verified accounts can post here, so readers know who is speaking. Apply for verification to unlock it.</T>
            <Button title="Apply for verification" size="sm" onPress={() => go('/settings/verified')} />
          </View>
        ) : null}
        {row({ icon: Radio, title: 'Go live', body: 'Stream to your followers', href: '/live', tag: 'Coming soon' })}
        <View style={{ height: 1, backgroundColor: c.hairline, marginVertical: 8, marginHorizontal: 12 }} />
        {row({ icon: FileClock, title: 'Drafts and scheduled', body: 'Finish what you started', href: '/drafts' })}
      </View>
    </Dialog>
  );
}
