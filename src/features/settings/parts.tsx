import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { Check, ChevronDown, ChevronRight, Search, X, type LucideIcon } from 'lucide-react-native';
import { TextInput } from 'react-native';
import { api } from '@/api/endpoints';
import type { Preferences } from '@/api/types';
import { font, radius, useLayout, useTheme } from '@/theme';
import { Card, Dialog, IconButton, Page, Row, Skeleton, T, Tap, toast, Toggle } from '@/ui';
import { serverMessage } from '@/features/auth/util';

export function SettingsPage({ title, subtitle, children, right }: { title: string; subtitle?: string; children: React.ReactNode; right?: React.ReactNode }) {
  const { isDesktop } = useLayout();
  return <Page title={title} subtitle={subtitle} back={!isDesktop} width={640} right={right}>{children}</Page>;
}
/** Keeps the last value while a dialog fades out, so its text does not change on the way. */
export function useLast<T>(v: T | null): T | null { const last = useRef(v); if (v !== null) last.current = v; return last.current; }
/** Card of rows. Rows bring their own padding. */
export const Group = ({ children }: { children: React.ReactNode }) => <Card pad={0} style={{ overflow: 'hidden' }}>{children}</Card>;

export function ToggleRow({ title, body, value, onChange, disabled, last, icon }: { title: string; body?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean; last?: boolean; icon?: LucideIcon }) {
  return <Row icon={icon} title={title} body={body} last={last} right={<Toggle label={title} value={value} onChange={onChange} disabled={disabled} />} />;
}
/** Row as a real link. */
export function LinkRow({ href, last, value, ...p }: { href: string; title: string; body?: string; icon?: LucideIcon; value?: string; last?: boolean }) {
  const { c } = useTheme();
  return <Tap href={href}><Row {...p} last={last} value={value} right={<ChevronRight size={18} color={c.muted} />} /></Tap>;
}
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  const { c } = useTheme();
  return <Group>{Array.from({ length: rows }, (_, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, height: 66, borderBottomWidth: i === rows - 1 ? 0 : 1, borderColor: c.hairline }}><View style={{ flex: 1, gap: 8 }}><Skeleton w="38%" /><Skeleton w="62%" h={11} /></View><Skeleton w={46} h={26} r={26} /></View>)}</Group>;
}
export function Note({ icon: Icon, title, children, tone = 'info' }: { icon: LucideIcon; title: string; children?: React.ReactNode; tone?: 'info' | 'danger' }) {
  const { c, isDark } = useTheme();
  const bad = tone === 'danger';
  return (
    <View style={{ flexDirection: 'row', gap: 13, padding: 16, borderRadius: 18, backgroundColor: bad ? (isDark ? '#3A1A1F' : '#FEF3F2') : c.primarySoft }}>
      <Icon size={20} color={bad ? c.danger : c.primaryText} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 3 }}><T weight="semibold">{title}</T>{typeof children === 'string' ? <T size={14} tone="secondary">{children}</T> : children}</View>
    </View>
  );
}
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { c } = useTheme(); const [focus, setFocus] = useState(false);
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, borderRadius: radius.input, backgroundColor: c.elevated, paddingLeft: 14, paddingRight: 6 }, focus && ({ boxShadow: `0 0 0 2px ${c.primaryText}` } as any)]}>
      <Search size={18} color={c.muted} />
      <TextInput role={'searchbox' as any} aria-label={placeholder} placeholder={placeholder} placeholderTextColor={c.muted} value={value} onChangeText={onChange} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={{ flex: 1, minWidth: 0, height: 44, color: c.text, fontFamily: font.regular, fontSize: 15, outlineStyle: 'none' } as any} />
      {value ? <IconButton label="Clear search" size={32} onPress={() => onChange('')} icon={<X size={16} color={c.muted} />} /> : null}
    </View>
  );
}
export function Accordion({ title, body, children, last }: { title: string; body?: string; children: string; last?: boolean }) {
  const { c } = useTheme(); const [open, setOpen] = useState(false);
  return (
    <View style={{ borderBottomWidth: last ? 0 : 1, borderColor: c.hairline }}>
      <Tap aria-expanded={open} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
        <View style={{ flex: 1 }}><T weight="medium">{title}</T>{body ? <T size={13} tone="secondary">{body}</T> : null}</View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }], transitionProperty: 'transform', transitionDuration: '160ms' } as any}><ChevronDown size={18} color={c.muted} /></View>
      </Tap>
      {open ? <T tone="secondary" style={{ paddingHorizontal: 16, paddingBottom: 18, maxWidth: 580 }}>{children}</T> : null}
    </View>
  );
}

export type Option<K extends string> = { key: K; label: string; body?: string };
/** Row that opens a single-choice list. */
export function ChoiceRow<K extends string>({ title, body, value, options, onChange, last, icon }: { title: string; body?: string; value: K; options: Option<K>[]; onChange: (k: K) => void; last?: boolean; icon?: LucideIcon }) {
  const { c } = useTheme(); const [open, setOpen] = useState(false);
  return (<>
    <Row icon={icon} title={title} body={body} last={last} value={options.find((o) => o.key === value)?.label} onPress={() => setOpen(true)} />
    <Dialog open={open} onClose={() => setOpen(false)} title={title} width={400} pad={false}>
      <View role="radiogroup" aria-label={title} style={{ padding: 8 }}>
        {options.map((o) => (
          <Tap key={o.key} role="radio" aria-checked={o.key === value} onPress={() => { setOpen(false); if (o.key !== value) onChange(o.key); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14, borderRadius: 14 }}>
            <View style={{ flex: 1 }}><T weight="medium">{o.label}</T>{o.body ? <T size={13} tone="secondary">{o.body}</T> : null}</View>{o.key === value ? <Check size={19} color={c.primaryText} /> : null}
          </Tap>
        ))}
      </View>
    </Dialog>
  </>);
}

/** Optimistic write to one cached query. Writes to the same key run in order; a failure rolls back, then re-reads the server. */
export function useOptimistic<D, P>(key: QueryKey, send: (p: P) => Promise<unknown>, apply: (d: D, p: P) => D) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: send, scope: { id: JSON.stringify(key) },
    onMutate: async (p: P) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<D>(key);
      if (prev) qc.setQueryData<D>(key, apply(prev, p));
      return { prev };
    },
    onError: (e, _p, ctx) => { if (ctx?.prev) qc.setQueryData(key, ctx.prev); toast.error(serverMessage(e)); void qc.invalidateQueries({ queryKey: key }); },
  });
}

export const PREFS_KEY = ['preferences'] as const;
type PrefsData = { preferences: Preferences };
export const prefsQuery = { queryKey: PREFS_KEY, queryFn: () => api.users.preferences(), staleTime: 5 * 60_000 };
type PrefsPatch = { notifications?: Partial<Preferences['notifications']>; accessibility?: Partial<Preferences['accessibility']>; dataSaver?: boolean; language?: string };
export function useSetPrefs() {
  return useOptimistic<PrefsData, PrefsPatch>(PREFS_KEY, (p) =>
    p.notifications ? api.users.setNotifications(p.notifications) : p.accessibility ? api.users.setAccessibility(p.accessibility) : p.language ? api.users.setLanguage(p.language) : api.users.setDataSaver(!!p.dataSaver),
  ({ preferences: x }, p) => ({ preferences: {
    notifications: { ...x.notifications, ...p.notifications }, accessibility: { ...x.accessibility, ...p.accessibility },
    dataSaver: p.dataSaver ?? x.dataSaver, language: p.language ? { appLanguage: p.language } : x.language,
  } }));
}
