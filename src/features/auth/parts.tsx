import React, { useMemo, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { AtSign, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, Search } from 'lucide-react-native';
import type { UserSummary } from '@/api/types';
import { radius, useTheme } from '@/theme';
import { Avatar, Chip, Dialog, Field, T, Tap, VerifiedIcon } from '@/ui';
import { Once } from '@/ui/Motion';
import { countries, type Country } from './countries';
import { passwordProblem, passwordScore, type UsernameState } from './util';

/** A real <form>, so password managers recognise it. Fields submit through onSubmitEditing. */
export const Form = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <form aria-label={label} noValidate onSubmit={(e) => e.preventDefault()} style={{ display: 'flex', flexDirection: 'column', gap: 16, margin: 0 }}>{children}</form>
);

export function FormError({ children }: { children?: React.ReactNode }) {
  const { c, isDark } = useTheme();
  if (!children) return null;
  return (
    <Once name="iq-shake"><View role="alert" style={{ flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14, backgroundColor: isDark ? '#3A1A1F' : '#FEF3F2' }}>
      <CircleAlert size={18} color={c.danger} style={{ marginTop: 1 }} /><T size={14} tone="danger" style={{ flex: 1 }}>{children}</T>
    </View></Once>
  );
}

/** One real input laid over six boxes, so paste, one-time-code autofill and backspace all work natively. */
export function OtpInput({ value, onChange, onComplete, error, disabled, label = '6-digit code' }: { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; error?: string | null; disabled?: boolean; label?: string }) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  const change = (raw: string) => {
    const v = raw.replace(/\D/g, '').slice(0, 6);
    onChange(v);
    if (v.length === 6 && v !== value) onComplete?.(v);
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ position: 'relative', opacity: disabled ? 0.55 : 1 }}>
        <View aria-hidden style={{ flexDirection: 'row', gap: 8 }}>
          {Array.from({ length: 6 }, (_, i) => {
            const on = focus && i === Math.min(value.length, 5);
            return (
              <View key={i} style={[{ flex: 1, minWidth: 0, height: 56, borderRadius: radius.input, borderWidth: on ? 2 : 1, borderColor: error ? c.danger : on ? c.primaryText : c.border, backgroundColor: value[i] ? c.subtle : c.bg, alignItems: 'center', justifyContent: 'center' }, on && ({ boxShadow: `0 0 0 3px ${c.primarySoft}` } as any)]}>
                <T size={22} weight="semibold">{value[i] ?? ''}</T>
              </View>
            );
          })}
        </View>
        <TextInput autoFocus value={value} onChangeText={change} editable={!disabled} inputMode="numeric" autoComplete="one-time-code" aria-label={label} aria-invalid={!!error}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onSubmitEditing={() => value.length === 6 && onComplete?.(value)}
          style={{ position: 'absolute', inset: 0, color: 'transparent', caretColor: 'transparent', backgroundColor: 'transparent', fontSize: 16, letterSpacing: 40, outlineStyle: 'none' } as any} />
      </View>
      {error ? <T size={13} tone="danger" role="alert">{error}</T> : null}
    </View>
  );
}

export function ResendRow({ left, onResend, busy }: { left: number; onResend: () => void; busy?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, minHeight: 32 }}>
      <T size={14} tone="secondary">{left > 0 ? `Didn't get it? Resend in ${left}s` : "Didn't get it?"}</T>
      {left > 0 ? null : <Tap onPress={onResend} disabled={busy} style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 }}><T size={14} weight="semibold" tone="primary">{busy ? 'Sending' : 'Resend code'}</T></Tap>}
    </View>
  );
}

const WORDS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
/** `quiet` drops the advice when the field above already shows it as an error. */
export function PasswordStrength({ value, quiet }: { value: string; quiet?: boolean }) {
  const { c } = useTheme();
  if (!value && quiet) return null;
  if (!value) return <T size={13} tone="secondary">At least 8 characters, with a letter and a number.</T>;
  const s = passwordScore(value);
  const col = s <= 1 ? c.danger : s === 2 ? c.warning : c.success;
  return (
    <View aria-live="polite" style={{ gap: 6 }}>
      <View aria-hidden style={{ flexDirection: 'row', gap: 4 }}>{[1, 2, 3, 4].map((i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 4, backgroundColor: i <= s ? col : c.hairline }} />)}</View>
      <T size={13} color={col}>{WORDS[s]}<T size={13} tone="secondary">{passwordProblem(value) ? (quiet ? '' : `  ${passwordProblem(value)}`) : s < 3 ? '  A longer phrase is harder to guess.' : ''}</T></T>
    </View>
  );
}

export function UsernameField({ value, onChange, check, onSubmit, error }: { value: string; onChange: (v: string) => void; check: UsernameState; onSubmit?: () => void; error?: string | null }) {
  const { c } = useTheme();
  const bad = check.state === 'bad' ? check.message : null;
  return (
    <View style={{ gap: 10 }}>
      <Field label="Username" icon={AtSign} value={value} onChangeText={(v) => onChange(v.replace(/[^a-zA-Z0-9._]/g, '').toLowerCase().slice(0, 40))} autoCapitalize="none" autoCorrect={false} autoComplete="username" onSubmitEditing={onSubmit}
        error={error || bad} hint={check.message || 'Letters, numbers, dots and underscores.'}
        right={check.state === 'checking' ? <ActivityIndicator size="small" color={c.muted} aria-label="Checking availability" /> : check.state === 'ok' ? <CircleCheck size={19} color={c.success} /> : check.state === 'bad' ? <CircleAlert size={19} color={c.danger} /> : null} />
      {check.suggestions.length ? <View role="group" aria-label="Suggested usernames" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{check.suggestions.slice(0, 4).map((s) => <Chip key={s} label={s} onPress={() => onChange(s)} />)}</View> : null}
    </View>
  );
}

