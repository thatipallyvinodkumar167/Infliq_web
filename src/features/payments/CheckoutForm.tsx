import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Check, IndianRupee, Lock, Mail, Phone, Search, UserRound } from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { queryClient } from '@/api/query';
import type { Post, UserSummary } from '@/api/types';
import { useAuth } from '@/auth/store';
import { useAuthorPosts, useDebounced } from '@/features/profile/lib';
import { storage } from '@/lib/storage';
import { useTheme } from '@/theme';
import { Button, Chip, Field, GridSkeleton, Img, mediaThumb, Skeleton, T, Tap, UserRow } from '@/ui';
import { indianMobile, LAST_ORDER, ORDERS_KEY, PURPOSES, rupees, TIERS, trustedCheckout, type Purpose, type Tier } from './lib';

const MAX_RUPEES = 100_000;
type Errors = Partial<Record<'amount' | 'target' | 'name' | 'email' | 'phone', string>>;

/** One checkout for every purpose. `tier` fixes it to a single badge (Verified screen). */
export function CheckoutForm({ tier: fixed }: { tier?: Tier }) {
  const { c } = useTheme(); const me = useAuth((s) => s.me);
  const [purpose, setPurpose] = useState<Purpose>('badge');
  const [tier, setTier] = useState<Tier>(fixed ?? TIERS[0]!);
  const [amount, setAmount] = useState('199');
  const [person, setPerson] = useState<UserSummary | null>(null); const [post, setPost] = useState<Post | null>(null);
  const [name, setName] = useState(me?.name || ''); const [email, setEmail] = useState(/[*•]/.test(me?.email ?? '') ? '' : me?.email ?? ''); const [phone, setPhone] = useState(indianMobile(me?.phone ?? '') ?? '');
  const [errors, setErrors] = useState<Errors>({}); const [failed, setFailed] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  // A retry of the same payment reuses its key, so a lost response can never create a second order.
  const attempt = useRef<{ key: string; body: string } | null>(null);
  const clear = (k: keyof Errors) => { setErrors((e) => ({ ...e, [k]: undefined })); setFailed(null); };

  const custom = /^\d{1,6}(\.\d{1,2})?$/.test(amount.trim()) ? Math.round(Number(amount) * 100) : 0;
  const minor = purpose === 'badge' ? tier.amountMinor : custom;
  const okAmount = minor >= 100 && minor <= MAX_RUPEES * 100;
  const what = purpose === 'badge' ? tier.name : purpose === 'creator_tip' ? (person ? `Tip to @${person.username}` : 'Creator tip') : PURPOSES.find((p) => p.key === purpose)!.label;

  const pay = async () => {
    const er: Errors = {}; const mobile = indianMobile(phone);
    if (!okAmount) er.amount = `Enter an amount from ₹1 to ${rupees(MAX_RUPEES * 100)}.`;
    if (purpose === 'creator_tip' && !person) er.target = 'Choose who receives the tip.';
    if (purpose === 'boost' && !post) er.target = 'Choose the post to boost.';
    if (!name.trim()) er.name = 'Enter your full name.'; else if (!/^[\p{L}\p{M} .'-]{1,100}$/u.test(name.trim())) er.name = 'Use only letters, spaces, dots and hyphens.';
    if (!/^[^\s@|]+@[^\s@|]+\.[^\s@|]{2,}$/.test(email.trim())) er.email = 'Enter a valid email address.';
    if (!mobile) er.phone = 'Enter a 10-digit Indian mobile number.';
    setErrors(er); setFailed(null);
    if (Object.keys(er).length || busy) return;
    const back = `${window.location.origin}/payment-result`;
    const body = {
      amountMinor: minor, purpose, firstname: name.trim(), email: email.trim(), phone: mobile!, surl: back, furl: back,
      metadata: purpose === 'badge' ? { tier: tier.key } : purpose === 'creator_tip' ? { recipientId: person!.id, recipientUsername: person!.username } : purpose === 'boost' ? { postId: post!.id } : {},
    };
    const sig = JSON.stringify(body);
    if (attempt.current?.body !== sig) attempt.current = { key: crypto.randomUUID(), body: sig };
    setBusy(true);
    try {
      const r = await api.payments.create(body, attempt.current.key);
      void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
      attempt.current = null; // the server answered, so another press is a new payment
      if (!r.checkout) throw new Error('An earlier try already started this order, but its payment page cannot be opened again. You have not been charged. Press Pay to start a new one.');
      if (!r.checkout.live) throw new Error('Online payments are not switched on yet. You have not been charged.');
      const url = trustedCheckout(r.checkout.paymentUrl);
      if (!url) throw new Error('The payment page address was not recognised, so it was not opened. You have not been charged.');
      storage.set(LAST_ORDER, r.order.id);
      window.location.assign(url);
      // Stay busy while the browser leaves; re-enable in case the user comes back to this page.
      setTimeout(() => setBusy(false), 8000);
    } catch (e) { setFailed(errorMessage(e)); setBusy(false); }
  };

  return (
    <View style={{ gap: 18 }}>
      {fixed ? null : <View role="group" aria-label="What are you paying for?" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PURPOSES.map((p) => <Chip key={p.key} label={p.label} active={purpose === p.key} onPress={() => { setPurpose(p.key); setErrors({}); setFailed(null); }} />)}</View>}
      {purpose === 'badge' ? (fixed ? null : (
        <View role="radiogroup" aria-label="Badge" style={{ gap: 8 }}>
          {TIERS.map((t) => { const on = t.key === tier.key; return (
            <Tap key={t.key} role="radio" aria-checked={on} aria-label={`${t.name}, ${rupees(t.amountMinor)} per month`} onPress={() => { setTier(t); setFailed(null); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: on ? c.primaryText : c.hairline, backgroundColor: on ? c.primarySoft : undefined }}>
              <t.icon size={22} color={t.tint(c)} /><T weight="semibold" style={{ flex: 1 }}>{t.name}</T><T weight="semibold">{rupees(t.amountMinor)}</T><T size={13} tone="secondary">/ month</T>
            </Tap>); })}
        </View>
      )) : <>
        {purpose === 'creator_tip' ? <PersonPicker value={person} onChange={(u) => { setPerson(u); clear('target'); }} error={errors.target} meId={me?.id} /> : null}
        {purpose === 'boost' ? <PostPicker userId={me?.id} value={post} onChange={(p) => { setPost(p); clear('target'); }} error={errors.target} /> : null}
        <Field label="Amount in rupees" icon={IndianRupee} value={amount} onChangeText={(v) => { setAmount(v.replace(/[^\d.]/g, '')); clear('amount'); }} inputMode="decimal" maxLength={9} error={errors.amount} />
      </>}
      <Field label="Full name" icon={UserRound} value={name} onChangeText={(v) => { setName(v); clear('name'); }} autoComplete="name" maxLength={100} error={errors.name} />
      <Field label="Email address" icon={Mail} value={email} onChangeText={(v) => { setEmail(v); clear('email'); }} inputMode="email" autoComplete="email" autoCapitalize="none" error={errors.email} hint="Used for your payment receipt." />
      <Field label="Mobile number" icon={Phone} value={phone} onChangeText={(v) => { setPhone(v); clear('phone'); }} inputMode="tel" autoComplete="tel" maxLength={16} placeholder="98765 43210" error={errors.phone} />
      <View style={{ backgroundColor: c.subtle, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, padding: 16, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><T tone="secondary" style={{ flex: 1 }}>{what}{purpose === 'badge' ? ', one month' : ''}</T><T>{okAmount ? rupees(minor) : '–'}</T></View>
        <View style={{ height: 1, backgroundColor: c.hairline }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T weight="bold">Total to pay</T><T weight="bold">{okAmount ? rupees(minor) : '–'}</T></View>
        <T size={13} tone="secondary">One-time payment. It does not renew by itself.</T>
      </View>
      {failed ? <T tone="danger" role="alert">{failed}</T> : null}
      <Button size="lg" full title={okAmount ? `Pay ${rupees(minor)}` : 'Enter an amount'} loading={busy} disabled={!okAmount} onPress={() => void pay()} />
      <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' }}><Lock size={14} color={c.text2} /><T size={13} tone="secondary">You finish the payment on Easebuzz. INFLIQ never sees your card or UPI details.</T></View>
    </View>
  );
}

function PersonPicker({ value, onChange, error, meId }: { value: UserSummary | null; onChange: (u: UserSummary | null) => void; error?: string; meId?: string }) {
  const [text, setText] = useState(''); const q = useDebounced(text.trim().replace(/^@/, ''));
  const r = useQuery({ queryKey: ['people-search', q], queryFn: async ({ signal }) => (await api.users.search(q, signal)).users, enabled: q.length > 1 && !value });
  if (value) return <View style={{ gap: 6 }}><T size={13} weight="medium" tone="secondary">Tip goes to</T><UserRow user={value} onPress={() => onChange(null)} right={<Button size="sm" variant="secondary" title="Change" onPress={() => onChange(null)} />} /></View>;
  const found = (r.data ?? []).filter((u) => u.id !== meId).slice(0, 5);
  return (
    <View style={{ gap: 6 }}>
      <Field label="Who is the tip for?" icon={Search} value={text} onChangeText={setText} placeholder="Search by name or username" autoCapitalize="none" autoCorrect={false} error={error ?? (r.isError ? errorMessage(r.error) : null)} />
      {q.length > 1 ? r.isPending ? <Skeleton h={44} /> : found.length ? found.map((u) => <UserRow key={u.id} user={u} onPress={() => onChange(u)} />) : r.isError ? null : <T size={14} tone="secondary">No accounts match "{q}".</T> : null}
    </View>
  );
}
function PostPicker({ userId, value, onChange, error }: { userId?: string; value: Post | null; onChange: (p: Post) => void; error?: string }) {
  const { c } = useTheme(); const list = useAuthorPosts(userId, 'post', !!userId);
  return (
    <View style={{ gap: 8 }}>
      <T size={13} weight="medium" tone="secondary">Which post do you want to boost?</T>
      {list.isPending ? <GridSkeleton count={4} columns={4} /> : list.isError ? <Button size="sm" variant="secondary" title="Load your posts again" onPress={() => void list.refetch()} /> : !list.items.length ? <T size={14} tone="secondary">You have no public posts to boost yet.</T> : (
        <View role="radiogroup" aria-label="Post to boost" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 } as any}>
          {list.items.map((p) => { const on = p.id === value?.id; const thumb = mediaThumb(p); return (
            <Tap key={p.id} role="radio" aria-checked={on} aria-label={p.caption || 'Post'} hover={false} onPress={() => onChange(p)} style={{ aspectRatio: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: c.elevated, justifyContent: 'center' }}>
              {thumb ? <Img uri={thumb} alt="" style={StyleSheet.absoluteFill} /> : <T size={11.5} align="center" numberOfLines={3} style={{ padding: 6 }}>{p.caption}</T>}
              {on ? <View style={[StyleSheet.absoluteFill, { borderWidth: 3, borderColor: c.primary, borderRadius: 12 }]}><View style={{ position: 'absolute', right: 5, top: 5, width: 22, height: 22, borderRadius: 22, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}><Check size={13} color="#fff" strokeWidth={3} /></View></View> : null}
            </Tap>); })}
        </View>
      )}
      {list.hasNextPage ? <Button size="sm" variant="ghost" title="Show more posts" loading={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} /> : null}
      {error ? <T size={13} tone="danger" role="alert">{error}</T> : null}
    </View>
  );
}
