import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyRound, Mail, User } from 'lucide-react-native';
import { ApiError } from '@/api/client';
import { api } from '@/api/endpoints';
import { useAuth } from '@/auth/store';
import { useTheme } from '@/theme';
import { Button, Chip, Field, T, toast } from '@/ui';
import { celebrate } from '@/ui/Motion';
import { AuthLayout } from './AuthLayout';
import { INDIA, toE164 } from './countries';
import { Checkbox, Form, FormError, OtpInput, PasswordStrength, PhoneField, ResendRow, TextLink, UsernameField } from './parts';
import { cooldownOf, isEmail, passwordProblem, RESEND_SECONDS, safeNext, serverMessage, useCapsLock, useCountdown, useUsernameCheck, withNext } from './util';

type Channel = 'email' | 'phone';
const STEPS = ['contact', 'code', 'profile'] as const;

export default function SignupScreen() {
  const { c } = useTheme(); const router = useRouter();
  const next = safeNext(useLocalSearchParams<{ next?: string }>().next);
  const finishLogin = useAuth((s) => s.finishLogin);
  const [step, setStep] = useState<(typeof STEPS)[number]>('contact');
  const [channel, setChannel] = useState<Channel>('email');
  const [email, setEmail] = useState(''); const [country, setCountry] = useState(INDIA); const [national, setNational] = useState('');
  const [contact, setContact] = useState<{ channel: Channel; target: string; masked: string } | null>(null);
  const [code, setCode] = useState(''); const [token, setToken] = useState<string | null>(null);
  const [name, setName] = useState(''); const [username, setUsername] = useState(''); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [tried, setTried] = useState(false);
  const caps = useCapsLock(); const resend = useCountdown(); const check = useUsernameCheck(username);

  const go = (s: typeof step, message: string | null = null) => { setStep(s); setError(message); };
  const readTarget = (): { target: string } | { error: string } => {
    if (channel === 'email') return isEmail(email) ? { target: email.trim().toLowerCase() } : { error: 'Enter a valid email address.' };
    const r = toE164(country, national);
    return 'phone' in r ? { target: r.phone } : r;
  };
  const send = async () => {
    const t = readTarget();
    if ('error' in t) return setError(t.error);
    // Coming back to a contact that is already verified: carry on where they were.
    if (token && contact?.target === t.target) return go('profile');
    setBusy(true); setError(null);
    try {
      const r = await api.auth.sendOtp(channel, t.target, 'register');
      setContact({ channel, target: t.target, masked: r.maskedTarget }); setToken(null); setCode(''); resend.start(RESEND_SECONDS); go('code');
    } catch (e) {
      const wait = cooldownOf(e);
      // A code for this contact is already on its way, so let them enter it.
      if (wait && contact?.target === t.target) { resend.start(wait); go('code'); } else setError(serverMessage(e));
    } finally { setBusy(false); }
  };
  const verify = async (value = code) => {
    if (!contact || busy) return;
    if (value.length !== 6) return setError('Enter all 6 digits.');
    setBusy(true); setError(null);
    try { setToken((await api.auth.verifyOtp(contact.target, 'register', value)).verificationToken); go('profile'); } catch (e) { setError(serverMessage(e)); } finally { setBusy(false); }
  };

  const bad = {
    name: name.trim() ? (name.trim().length > 120 ? 'Use 120 characters or fewer.' : null) : 'Enter your name.',
    username: username ? null : 'Choose a username.',
    password: passwordProblem(password),
    confirm: password === confirm ? null : 'The passwords do not match.',
  };
  const register = async () => {
    setTried(true); setError(null);
    if (!contact || !token || busy || Object.values(bad).some(Boolean) || check.state === 'bad' || check.state === 'checking' || !agreed) return;
    setBusy(true);
    try {
      const r = await api.auth.register({ name: name.trim(), username, password, confirmPassword: confirm, verificationToken: token, ...(contact.channel === 'email' ? { email: contact.target } : { phone: contact.target }) });
      if (r.accessToken && r.refreshToken) celebrate('signup', name); // Covers the change to Home.
      await finishLogin(r);
      toast.success(`Welcome to INFLIQ, ${name.trim().split(/\s+/)[0]}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'OTP_INVALID') { setToken(null); setCode(''); go('contact', 'Your verification expired. Send a new code to continue.'); } else setError(serverMessage(e));
    } finally { setBusy(false); }
  };

  const at = STEPS.indexOf(step);
  const progress = (
    <View role="progressbar" aria-label={`Step ${at + 1} of 3`} aria-valuenow={at + 1} aria-valuemin={1} aria-valuemax={3} style={{ flexDirection: 'row', gap: 6 }}>
      {STEPS.map((s, i) => <View key={s} style={{ flex: 1, height: 4, borderRadius: 4, backgroundColor: i <= at ? c.primary : c.hairline }} />)}
    </View>
  );
  const login = (
    <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 6 }}><T size={14} tone="secondary">Already have an account?</T><TextLink href={withNext('/login', next)}>Log in</TextLink></View>
  );

  if (step === 'code' && contact) return (
    <AuthLayout title="Enter the code" subtitle={<T tone="secondary">We sent a 6-digit code to <T weight="semibold">{contact.target}</T>. It works for a few minutes.</T>} onBack={() => go('contact')}>
      {progress}
      <Form label="Verify your contact">
        <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} onComplete={(v) => void verify(v)} error={error} disabled={busy} />
        <Button title="Continue" size="lg" full loading={busy} onPress={() => void verify()} />
      </Form>
      <ResendRow left={resend.left} busy={busy} onResend={() => void send()} />
      {contact.channel === 'email' ? <T size={13} tone="secondary" align="center">Check your spam folder if it is not in your inbox.</T> : null}
    </AuthLayout>
  );
  if (step === 'profile') return (
    <AuthLayout title="Set up your profile" subtitle="You can change all of this later." onBack={() => go('contact')}>
      {progress}
      <Form label="Set up your profile">
        <FormError>{error}</FormError>
        <Field label="Full name" icon={User} value={name} onChangeText={setName} autoComplete="name" autoFocus error={tried ? bad.name : null} onSubmitEditing={() => void register()} />
        <UsernameField value={username} onChange={setUsername} check={check} error={tried ? bad.username : null} onSubmit={() => void register()} />
        <View style={{ gap: 8 }}>
          <Field label="Password" icon={KeyRound} secret value={password} onChangeText={setPassword} autoComplete="new-password" hint={caps ? 'Caps Lock is on.' : undefined} error={tried && bad.password ? bad.password : null} onSubmitEditing={() => void register()} />
          <PasswordStrength value={password} quiet={tried} />
        </View>
        <Field label="Confirm password" icon={KeyRound} secret value={confirm} onChangeText={setConfirm} autoComplete="new-password" error={(tried || confirm.length >= password.length) && confirm ? bad.confirm : tried ? bad.confirm : null} onSubmitEditing={() => void register()} />
        <Checkbox checked={agreed} onChange={setAgreed} error={tried && !agreed} label="I am 13 or older and agree to the Terms of Use and Privacy Policy">
          <T size={14} tone="secondary">I am 13 or older and I agree to the <TextLink newTab href="/settings/policy/terms-of-use">Terms of Use</TextLink> and <TextLink newTab href="/settings/policy/privacy-policy">Privacy Policy</TextLink>.</T>
          {tried && !agreed ? <T size={13} tone="danger" role="alert">Tick the box to continue.</T> : null}
        </Checkbox>
        <Button title="Create account" size="lg" full loading={busy} onPress={() => void register()} />
      </Form>
    </AuthLayout>
  );
  return (
    <AuthLayout title="Create your account" subtitle="We will send a code to check it is you." onBack={() => (router.canGoBack() ? router.back() : router.replace(withNext('/login', next) as any))}>
      {progress}
      <Form label="Create your account">
        <View role="group" aria-label="Sign up with" style={{ flexDirection: 'row', gap: 8 }}>
          {([['email', 'Email'], ['phone', 'Mobile number']] as const).map(([k, l]) => <Chip key={k} label={l} active={channel === k} onPress={() => { setChannel(k); setError(null); }} />)}
        </View>
        {channel === 'email'
          ? <Field key="email" label="Email address" icon={Mail} value={email} onChangeText={(v) => { setEmail(v); setError(null); }} inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect={false} placeholder="you@example.com" error={error} onSubmitEditing={() => void send()} />
          : <PhoneField key="phone" country={country} onCountry={setCountry} value={national} onChange={(v) => { setNational(v); setError(null); }} error={error} onSubmit={() => void send()} />}
        <Button title="Send code" size="lg" full loading={busy} onPress={() => void send()} />
      </Form>
      {login}
    </AuthLayout>
  );
}
