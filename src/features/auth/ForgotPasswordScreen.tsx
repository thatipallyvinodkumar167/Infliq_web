import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AtSign, CircleCheck, KeyRound } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import { api } from '@/api/endpoints';
import type { UserSummary } from '@/api/types';
import { useTheme } from '@/theme';
import { Button, Field, T } from '@/ui';
import { AuthLayout } from './AuthLayout';
import { AccountPicker, Form, FormError, OtpInput, PasswordStrength, ResendRow, TextLink } from './parts';
import { cooldownOf, looksLikePhone, passwordProblem, RESEND_SECONDS, serverMessage, useCapsLock, useCountdown } from './util';

type Step = 'who' | 'code' | 'account' | 'password' | 'done';

export default function ForgotPasswordScreen() {
  const { c } = useTheme(); const router = useRouter();
  const [step, setStep] = useState<Step>('who');
  const [id, setId] = useState(''); const [masked, setMasked] = useState<string | undefined>();
  const [code, setCode] = useState(''); const [proof, setProof] = useState<{ verificationToken?: string; code?: string }>({});
  const [accounts, setAccounts] = useState<UserSummary[]>([]); const [account, setAccount] = useState<UserSummary | null>(null);
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const caps = useCapsLock(); const resend = useCountdown();
  const identifier = id.trim();
  const go = (s: Step, message: string | null = null) => { setStep(s); setError(message); };

  const send = async () => {
    if (identifier.length < 3) return setError('Enter your username, email or mobile number.');
    setBusy(true); setError(null);
    try {
      setMasked((await api.auth.forgot(identifier)).maskedTarget);
      setCode(''); setProof({}); setAccount(null); resend.start(RESEND_SECONDS); go('code');
    } catch (e) { const wait = cooldownOf(e); if (wait && step === 'code') resend.start(wait); else setError(serverMessage(e)); } finally { setBusy(false); }
  };
  const verify = async (value = code) => {
    if (busy) return;
    if (value.length !== 6) return setError('Enter all 6 digits.');
    // The verify call rejects identifiers under 5 characters, but the reset call takes the code directly.
    if (identifier.length < 5) { setProof({ code: value }); return go('password'); }
    setBusy(true); setError(null);
    try {
      const r = await api.auth.verifyOtp(identifier, 'reset_password', value);
      setProof({ verificationToken: r.verificationToken });
      const linked = r.accounts ?? []; setAccounts(linked);
      const byUsername = !identifier.includes('@') && !looksLikePhone(identifier);
      if (byUsername) setAccount(linked.find((a) => a.username.toLowerCase() === identifier.toLowerCase()) ?? null);
      go(!byUsername && linked.length > 1 ? 'account' : 'password');
    } catch (e) { setError(serverMessage(e)); } finally { setBusy(false); }
  };
  const mismatch = password === confirm ? null : 'The passwords do not match.';
  const reset = async () => {
    setTried(true); setError(null);
    if (busy || passwordProblem(password) || mismatch) return;
    setBusy(true);
    try {
      await api.auth.reset({ identifier, ...proof, newPassword: password, confirmPassword: confirm, ...(account ? { userId: account.id } : {}) });
      go('done');
    } catch (e) {
      const k = e instanceof ApiError ? e.code : undefined;
      if (k === 'ACCOUNT_SELECTION_REQUIRED') { setAccounts((e as ApiError).data?.accounts ?? []); go('account'); }
      else if (k === 'OTP_INVALID' || k === 'OTP_LOCKED') { setCode(''); setProof({}); go('code', proof.code ? serverMessage(e) : 'Your verification expired. Request a new code.'); }
      else setError(serverMessage(e));
    } finally { setBusy(false); }
  };

  if (step === 'done') return (
    <AuthLayout title="Password changed" subtitle="Every device was logged out. Log in again with your new password.">
      <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><CircleCheck size={30} color={c.primaryText} /></View>
      <Button title="Log in" size="lg" full onPress={() => router.replace('/login' as any)} />
    </AuthLayout>
  );
  if (step === 'password') return (
    <AuthLayout title="Choose a new password" subtitle={account ? `For @${account.username}` : 'Use one you do not use anywhere else.'} onBack={() => go(accounts.length > 1 && account ? 'account' : 'who')}>
      <Form label="Choose a new password">
        <FormError>{error}</FormError>
        <View style={{ gap: 8 }}><Field label="New password" icon={KeyRound} secret autoFocus value={password} onChangeText={setPassword} autoComplete="new-password" hint={caps ? 'Caps Lock is on.' : undefined} error={tried ? passwordProblem(password) : null} onSubmitEditing={() => void reset()} /><PasswordStrength value={password} quiet={tried} /></View>
        <Field label="Confirm new password" icon={KeyRound} secret value={confirm} onChangeText={setConfirm} autoComplete="new-password" error={tried || (confirm && confirm.length >= password.length) ? mismatch : null} onSubmitEditing={() => void reset()} />
        <Button title="Change password" size="lg" full loading={busy} onPress={() => void reset()} />
      </Form>
    </AuthLayout>
  );
  if (step === 'account') return (
    <AuthLayout title="Which account?" subtitle="Choose the account that needs a new password." onBack={() => go('who')}>
      <FormError>{error}</FormError>
      <AccountPicker accounts={accounts} onPick={(a) => { setAccount(a); go('password'); }} />
    </AuthLayout>
  );
  if (step === 'code') return (
    <AuthLayout title="Enter the code" subtitle={`If an account matches${masked ? '' : ` ${identifier}`}, a 6-digit code is on its way${masked ? ` to ${masked}` : ''}.`} onBack={() => go('who')}>
      <Form label="Enter the code">
        <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} onComplete={(v) => void verify(v)} error={error} disabled={busy} />
        <Button title="Continue" size="lg" full loading={busy} onPress={() => void verify()} />
      </Form>
      <ResendRow left={resend.left} busy={busy} onResend={() => void send()} />
    </AuthLayout>
  );
  return (
    <AuthLayout title="Reset password" subtitle="Tell us which account is yours and we will send a code." onBack={() => (router.canGoBack() ? router.back() : router.replace('/login' as any))}>
      <Form label="Reset password">
        <Field label="Username, email or mobile" icon={AtSign} autoFocus value={id} onChangeText={(v) => { setId(v); setError(null); }} autoCapitalize="none" autoCorrect={false} autoComplete="username" error={error} onSubmitEditing={() => void send()} />
        <Button title="Send code" size="lg" full loading={busy} onPress={() => void send()} />
      </Form>
      <View style={{ alignItems: 'center' }}><TextLink href="/login">Back to log in</TextLink></View>
    </AuthLayout>
  );
}
