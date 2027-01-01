import React, { useId } from 'react';
import { View } from 'react-native';
import { radius, useTheme } from '@/theme';
import { T } from '@/ui';

/** Native date and time picker. Value is the browser's local "YYYY-MM-DDTHH:mm". */
export function DateField({ label, value, onChange, min, error, hint }: { label: string; value: string; onChange: (v: string) => void; min?: string; error?: string | null; hint?: string }) {
  const { c, isDark } = useTheme(); const id = useId();
  return (
    <View style={{ gap: 6, flex: 1, minWidth: 200 }}>
      <T size={13} weight="medium" tone="secondary">{label}</T>
      {React.createElement('input', { type: 'datetime-local', 'aria-label': label, 'aria-invalid': !!error, 'aria-describedby': id, value, min, onChange: (e: any) => onChange(e.target.value), style: { boxSizing: 'border-box', width: '100%', height: 48, borderRadius: radius.input, border: `1px solid ${error ? c.danger : c.border}`, background: c.bg, color: c.text, padding: '0 14px', font: '400 15px DMSans_400Regular, sans-serif', colorScheme: isDark ? 'dark' : 'light' } })}
      <View id={id}>{error || hint ? <T size={13} tone={error ? 'danger' : 'secondary'} role={error ? 'alert' : undefined}>{error || hint}</T> : null}</View>
    </View>
  );
}
export const localNow = (plusMs = 0) => { const d = new Date(Date.now() + plusMs); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
export const toIso = (local: string) => { const d = new Date(local); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
