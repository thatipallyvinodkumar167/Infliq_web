import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LifeBuoy } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { ErrorState, SectionTitle, T } from '@/ui';
import { Accordion, Group, LinkRow, RowsSkeleton, SearchBox, SettingsPage } from './parts';

export default function FaqScreen() {
  const [text, setText] = useState(''); const s = text.trim().toLowerCase();
  const q = useQuery({ queryKey: ['content', 'faqs'], queryFn: () => api.content.faqs(), staleTime: 60 * 60_000 });
  const list = q.data?.faqs.filter((f) => `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(s)) ?? [];
  const groups = [...new Set(list.map((f) => f.category))];
  return (
    <SettingsPage title="Questions" subtitle="Quick answers to what we hear most.">
      <SearchBox value={text} onChange={setText} placeholder="Search questions" />
      {q.error && !q.data ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : !q.data ? <View style={{ marginTop: 24 }}><RowsSkeleton /></View> : (<>
        {groups.map((g) => { const items = list.filter((f) => f.category === g); return <View key={g}><SectionTitle>{g}</SectionTitle><Group>{items.map((f, i) => <Accordion key={f.id} title={f.question} last={i === items.length - 1}>{f.answer}</Accordion>)}</Group></View>; })}
        {list.length === 0 ? <T tone="secondary" align="center" style={{ padding: 32 }}>No questions match "{text.trim()}".</T> : null}
        <SectionTitle>Not here?</SectionTitle><Group><LinkRow href="/settings/help" icon={LifeBuoy} title="Go to help" body="Browse topics or contact support" last /></Group>
      </>)}
    </SettingsPage>
  );
}
