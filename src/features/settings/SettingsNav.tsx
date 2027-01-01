import React, { useState } from 'react';
import { View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { ChevronRight, LogOut } from 'lucide-react-native';
import { useAuth } from '@/auth/store';
import { useTheme } from '@/theme';
import { Avatar, Button, Confirm, T, Tap } from '@/ui';
import { SearchBox } from './parts';
import { GROUPS, type Section } from './sections';

/** The section list: sticky left pane on desktop, the whole /settings page on phones. */
export function SettingsNav({ pane }: { pane?: boolean }) {
  const { c } = useTheme(); const path = usePathname(); const router = useRouter();
  const me = useAuth((s) => s.me); const guest = useAuth((s) => s.status === 'guest'); const logout = useAuth((s) => s.logout);
  const [q, setQ] = useState(''); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => (!guest || i.open) && words.every((w) => `${i.label} ${i.body} ${i.words ?? ''}`.toLowerCase().includes(w))) })).filter((g) => g.items.length);
  const current = pane && path === '/settings' ? '/settings/personal' : path.startsWith('/settings/policy') ? '/settings/about' : path;
  const item = (i: Section, last: boolean) => {
    const on = pane && current === i.href;
    return (
      <Tap key={i.href} href={i.href} aria-current={on ? 'page' : undefined} style={[{ flexDirection: 'row', alignItems: 'center' }, pane ? { gap: 12, minHeight: 44, paddingHorizontal: 12, borderRadius: 12 } : { gap: 14, padding: 13, borderBottomWidth: last ? 0 : 1, borderColor: c.hairline }, on && { backgroundColor: c.primarySoft }]}>
        {pane ? <i.icon size={19} color={on ? c.primaryText : c.text2} /> : <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><i.icon size={19} color={c.primaryText} /></View>}
        <View style={{ flex: 1, minWidth: 0 }}><T size={pane ? 14.5 : 15} weight={on ? 'semibold' : 'medium'} color={on ? c.primaryText : c.text} numberOfLines={1}>{i.label}</T>{pane ? null : <T size={13} tone="secondary" numberOfLines={1}>{i.body}</T>}</View>
        {pane ? null : <ChevronRight size={18} color={c.muted} />}
      </Tap>
    );
  };
  return (
    <View style={{ gap: pane ? 14 : 18 }}>
      <SearchBox value={q} onChange={setQ} placeholder="Search settings" />
      {!pane && me && !q ? (
        <Tap href={`/u/${me.username}`} aria-label="View your profile" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card }}>
          <Avatar user={me} size={54} /><View style={{ flex: 1, minWidth: 0 }}><T size={16} weight="bold" numberOfLines={1}>{me.name || me.username}</T><T size={14} tone="secondary" numberOfLines={1}>@{me.username}</T></View><ChevronRight size={18} color={c.muted} />
        </Tap>
      ) : null}
      {groups.map((g) => (
        <View key={g.title} role="group" aria-label={g.title} style={{ gap: pane ? 2 : 8 }}>
          <T size={13} weight="semibold" tone="secondary" style={{ paddingHorizontal: pane ? 12 : 4, paddingBottom: pane ? 4 : 0 }}>{g.title}</T>
          {pane ? g.items.map((i) => item(i, false)) : <View style={{ borderRadius: 20, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.card, overflow: 'hidden' }}>{g.items.map((i, n) => item(i, n === g.items.length - 1))}</View>}
        </View>
      ))}
      {groups.length === 0 ? <T tone="secondary" align="center" style={{ paddingVertical: 28 }}>Nothing matches "{q.trim()}". Try another word.</T> : null}
      {guest ? <Button title="Log in" full onPress={() => router.push('/login?next=/settings' as any)} /> : (
        <Tap onPress={() => setAsk(true)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: pane ? 'flex-start' : 'center', gap: 12, height: 48, paddingHorizontal: 12, borderRadius: 12, ...(pane ? {} : { borderWidth: 1, borderColor: c.hairline }) }}><LogOut size={19} color={c.danger} /><T size={pane ? 14.5 : 15} weight="medium" tone="danger">Log out</T></Tap>
      )}
      <Confirm open={ask} onClose={() => setAsk(false)} title="Log out?" body={me ? `You will need your password to log back in as @${me.username}.` : 'You will need your password to log back in.'} action="Log out" loading={busy}
        onConfirm={() => { setBusy(true); void logout().finally(() => { setBusy(false); setAsk(false); router.replace('/login' as any); }); }} />
    </View>
  );
}
