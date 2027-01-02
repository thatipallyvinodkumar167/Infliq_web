import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { X } from 'lucide-react-native';
import type { Post } from '@/api/types';
import { compact } from '@/lib/format';
import { radius, useLayout, useTheme } from '@/theme';
import { IconButton, T } from '@/ui';
import { Comments } from '@/features/comments/Comments';
import { useReaction } from './lib';
import { EmojiRow } from './PostActions';
import { PostMedia } from './PostMedia';
import { PostPanel } from './PostPanel';

/** Comments for a feed card: media and conversation side by side on larger screens, a sheet on phones. */
export default function PostDialog({ post, open, onClose }: { post: Post; open: boolean; onClose: () => void }) {
  const { c } = useTheme(); const { isMobile, width, height } = useLayout(); const { like } = useReaction(post);
  const hasStage = !!post.media?.length || !!post.caption || !!post.audio_track?.title;
  const panel = width < 1000 ? 340 : 420;
  const w = hasStage ? Math.min(width - 96, 1220) : 520; const h = Math.min(height - 56, 860);
  return (
    <Modal visible={open} transparent animationType={isMobile ? 'slide' : 'fade'} onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: isMobile ? 'flex-end' : 'center', alignItems: 'center' }}>
        <Pressable aria-label="Close" tabIndex={-1} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay, cursor: 'default' } as any]} />
        {isMobile ? (
          <View style={{ width: '100%', height: '78dvh' as any, backgroundColor: c.card, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, overflow: 'hidden' }}>
            <View style={{ alignItems: 'center', paddingTop: 10 }}><View style={{ width: 46, height: 4, borderRadius: 4, backgroundColor: c.border }} /></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', height: 48, paddingLeft: 18, paddingRight: 8, borderBottomWidth: 1, borderColor: c.hairline }}>
              <T size={16} weight="bold" role="heading" aria-level={2} style={{ flex: 1 }}>Comments{post.commentsCount ? ` · ${compact(post.commentsCount)}` : ''}</T>
              <IconButton label="Close" onPress={onClose} icon={<X size={20} color={c.text} />} />
            </View>
            <Comments fill postId={post.id} postAuthorId={post.author_id} disabled={post.commentsDisabled} above={(insert) => <EmojiRow onPick={insert} />} />
          </View>
        ) : (<>
          <View role="dialog" aria-label="Post" style={{ width: w, height: h, flexDirection: 'row', backgroundColor: c.card, borderRadius: 22, overflow: 'hidden' }}>
            {hasStage ? <View style={{ flex: 1, minWidth: 0, backgroundColor: '#07080F' }}><PostMedia post={post} fill rounded={0} eager onLike={like} /></View> : null}
            <View style={hasStage ? { width: panel, borderLeftWidth: 1, borderColor: c.hairline } : { flex: 1 }}><PostPanel post={post} onDeleted={onClose} /></View>
          </View>
          <View style={{ position: 'absolute', top: 14, right: 14 }}><IconButton label="Close" onPress={onClose} bg="rgba(12,12,24,0.55)" icon={<X size={20} color="#fff" />} /></View>
        </>)}
      </View>
    </Modal>
  );
}
