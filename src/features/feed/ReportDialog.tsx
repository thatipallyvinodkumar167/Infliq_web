import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { useTheme } from '@/theme';
import { Button, Dialog, Field, T, Tap, toast } from '@/ui';

const REASONS: [string, string, string?][] = [
  ['spam', 'Spam', 'Misleading links, repeated or unwanted content'], ['harassment', 'Bullying or harassment'], ['hate_speech', 'Hate speech or symbols'],
  ['nudity', 'Nudity or sexual content'], ['violence', 'Violence or dangerous acts'], ['self_harm', 'Suicide or self-harm'], ['false_information', 'False information'],
  ['scam', 'Scam or fraud'], ['impersonation', 'Pretending to be someone else'], ['intellectual_property', 'Uses my work without permission'], ['other', 'Something else'],
];
type Props = { open: boolean; onClose: () => void; targetType: 'post' | 'story' | 'comment' | 'user' | 'community'; targetId: string };

/** Reports any kind of content. The caller gates it behind login. */
export function ReportDialog({ open, onClose, targetType, targetId }: Props) {
  const { c } = useTheme(); const [reason, setReason] = useState(''); const [details, setDetails] = useState('');
  useEffect(() => { if (open) { setReason(''); setDetails(''); } }, [open, targetId]);
  const m = useMutation({
    mutationFn: () => api.engage.report({ targetType, targetId, reason, ...(details.trim() ? { details: details.trim() } : {}) }),
    onSuccess: () => { toast.success('Report sent. Thank you for telling us.'); onClose(); }, onError: (e) => toast.error(errorMessage(e)),
  });
  const needs = reason === 'other' && details.trim().length < 5;
  return (
    <Dialog open={open} onClose={onClose} title={`Report this ${targetType === 'user' ? 'account' : targetType}`} footer={<Button title="Send report" full disabled={!reason || needs} loading={m.isPending} onPress={() => m.mutate()} />}>
      <T size={14} tone="secondary">Your report is private. The person you report will not see your name.</T>
      <View role="radiogroup" aria-label="Reason" style={{ marginHorizontal: -8 }}>
        {REASONS.map(([k, label, hint]) => {
          const on = k === reason;
          return (
            <Tap key={k} role="radio" aria-checked={on} aria-label={label} onPress={() => setReason(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 }}>
              <View style={{ width: 20, height: 20, borderRadius: 20, borderWidth: on ? 6 : 1.5, borderColor: on ? c.primaryText : c.border }} />
              <View style={{ flex: 1 }}><T size={15} weight={on ? 'semibold' : 'regular'}>{label}</T>{hint ? <T size={12.5} tone="secondary">{hint}</T> : null}</View>
            </Tap>
          );
        })}
      </View>
      {reason ? <Field label={reason === 'other' ? 'What is wrong?' : 'Add details (optional)'} value={details} onChangeText={setDetails} multiline maxLength={1000} hint={`${details.length}/1000`} /> : null}
    </Dialog>
  );
}
