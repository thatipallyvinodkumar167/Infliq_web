import React, { useEffect, useRef, useState } from 'react';
import { Modal, View } from 'react-native';
import { ChevronLeft, ChevronRight, MoreHorizontal, Pause, Play, Volume2, VolumeX, X, type LucideIcon } from 'lucide-react-native';
import type { Highlight, Profile } from '@/api/types';
import { timeAgo } from '@/lib/format';
import { DarkZone, useLayout } from '@/theme';
import { Avatar, Button, IconButton, Img, MenuDialog, T, Tap } from '@/ui';
import { VideoPlayer, useSound } from '@/video/VideoPlayer';

const IMAGE_MS = 5000;
type Action = { label: string; icon: LucideIcon; onPress: () => void };
export default function HighlightViewer({ highlight, user, onClose, actions }: { highlight: Highlight; user: Profile; onClose: () => void; actions: Action[] }) {
  const { isMobile, width, height } = useLayout();
  const stories = highlight.stories ?? [];
  const [i, setI] = useState(0); const [progress, setProgress] = useState(0); const [paused, setPaused] = useState(false); const [menu, setMenu] = useState(false); const [failed, setFailed] = useState(false);
  const { muted, toggle } = useSound();
  const s = stories[i]; const m = s?.media?.[0]; const video = m?.kind === 'video';
  const go = (d: 1 | -1) => {
    if (d === 1 && i >= stories.length - 1) return onClose();
    setFailed(false); setProgress(0); setI(Math.max(0, i + d));
  };
  const goRef = useRef(go); goRef.current = go;
  const stopped = paused || menu;

  useEffect(() => {
    if (video || stopped) return;
    const t = setInterval(() => setProgress((p) => Math.min(1, p + 100 / IMAGE_MS)), 100);
    return () => clearInterval(t);
  }, [video, stopped, i]);
  useEffect(() => { if (!video && progress >= 1) goRef.current(1); }, [progress, video]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goRef.current(1); else if (e.key === 'ArrowLeft') goRef.current(-1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  if (!s) return null;

  const stageH = isMobile ? height : Math.min(height - 48, 860); const stageW = isMobile ? width : Math.min(stageH * (9 / 16), width - 160);
  const white = (I: LucideIcon, size = 20) => <I size={size} color="#fff" />;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <DarkZone>
        <View role="dialog" aria-label={`Highlight ${highlight.title}`} style={{ flex: 1, backgroundColor: isMobile ? '#000' : 'rgba(4,5,12,0.94)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
          {!isMobile ? <IconButton label="Previous story" size={46} bg="rgba(255,255,255,0.14)" disabled={i === 0} onPress={() => go(-1)} icon={white(ChevronLeft, 24)} /> : null}
          <View style={{ width: stageW, height: stageH, borderRadius: isMobile ? 0 : 20, overflow: 'hidden', backgroundColor: '#000' }}>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
              {m && !failed ? (video
                ? <VideoPlayer key={s.id} hls={m.hls_url} src={m.cdn_url} poster={m.thumbnail_url} active={!stopped} fit="contain" label={s.caption || highlight.title} onTime={(t, d) => setProgress(d ? t / d : 0)} onEnded={() => go(1)} onError={() => setFailed(true)} />
                : <Img key={s.id} uri={m.cdn_url} alt={s.caption || `Story in ${highlight.title}`} fit="contain" eager style={{ width: '100%', height: '100%', backgroundColor: '#000' }} />)
                : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}><T color="#fff" align="center">{failed ? 'This video could not be played.' : s.caption || 'This story has no media.'}</T>{failed ? <Button title="Next story" variant="secondary" size="sm" onPress={() => go(1)} /> : null}</View>}
            </View>
            {!failed ? <>
              <Tap aria-label="Previous story" tabIndex={-1} hover={false} onPress={() => go(-1)} style={{ position: 'absolute', left: 0, top: 80, bottom: 90, width: '35%' }} />
              <Tap aria-label="Next story" tabIndex={-1} hover={false} onPress={() => go(1)} style={{ position: 'absolute', right: 0, top: 80, bottom: 90, width: '50%' }} />
            </> : null}
            <View style={{ padding: 12, gap: 10, backgroundImage: 'linear-gradient(rgba(0,0,0,0.6), transparent)' } as any}>
              <View style={{ flexDirection: 'row', gap: 4 }} aria-hidden>{stories.map((x, n) => <View key={x.id} style={{ flex: 1, height: 3, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' }}><View style={{ height: 3, width: `${n < i ? 100 : n > i ? 0 : progress * 100}%`, backgroundColor: '#fff' }} /></View>)}</View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <Avatar user={user} size={34} />
                <View style={{ flex: 1, minWidth: 0 }}><T size={14} weight="semibold" color="#fff" numberOfLines={1}>{highlight.title}</T><T size={12.5} color="rgba(255,255,255,0.8)" numberOfLines={1}>{user.username} · {timeAgo(s.created_at)}</T></View>
                {video ? <IconButton size={36} label={muted ? 'Turn sound on' : 'Turn sound off'} onPress={toggle} icon={white(muted ? VolumeX : Volume2)} /> : null}
                <IconButton size={36} label={paused ? 'Play' : 'Pause'} onPress={() => setPaused(!paused)} icon={white(paused ? Play : Pause)} />
                {actions.length ? <IconButton size={36} label="Highlight options" onPress={() => setMenu(true)} icon={white(MoreHorizontal)} /> : null}
                <IconButton size={36} label="Close" onPress={onClose} icon={white(X, 22)} />
              </View>
            </View>
            {s.caption && m ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 18, paddingTop: 40, backgroundImage: 'linear-gradient(transparent, rgba(0,0,0,0.7))' } as any}><T size={14.5} color="#fff" numberOfLines={4}>{s.caption}</T></View> : null}
          </View>
          {!isMobile ? <IconButton label="Next story" size={46} bg="rgba(255,255,255,0.14)" onPress={() => go(1)} icon={white(ChevronRight, 24)} /> : null}
        </View>
      </DarkZone>
      <MenuDialog open={menu} onClose={() => setMenu(false)} items={actions} />
    </Modal>
  );
}