export function PhoneField({ country, onCountry, value, onChange, error, onSubmit }: { country: Country; onCountry: (c: Country) => void; value: string; onChange: (v: string) => void; error?: string | null; onSubmit?: () => void }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => { const s = q.trim().toLowerCase().replace(/^\+/, ''); return countries().filter((x) => !s || x.name.toLowerCase().includes(s) || x.dial.startsWith(s) || x.iso.toLowerCase() === s); }, [q]);
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={{ gap: 6 }}>
        <T size={13} weight="medium" tone="secondary">Country</T>
        <Tap aria-label={`Country code: ${country.name}, +${country.dial}`} aria-haspopup="dialog" onPress={() => { setQ(''); setOpen(true); }} style={{ height: 50, borderRadius: radius.input, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T size={13} weight="semibold" tone="secondary">{country.iso}</T><T weight="medium">+{country.dial}</T><ChevronDown size={16} color={c.muted} />
        </Tap>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}><Field label="Mobile number" value={value} onChangeText={(v) => onChange(v.replace(/[^\d\s()+-]/g, ''))} inputMode="tel" autoComplete="tel-national" placeholder={country.iso === 'IN' ? '98765 43210' : undefined} error={error} onSubmitEditing={onSubmit} /></View>
      <Dialog open={open} onClose={() => setOpen(false)} title="Choose your country" width={420}>
        <Field label="Search" icon={Search} value={q} onChangeText={setQ} placeholder="Country or code" autoFocus onSubmitEditing={() => { if (list[0]) { onCountry(list[0]); setOpen(false); } }} />
        <View style={{ minHeight: 260 }}>
          {list.map((x) => (
            <Tap key={x.iso} onPress={() => { onCountry(x); setOpen(false); }} aria-pressed={x.iso === country.iso} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 46, paddingHorizontal: 10, borderRadius: 10 }}>
              <T size={13} weight="semibold" tone="secondary" style={{ width: 26 }}>{x.iso}</T><T style={{ flex: 1 }} numberOfLines={1}>{x.name}</T><T tone="secondary">+{x.dial}</T>{x.iso === country.iso ? <Check size={17} color={c.primaryText} /> : null}
            </Tap>
          ))}
          {list.length === 0 ? <T tone="secondary" align="center" style={{ padding: 24 }}>No country matches that search.</T> : null}
        </View>
      </Dialog>
    </View>
  );
}

export function AccountPicker({ accounts, onPick, busyId }: { accounts: UserSummary[]; onPick: (a: UserSummary) => void; busyId?: string | null }) {
  const { c } = useTheme();
  return (
    <View style={{ borderRadius: 18, borderWidth: 1, borderColor: c.hairline, overflow: 'hidden' }}>
      {accounts.map((a, i) => (
        <Tap key={a.id} onPress={() => onPick(a)} disabled={!!busyId} aria-label={`Continue as ${a.username}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: c.hairline }}>
          <Avatar user={a} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T weight="semibold" numberOfLines={1}>{a.username}</T>{a.isVerified ? <VerifiedIcon size={14} /> : null}</View><T size={13} tone="secondary" numberOfLines={1}>{a.name}</T></View>
          {busyId === a.id ? <ActivityIndicator size="small" color={c.primaryText} /> : <ChevronRight size={18} color={c.muted} />}
        </Tap>
      ))}
    </View>
  );
}

/** The label may hold links, so only the box is the control. */
export function Checkbox({ checked, onChange, label, children, error }: { checked: boolean; onChange: (v: boolean) => void; label: string; children?: React.ReactNode; error?: boolean }) {
  const { c } = useTheme();
  const box = <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: checked ? 0 : 1.5, borderColor: error ? c.danger : c.border, backgroundColor: checked ? c.primary : c.bg, alignItems: 'center', justifyContent: 'center' }}>{checked ? <Check size={15} color="#fff" strokeWidth={3} /> : null}</View>;
  if (!children) return <Tap role="checkbox" aria-checked={checked} aria-label={label} onPress={() => onChange(!checked)} hover={false} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32, borderRadius: 8 }}>{box}<T size={14}>{label}</T></Tap>;
  return <View style={{ flexDirection: 'row', gap: 10 }}><Tap role="checkbox" aria-checked={checked} aria-label={label} onPress={() => onChange(!checked)} hover={false} style={{ alignSelf: 'flex-start', borderRadius: 7 }}>{box}</Tap><View style={{ flex: 1 }}>{children}</View></View>;
}

export const TextLink = ({ href, children, newTab, size = 14, replace }: { href: string; children: string; newTab?: boolean; size?: number; replace?: boolean }) => (
  <Link href={href as any} replace={replace} {...(newTab ? { target: '_blank', rel: 'noopener' } : {})}><T size={size} weight="semibold" tone="primary">{children}</T></Link>
);
