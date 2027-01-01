import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Globe, Lock, Users } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { patchPost } from '@/api/query';
import type { Post, Visibility } from '@/api/types';
import { useTheme } from '@/theme';
import { Button, Chip, Dialog, Field, T, toast, Toggle } from '@/ui';
import { hashtagsIn } from './lib';

const WHO = [['public', 'Everyone', Globe], ['followers', 'Followers', Users], ['private', 'Only me', Lock]] as const;

export default function EditPostDialog({ post, open, onClose }: { post: Post; open: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const initial = () => ({ caption: post.caption ?? '', location: post.location ?? '', visibility: post.visibility, hideLikeCount: !!post.hideLikeCount, hideShareCount: !!post.hideShareCount, commentsDisabled: !!post.commentsDisabled });
  const [f, setF] = useState(initial);
  // Start from the current post each time the dialog opens; edits are kept if saving fails.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) setF(initial()); }, [open, post.id]);
  const m = useMutation({
    mutationFn: () => {
      const caption = f.caption.trim();
      const body = { ...f, caption, location: f.location.trim(), ...(caption !== post.caption ? { hashtags: hashtagsIn(caption) } : {}) };
      return api.posts.update(post.id, body).then(() => body);
    },
    onSuccess: (body) => { patchPost(post.id, () => body); toast.success('Changes saved'); onClose(); }, onError: (e) => toast.error(errorMessage(e)),
  });
  const empty = !f.caption.trim() && !post.media?.length && !post.title;
  const row = (key: 'hideLikeCount' | 'hideShareCount' | 'commentsDisabled', label: string, body: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><View style={{ flex: 1 }}><T weight="medium">{label}</T><T size={13} tone="secondary">{body}</T></View><Toggle label={label} value={f[key]} onChange={(v) => setF((s) => ({ ...s, [key]: v }))} /></View>
  );
  return (
    <Dialog open={open} onClose={onClose} title="Edit post" width={520} footer={<Button title="Save changes" full loading={m.isPending} disabled={empty} onPress={() => m.mutate()} />}>
      <Field label="Caption" multiline value={f.caption} maxLength={2200} onChangeText={(caption) => setF((s) => ({ ...s, caption }))} error={empty ? 'A post without a photo or video needs some text.' : undefined} hint={`${f.caption.length}/2200`} />
      <Field label="Location" value={f.location} maxLength={140} onChangeText={(location) => setF((s) => ({ ...s, location }))} placeholder="Add a place" />
      <View style={{ gap: 8 }}>
        <T size={13} weight="medium" tone="secondary">Who can see this</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{WHO.map(([k, label, Icon]) => <Chip key={k} label={label} active={f.visibility === k} onPress={() => setF((s) => ({ ...s, visibility: k as Visibility }))} icon={<Icon size={15} color={f.visibility === k ? c.onPrimary : c.text} />} />)}</View>
      </View>
      <View style={{ gap: 16, marginTop: 6 }}>
        {row('hideLikeCount', 'Hide like count', 'Only you will see how many likes this gets.')}
        {row('hideShareCount', 'Hide share count', 'Only you will see how often this is shared.')}
        {row('commentsDisabled', 'Turn off comments', 'Nobody can add new comments.')}
      </View>
    </Dialog>
  );
}
