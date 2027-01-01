import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Debate } from '@/api/types';
import { useTheme } from '@/theme';
import { Button, Chip, Dialog, Field, IconButton, T, toast } from '@/ui';
import { DateField, localNow, toIso } from '../events/DateField';

/** The live API rejects more than four options. */
const MAX = 4;
const CATS = ['general', 'technology', 'culture', 'sports', 'politics', 'business', 'entertainment', 'lifestyle'];
const nice = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function DebateForm({ onClose, onDone }: { onClose: () => void; onDone: (d: Debate) => void }) {
  const { c } = useTheme(); const [topic, setTopic] = useState(''); const [description, setDescription] = useState(''); const [category, setCategory] = useState('general'); const [options, setOptions] = useState(['Agree', 'Disagree']); const [closes, setCloses] = useState(''); const [tried, setTried] = useState(false);
  const at = closes ? toIso(closes) : null; const clean = options.map((o) => o.trim());
  const topicErr = topic.trim().length < 5 ? 'Write a question of at least 5 characters.' : null;
  const optErr = clean.map((o, i) => (!o ? 'Fill in this option.' : clean.findIndex((x) => x.toLowerCase() === o.toLowerCase()) < i ? 'This option is already used.' : null));
  const closeErr = closes && (!at || new Date(at).getTime() <= Date.now()) ? 'Choose a time in the future.' : null;
  const save = useMutation({ mutationFn: () => api.debates.create({ topic: topic.trim(), description: description.trim(), category, options: clean, ...(at ? { closesAt: at } : {}) }), onSuccess: ({ debate }) => { void queryClient.invalidateQueries({ queryKey: ['debates'] }); toast.success('Debate started'); onClose(); onDone(debate); } });
  const submit = () => { setTried(true); if (!topicErr && !closeErr && !optErr.some(Boolean)) save.mutate(); };
  return (
    <Dialog open onClose={onClose} title="Start a debate" width={540} footer={<View style={{ gap: 10 }}>{save.isError ? <T size={13.5} tone="danger" role="alert">{errorMessage(save.error)}</T> : null}<Button title="Start debate" full size="lg" loading={save.isPending} onPress={submit} /></View>}>
      <Field label="Question" value={topic} onChangeText={setTopic} maxLength={240} placeholder="Should short videos replace blogs?" error={tried ? topicErr : null} hint={`${topic.length}/240`} />
      <Field label="Background (optional)" value={description} onChangeText={setDescription} maxLength={2000} multiline placeholder="Give people the context they need to decide." />
      <View style={{ gap: 10 }}>
        {options.map((o, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
            <View style={{ flex: 1 }}><Field label={`Option ${i + 1}`} value={o} maxLength={100} onChangeText={(v) => setOptions(options.map((x, j) => (j === i ? v : x)))} error={tried ? optErr[i] : null} /></View>
            {options.length > 2 ? <IconButton label={`Remove option ${i + 1}`} onPress={() => setOptions(options.filter((_, j) => j !== i))} icon={<X size={18} color={c.text2} />} style={{ marginTop: 28 }} /> : null}
          </View>
        ))}
        {options.length < MAX ? <Button title="Add option" icon={Plus} variant="ghost" size="sm" onPress={() => setOptions([...options, ''])} /> : <T size={13} tone="secondary">You can offer up to {MAX} options.</T>}
      </View>
      <View style={{ gap: 8 }}><T size={13} weight="medium" tone="secondary">Category</T><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{CATS.map((x) => <Chip key={x} label={nice(x)} active={x === category} onPress={() => setCategory(x)} />)}</ScrollView></View>
      <DateField label="Voting closes (optional)" value={closes} onChange={setCloses} min={localNow()} error={tried ? closeErr : null} hint="Leave empty to keep voting open" />
    </Dialog>
  );
}
