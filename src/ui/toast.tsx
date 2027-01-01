import React from 'react';
import { Pressable, View } from 'react-native';
import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { create } from 'zustand';
import { T } from './Text';

type Item = { id: number; kind: 'success' | 'error'; text: string; action?: { label: string; run: () => void } };
const useToasts = create<{ items: Item[] }>(() => ({ items: [] }));
let n = 0;
const drop = (id: number) => useToasts.setState((s) => ({ items: s.items.filter((x) => x.id !== id) }));
const push = (kind: Item['kind'], text: string, action?: Item['action']) => {
  const id = ++n;
  useToasts.setState((s) => ({ items: [...s.items.filter((x) => x.text !== text).slice(-2), { id, kind, text, action }] }));
  setTimeout(() => drop(id), kind === 'error' ? 6000 : 3500);
};
export const toast = { success: (t: string, action?: Item['action']) => push('success', t, action), error: (t: string, action?: Item['action']) => push('error', t, action) };

export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    <View aria-live="polite" style={{ position: 'fixed' as any, bottom: 84, left: 16, right: 16, alignItems: 'center', gap: 8, zIndex: 1000, pointerEvents: 'box-none' }}>
      {items.map((t) => (
        <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#101828', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16, maxWidth: 460 }}>
          {t.kind === 'success' ? <CircleCheck size={18} color="#32D583" /> : <CircleAlert size={18} color="#F97066" />}
          <T size={14} weight="medium" color="#fff" style={{ flexShrink: 1 }}>{t.text}</T>
          {t.action && <Pressable role="button" onPress={() => { t.action!.run(); drop(t.id); }}><T size={14} weight="bold" color="#C4ABFF">{t.action.label}</T></Pressable>}
        </View>
      ))}
    </View>
  );
}
