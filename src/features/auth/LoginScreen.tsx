import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AtSign, KeyRound } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import { api } from '@/api/endpoints';
import type { LoginResult, UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';
import { useTheme } from '@/theme';
import { Button, Field, T, Tap, toast } from '@/ui';
import { celebrate } from '@/ui/Motion';
import { AuthLayout } from './AuthLayout';
import { AccountPicker, Checkbox, Form, FormError, OtpInput, ResendRow, TextLink } from './parts';
import { cooldownOf, RESEND_SECONDS, safeNext, serverMessage, useCapsLock, useCountdown, withNext } from './util';

type Step = { at: 'password' } | { at: 'account'; token: string; accounts: UserSummary[] } | { at: 'code'; token: string; sentTo?: string };

export default function LoginScreen() {
  const { c } = useTheme(); const router = useRouter();
  const next = safeNext(useLocalSearchParams<{ next?: string }>().next);
  const finishLogin = useAuth((s) => s.finishLogin);
  const [id, setId] = useState(''); const [password, setPassword] = useState(''); const [remember, setRemember] = useState(true);
  const [step, setStep] = useState<Step>({ at: 'password' });
  const [picked, setPicked] = useState<string | null>(null);
  const [code, setCode] = useState(''); const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false); const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null); const [missing, setMissing] = useState<{ id?: string; password?: string }>({});
  const caps = useCapsLock(); const resend = useCountdown();

  const restart = (message?: string) => { setStep({ at: 'password' }); setPicked(null); setCode(''); setRecovery(false); setError(message ?? null); };
  const accept = async (r: LoginResult) => {
    if (r.accountSelectionRequired && r.selectionToken) return setStep({ at: 'account', token: r.selectionToken, accounts: r.accounts ?? [] });
    if (r.twoFactorRequired && r.challengeToken) { setCode(''); resend.start(RESEND_SECONDS); return setStep({ at: 'code', token: r.challengeToken, sentTo: r.maskedTarget }); }
    if (r.accessToken && r.refreshToken) celebrate('login', r.user?.name); // Covers the change to Home.
    await finishLogin(r); // AuthLayout then sends signed-in people to `next`.
    if ((r as { restoredFromPendingDeletion?: boolean }).restoredFromPendingDeletion) toast.success('Welcome back. Your scheduled account deletion was cancelled.');
  };
  const run = async (fn: () => Promise<LoginResult>) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await accept(await fn()); } catch (e) {
      const codeName = e instanceof ApiError ? e.code : undefined;
      if (codeName === 'SELECTION_EXPIRED' || codeName === 'MFA_EXPIRED') restart('That took too long, so we stopped for your security. Log in again.');
      else setError(codeName === 'INVALID_CREDENTIALS' ? 'That username or password is not right. Check both and try again.' : serverMessage(e));
    } finally { setBusy(false); }
  };

  const submit = () => {
    const m = { id: id.trim() ? undefined : 'Enter your username, email or mobile number.', password: password ? undefined : 'Enter your password.' };
    setMissing(m);
    if (!m.id && !m.password) void run(() => api.auth.login(id.trim(), password, remember));
  };
  const pick = (a: UserSummary) => { if (step.at !== 'account') return; setPicked(a.id); void run(() => api.auth.selectAccount(step.token, a.id)); };
  const verify = (value = code) => {
    if (step.at !== 'code') return;
    const v = value.trim().toUpperCase();
    if (recovery ? !/^[A-F0-9]{4}-[A-F0-9]{4}$/.test(v) : !/^\d{6}$/.test(v)) return setError(recovery ? 'Recovery codes look like A1B2-C3D4.' : 'Enter all 6 digits.');
    void run(() => api.auth.verify2fa(step.token, v));
  };
  /** The challenge has no resend call: logging in again issues a new challenge and a new code. */
  const sendAgain = async () => {
    setResending(true); setError(null);
    try {
      let r = await api.auth.login(id.trim(), password, remember);
      if (r.accountSelectionRequired && r.selectionToken && picked) r = await api.auth.selectAccount(r.selectionToken, picked);
      await accept(r);
    } catch (e) { const wait = cooldownOf(e); if (wait) resend.start(wait); else setError(serverMessage(e)); } finally { setResending(false); }
  };

  if (step.at === 'account') return (
    <AuthLayout title="Choose an account" subtitle="These accounts share the details you entered." onBack={() => restart()}>
      <FormError>{error}</FormError>
      <AccountPicker accounts={step.accounts} onPick={pick} busyId={busy ? picked : null} />
    </AuthLayout>
  );
  if (step.at === 'code') return (
    <AuthLayout title="Two-factor authentication" onBack={() => restart()} subtitle={recovery ? 'Enter one of the recovery codes you saved. Each works once.' : `Enter the 6-digit code we sent${step.sentTo ? ` to ${step.sentTo}` : ''}.`}>
      <Form label="Two-factor authentication">
        {recovery
          ? <Field key="recovery" label="Recovery code" icon={KeyRound} autoFocus value={code} placeholder="XXXX-XXXX" autoCapitalize="characters" autoComplete="off" autoCorrect={false} error={error} onSubmitEditing={() => verify()}
              onChangeText={(v) => { const h = v.toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 8); setCode(h.length > 4 ? `${h.slice(0, 4)}-${h.slice(4)}` : h); setError(null); }} />
          : <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} onComplete={verify} error={error} disabled={busy} />}
        <Button title="Verify and log in" size="lg" full loading={busy} onPress={() => verify()} />
      </Form>
      <View style={{ gap: 4 }}>
        {recovery ? null : <ResendRow left={resend.left} busy={resending} onResend={() => void sendAgain()} />}
        <Tap onPress={() => { setRecovery(!recovery); setCode(''); setError(null); }} style={{ alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 }}><T size={14} weight="semibold" tone="primary">{recovery ? 'Use a 6-digit code instead' : 'Use a recovery code instead'}</T></Tap>
      </View>
    </AuthLayout>
  );
  return (
    <AuthLayout title="Log in" subtitle="Good to see you again." hero>
      <Form label="Log in">
        <FormError>{error}</FormError>
        <Field label="Username, email or mobile" placeholder="Enter username, email or mobile" icon={AtSign} value={id} onChangeText={(v) => { setId(v); setMissing({}); }} autoCapitalize="none" autoCorrect={false} autoComplete="username" error={missing.id} onSubmitEditing={submit} />
        <Field label="Password" placeholder="Enter your password" icon={KeyRound} secret value={password} onChangeText={(v) => { setPassword(v); setMissing({}); }} autoComplete="current-password" error={missing.password} hint={caps ? 'Caps Lock is on.' : undefined} onSubmitEditing={submit} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <Checkbox checked={remember} onChange={setRemember} label="Remember me" /><TextLink href="/forgot-password">Forgot password?</TextLink>
        </View>
        <Button title="Log in" size="lg" full loading={busy} onPress={submit} />
      </Form>
      <View style={{ gap: 12, paddingTop: 18, borderTopWidth: 1, borderColor: c.hairline }}>
        <T size={14} tone="secondary" align="center">New to INFLIQ?</T>
        <Button title="Create new account" size="lg" variant="secondary" full onPress={() => router.push(withNext('/signup', next) as any)} />
      </View>
    </AuthLayout>
  );
}
