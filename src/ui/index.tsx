import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal as RNModal, Pressable, ScrollView, StyleSheet, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Image, type ImageContentFit } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight, Eye, EyeOff, Play, User, X, Copy, type LucideIcon } from 'lucide-react-native';
import { gradients, radius, useLayout, useTheme } from '@/theme';
import type { Post, UserSummary } from '@/api/types';
import { errorMessage } from '@/api/client';
import { compact } from '@/lib/format';
import { T } from './Text';
import { VerifiedIcon } from './icons';

export { T } from './Text';
export { toast } from './toast';
export * from './icons';
export { BurstOnLike, LikeBurst, LikePop } from './LikeMotion';

type PState = { pressed: boolean; hovered?: boolean; focused?: boolean };
/** Pressable with hover, press and keyboard-focus feedback. Pass `href` for a real <a> (new-tab and middle-click work); never wrap it in <Link asChild>. */
export function Tap({ style, hover, children, href, onPress, ...p }: Omit<PressableProps, 'style' | 'children'> & { href?: string; style?: StyleProp<ViewStyle>; hover?: string | false; children?: React.ReactNode | ((s: PState) => React.ReactNode); dataSet?: any; title?: string }) {
  const { c } = useTheme(); const router = useRouter();
  const go = href ? (e: any) => {
    onPress?.(e);
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault(); router.push(href as any);
  } : onPress;
  return (
    <Pressable role={href ? 'link' : 'button'} {...p} {...(href ? ({ href } as any) : null)} onPress={go} style={((s: PState) => [
      { transitionProperty: 'background-color, opacity, transform', transitionDuration: '140ms' } as any, style,
      s.hovered && !p.disabled && hover !== false && { backgroundColor: hover ?? c.hover },
      s.pressed && { opacity: 0.72 }, p.disabled && { opacity: 0.45, cursor: 'not-allowed' } as any,
    ]) as any}>{children as any}</Pressable>
  );
}

type BtnProps = { title: string; onPress?: () => void; variant?: 'primary' | 'secondary' | 'soft' | 'danger' | 'ghost' | 'dark'; size?: 'sm' | 'md' | 'lg'; loading?: boolean; disabled?: boolean; icon?: LucideIcon; full?: boolean; style?: StyleProp<ViewStyle> };
export function Button({ title, onPress, variant = 'primary', size = 'md', loading, disabled, icon: Icon, full, style }: BtnProps) {
  const { c, isDark } = useTheme();
  const v = {
    primary: { bg: c.primary, fg: c.onPrimary, hv: c.primaryPressed }, secondary: { bg: c.elevated, fg: c.text, hv: c.hairline }, soft: { bg: c.primarySoft, fg: c.primaryText, hv: isDark ? '#30225F' : '#E4D7FF' },
    danger: { bg: c.danger, fg: isDark ? '#1A0B0B' : '#fff', hv: c.danger }, ghost: { bg: 'transparent', fg: c.primaryText, hv: c.primarySoft }, dark: { bg: isDark ? '#F8FAFC' : '#2B2B2F', fg: isDark ? '#101828' : '#fff', hv: isDark ? '#E5E7EB' : '#101014' },
  }[variant];
  const h = { sm: 34, md: 42, lg: 50 }[size];
  return (
    <Tap onPress={onPress} disabled={disabled || loading} hover={v.hv} aria-busy={loading} style={[{ height: h, paddingHorizontal: size === 'sm' ? 14 : 20, borderRadius: size === 'lg' ? 12 : radius.button, backgroundColor: v.bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, ...(full ? { alignSelf: 'stretch' } : { width: 'fit-content' as any }) }, style]}>
      {loading ? <ActivityIndicator size="small" color={v.fg} /> : Icon ? <Icon size={size === 'sm' ? 16 : 18} color={v.fg} /> : null}
      <T size={size === 'sm' ? 13.5 : 15} weight="semibold" color={v.fg} numberOfLines={1}>{title}</T>
    </Tap>
  );
}
/** Round icon button. `label` is required: it is the accessible name and the tooltip. */
export function IconButton({ icon, label, onPress, size = 40, bg, badge, disabled, style }: { icon: React.ReactNode; label: string; onPress?: () => void; size?: number; bg?: string; badge?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <Tap aria-label={label} onPress={onPress} disabled={disabled} hover={bg ? c.hairline : undefined} style={[{ width: size, height: size, borderRadius: size, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }, style]}>
      {icon}
      {badge ? <View style={{ position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: 9, backgroundColor: c.like, borderWidth: 1.5, borderColor: c.bg }} /> : null}
    </Tap>
  );
}

export function Avatar({ user, uri, size = 40, ring, link }: { user?: Pick<UserSummary, 'username' | 'name' | 'avatar'> | null; uri?: string | null; size?: number; ring?: 'unseen' | 'seen'; link?: boolean }) {
  const { c } = useTheme();
  const src = uri ?? user?.avatar;
  const pic = (
    <View style={{ width: size, height: size, borderRadius: size, overflow: 'hidden', backgroundColor: c.elevated, alignItems: 'center', justifyContent: 'center' }}>
      {src ? <Image source={src} alt={user ? `${user.username}'s profile photo` : 'Profile photo'} style={{ width: size, height: size }} contentFit="cover" transition={150} /> : <User size={size * 0.5} color={c.muted} />}
    </View>
  );
  const body = ring ? (
    <LinearGradient colors={ring === 'unseen' ? gradients.ring : [c.border, c.border]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 2.5, borderRadius: size }}>
      <View style={{ padding: 2, borderRadius: size, backgroundColor: c.bg }}>{pic}</View>
    </LinearGradient>
  ) : pic;
  return link && user ? <Link href={`/u/${user.username}` as any} style={{ display: 'flex' }} aria-label={`${user.username}'s profile`}>{body}</Link> : body;
}

/** Linked username with the verified badge. */
export function Username({ user, size = 14, color }: { user: UserSummary | null | undefined; size?: number; color?: string }) {
  if (!user) return <T size={size} weight="semibold" color={color}>Ghost Note</T>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0, flexShrink: 1 }}>
      <Link href={`/u/${user.username}` as any} style={{ minWidth: 0, flexShrink: 1 }}><T size={size} weight="semibold" color={color} numberOfLines={1}>{user.username}</T></Link>
      {user.isVerified && <VerifiedIcon size={size} />}
    </View>
  );
}
/** Avatar + names + trailing slot. For people lists, search results, likes, requests. */
export function UserRow({ user, subtitle, right, onPress }: { user: UserSummary; subtitle?: string; right?: React.ReactNode; onPress?: () => void }) {
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
      <Tap onPress={onPress ?? (() => router.push(`/u/${user.username}` as any))} aria-label={`Open ${user.username}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, padding: 6, marginLeft: -6, borderRadius: 12 }}>
        <Avatar user={user} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T size={14} weight="semibold" numberOfLines={1}>{user.username}</T>{user.isVerified && <VerifiedIcon size={14} />}</View>
          <T size={13} tone="secondary" numberOfLines={1}>{subtitle ?? user.name}</T>
        </View>
      </Tap>
      {right}
    </View>
  );
}

/** Labelled input. `error` replaces `hint` and is announced. Uncontrolled extras go in `right`. */
export function Field({ label, error, hint, icon: Icon, right, secret, style, multiline, ...p }: TextInputProps & { label: string; error?: string | null; hint?: string; icon?: LucideIcon; right?: React.ReactNode; secret?: boolean }) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  const [show, setShow] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T size={13} weight="medium" tone="secondary">{label}</T>
      <View style={[{ flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', gap: 10, minHeight: 48, borderRadius: radius.input, borderWidth: 1, borderColor: error ? c.danger : focus ? c.primaryText : c.border, backgroundColor: c.bg, paddingHorizontal: 14 }, focus && ({ boxShadow: `0 0 0 3px ${c.primarySoft}` } as any)]}>
        {Icon && <Icon size={18} color={c.muted} style={multiline ? { marginTop: 14 } : undefined} />}
        <TextInput aria-label={label} aria-invalid={!!error} placeholderTextColor={c.muted} {...p} multiline={multiline} secureTextEntry={secret && !show}
          onFocus={(e) => { setFocus(true); p.onFocus?.(e); }} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
          style={[{ flex: 1, minWidth: 0, color: c.text, fontFamily: 'DMSans_400Regular', fontSize: 15, minHeight: multiline ? 110 : 46, paddingVertical: multiline ? 13 : 0, outlineStyle: 'none' } as any, style]} />
        {secret && <IconButton size={32} label={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} icon={show ? <Eye size={18} color={c.muted} /> : <EyeOff size={18} color={c.muted} />} />}
        {right}
      </View>
      {error || hint ? <T size={13} tone={error ? 'danger' : 'secondary'} role={error ? 'alert' : undefined}>{error || hint}</T> : null}
    </View>
  );
}
export function Toggle({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Tap role="switch" aria-label={label} aria-checked={value} disabled={disabled} hover={false} onPress={() => onChange(!value)} style={{ width: 46, height: 28, borderRadius: 28, padding: 3, backgroundColor: value ? c.primary : c.border }}>
      <View style={{ width: 22, height: 22, borderRadius: 22, backgroundColor: '#fff', transform: [{ translateX: value ? 18 : 0 }], transitionProperty: 'transform', transitionDuration: '160ms' } as any} />
    </Tap>
  );
}
export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Tap onPress={onPress} aria-pressed={active} hover={active ? c.primaryPressed : undefined} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', height: 36, paddingHorizontal: 15, borderRadius: 36, backgroundColor: active ? c.primary : c.elevated }}>
      {icon}<T size={13.5} weight="medium" color={active ? c.onPrimary : c.text} numberOfLines={1}>{label}</T>
    </Tap>
  );
}
/** Underlined tabs. Icon-only tabs still need `label`. */
export function Tabs<K extends string>({ tabs, value, onChange, center }: { tabs: { key: K; label: string; icon?: (color: string) => React.ReactNode; hideLabel?: boolean }[]; value: K; onChange: (k: K) => void; center?: boolean }) {
  const { c } = useTheme();
  return (
    <View role="tablist" style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.hairline, justifyContent: center ? 'center' : 'flex-start' }}>
      {tabs.map((t) => {
        const on = t.key === value; const col = on ? c.primaryText : c.text2;
        return (
          <Tap key={t.key} role="tab" aria-selected={on} aria-label={t.label} onPress={() => onChange(t.key)} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, height: 48, flexGrow: center ? 0 : 1, borderBottomWidth: 2, borderColor: on ? c.primaryText : 'transparent', marginBottom: -1, borderTopLeftRadius: 8, borderTopRightRadius: 8 }}>
            {t.icon?.(col)}{!t.hideLabel && <T size={14.5} weight={on ? 'bold' : 'medium'} color={col}>{t.label}</T>}
          </Tap>
        );
      })}
    </View>
  );
}

/** Centered dialog on desktop, bottom sheet on phones. Traps focus and closes on Esc (RNW Modal). */
export function Dialog({ open, onClose, title, children, width = 460, footer, pad = true }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; width?: number; footer?: React.ReactNode; pad?: boolean }) {
  const { c } = useTheme();
  const { isMobile, height } = useLayout();
  return (
    <RNModal visible={open} transparent animationType={isMobile ? 'slide' : 'fade'} onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: isMobile ? 'flex-end' : 'center', alignItems: 'center', padding: isMobile ? 0 : 24 }}>
        <Pressable aria-label="Close dialog" tabIndex={-1} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay, cursor: 'default' } as any]} />
        <View role="dialog" aria-label={title} style={{ width: '100%', maxWidth: isMobile ? undefined : width, maxHeight: height * (isMobile ? 0.92 : 0.88), backgroundColor: c.card, borderRadius: radius.sheet, borderBottomLeftRadius: isMobile ? 0 : radius.sheet, borderBottomRightRadius: isMobile ? 0 : radius.sheet, overflow: 'hidden' }}>
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10, height: 58, borderBottomWidth: 1, borderColor: c.hairline }}>
              <T size={17} weight="bold" role="heading" aria-level={2} style={{ flex: 1 }}>{title}</T>
              <IconButton label="Close" onPress={onClose} icon={<X size={20} color={c.text} />} />
            </View>
          ) : null}
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={pad ? { padding: 20, gap: 14 } : undefined} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer ? <View style={{ padding: 16, borderTopWidth: 1, borderColor: c.hairline }}>{footer}</View> : null}
        </View>
      </View>
    </RNModal>
  );
}
export function Confirm({ open, onClose, onConfirm, title, body, action, danger, loading }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: string; action: string; danger?: boolean; loading?: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} width={400}>
      <T tone="secondary">{body}</T>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}><Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} /><Button title={action} variant={danger ? 'danger' : 'primary'} loading={loading} onPress={onConfirm} style={{ flex: 1 }} /></View>
    </Dialog>
  );
}
/** Action list for "more" menus. */
export function MenuDialog({ open, onClose, items }: { open: boolean; onClose: () => void; items: ({ label: string; icon?: LucideIcon; danger?: boolean; onPress: () => void } | false | null | undefined)[] }) {
  const { c } = useTheme();
  return (
    <Dialog open={open} onClose={onClose} width={380} pad={false}>
      <View style={{ padding: 8 }}>
        {items.map((i) => i && (
          <Tap key={i.label} onPress={() => { onClose(); i.onPress(); }} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', height: 52, paddingHorizontal: 16, borderRadius: 14 }}>
            {i.icon && <i.icon size={20} color={i.danger ? c.danger : c.text} />}<T weight="medium" tone={i.danger ? 'danger' : 'default'}>{i.label}</T>
          </Tap>
        ))}
        <Tap onPress={onClose} style={{ height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14 }}><T weight="medium" tone="secondary">Cancel</T></Tap>
      </View>
    </Dialog>
  );
}

export function Skeleton({ w = '100%', h = 14, r = 8, style }: { w?: number | `${number}%`; h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View aria-hidden dataSet={{ skeleton: '' } as any} style={[{ width: w, height: h, borderRadius: r, backgroundColor: c.skeleton }, style]} {...({} as any)} />;
}
export const Spinner = () => { const { c } = useTheme(); return <View style={{ padding: 24, alignItems: 'center' }}><ActivityIndicator color={c.primaryText} aria-label="Loading" /></View>; };

/** Empty state: say what belongs here and give the next step. */
export function Empty({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: { label: string; onPress: () => void } }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 56, paddingHorizontal: 24, gap: 8 }}>
      <View style={{ width: 68, height: 68, borderRadius: 22, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Icon size={30} color={c.primaryText} strokeWidth={1.8} /></View>
      <T size={18} weight="bold" align="center">{title}</T>
      {body ? <T tone="secondary" align="center" style={{ maxWidth: 360 }}>{body}</T> : null}
      {action ? <Button title={action.label} onPress={action.onPress} style={{ alignSelf: 'center', marginTop: 10 }} /> : null}
    </View>
  );
}
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <View role="alert" style={{ alignItems: 'center', padding: 40, gap: 12 }}>
      <T weight="semibold" align="center">{error ? errorMessage(error) : 'This could not be loaded.'}</T>
      {onRetry ? <Button title="Try again" variant="secondary" size="sm" onPress={onRetry} style={{ alignSelf: 'center' }} /> : null}
    </View>
  );
}

/** Calls onReach when it scrolls near the viewport. Put it after a list for infinite scroll. */
export function LoadMore({ enabled, loading, onReach }: { enabled?: boolean; loading?: boolean; onReach: () => void }) {
  const ref = useRef<any>(null); const fn = useRef(onReach); fn.current = onReach;
  useEffect(() => {
    if (!enabled || loading) return;
    const o = new IntersectionObserver(([e]) => e.isIntersecting && fn.current(), { rootMargin: '900px' });
    o.observe(ref.current as unknown as Element);
    return () => o.disconnect();
  }, [enabled, loading]);
  return <View ref={ref} style={{ minHeight: 1 }}>{loading ? <Spinner /> : null}</View>;
}

/** Remote image with fade-in. Always pass `alt`. */
export function Img({ uri, alt, style, fit = 'cover', eager }: { uri: string | null | undefined; alt: string; style?: any; fit?: ImageContentFit; eager?: boolean }) {
  const { c } = useTheme();
  return <Image source={uri || undefined} alt={alt} accessibilityLabel={alt} contentFit={fit} transition={180} priority={eager ? 'high' : 'normal'} {...({ loading: eager ? 'eager' : 'lazy' } as any)} style={[{ backgroundColor: c.skeleton }, style]} />;
}

export const postHref = (p: Pick<Post, 'id' | 'type'>) => (p.type === 'vision' ? `/vision/${p.id}` : p.type === 'short' ? `/shorts?id=${p.id}` : `/post/${p.id}`);
export const mediaThumb = (p: Post) => { const m = p.media?.[0]; return m ? (m.kind === 'video' ? m.thumbnail_url : m.thumbnail_url || m.cdn_url) : null; };
/** Responsive thumbnail grid: explore, profile, saved, hashtags, communities. */
export function PostGrid({ posts, columns = 3, ratio = 1, gap = 4 }: { posts: Post[]; columns?: number; ratio?: number; gap?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap } as any}>
      {posts.map((p) => {
        const m = p.media?.[0]; const thumb = mediaThumb(p);
        return (
          <Tap key={p.id} href={postHref(p)} hover={false} aria-label={p.caption ? `Open post: ${p.caption.slice(0, 80)}` : 'Open post'} style={{ aspectRatio: ratio, borderRadius: 12, overflow: 'hidden', backgroundColor: c.elevated }}>
              {(s) => (<>
                {thumb ? <Img uri={thumb} alt={p.caption || 'Post'} style={StyleSheet.absoluteFill} /> : <LinearGradient colors={gradients.brand} style={[StyleSheet.absoluteFill, { padding: 14, justifyContent: 'center' }]}><T size={14} weight="medium" color="#fff" numberOfLines={5} align="center">{p.caption || p.title}</T></LinearGradient>}
                {m?.kind === 'video' ? <View style={{ position: 'absolute', top: 8, right: 8 }}><Play size={18} color="#fff" fill="#fff" /></View> : p.media?.length > 1 ? <View style={{ position: 'absolute', top: 8, right: 8 }}><Copy size={17} color="#fff" /></View> : null}
                {s.hovered && !p.hideLikeCount ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,8,20,0.45)', alignItems: 'center', justifyContent: 'center' }]}><T weight="bold" color="#fff">{p.type === 'short' || p.type === 'vision' ? `${compact(p.views_count)} views` : `${compact(p.likesCount)} likes  ·  ${compact(p.commentsCount)} comments`}</T></View> : null}
              </>)}
            </Tap>
        );
      })}
    </View>
  );
}
export function GridSkeleton({ count = 9, columns = 3, ratio = 1 }: { count?: number; columns?: number; ratio?: number }) {
  return <View style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 4 } as any}>{Array.from({ length: count }, (_, i) => <Skeleton key={i} r={12} h={undefined as any} style={{ aspectRatio: ratio }} />)}</View>;
}

/** Page scaffold: heading, optional back button and actions, centred column. Every non-immersive route uses it. */
export function Page({ title, subtitle, back, right, children, width = 680, bare }: { title?: string; subtitle?: string; back?: boolean; right?: React.ReactNode; children: React.ReactNode; width?: number; bare?: boolean }) {
  const { c } = useTheme(); const { isMobile } = useLayout(); const router = useRouter();
  useEffect(() => { if (title) document.title = `${title} · INFLIQ`; }, [title]);
  return (
    <View role="main" style={{ width: '100%', maxWidth: width + 48, alignSelf: 'center', paddingHorizontal: bare && isMobile ? 0 : isMobile ? 16 : 24, paddingTop: isMobile ? 12 : 28, paddingBottom: isMobile ? 96 : 64 }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20, paddingHorizontal: bare && isMobile ? 16 : 0 }}>
          {back ? <IconButton label="Go back" bg={c.elevated} onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as any))} icon={<ArrowLeft size={19} color={c.text} />} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}><T size={isMobile ? 22 : 26} weight="bold" role="heading" aria-level={1}>{title}</T>{subtitle ? <T tone="secondary" size={14}>{subtitle}</T> : null}</View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}
export function Card({ children, style, pad = 16 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c.card, borderRadius: radius.card, borderWidth: 1, borderColor: c.hairline, padding: pad }, style]}>{children}</View>;
}
/** Settings-style row: icon tile, title, description, trailing value / control. */
export function Row({ icon: Icon, tint, title, body, value, right, onPress, danger, last }: { icon?: LucideIcon; tint?: string; title: string; body?: string; value?: string; right?: React.ReactNode; onPress?: () => void; danger?: boolean; last?: boolean }) {
  const { c } = useTheme();
  const inner = (<>
    {Icon ? <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: tint ? `${tint}1F` : c.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Icon size={19} color={danger ? c.danger : tint ?? c.primaryText} /></View> : null}
    <View style={{ flex: 1, minWidth: 0 }}><T weight="medium" tone={danger ? 'danger' : 'default'}>{title}</T>{body ? <T size={13} tone="secondary">{body}</T> : null}</View>
    {value ? <T size={13.5} tone="secondary">{value}</T> : null}{right}{onPress && !right ? <ChevronRight size={18} color={c.muted} /> : null}
  </>);
  const st: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: last ? 0 : 1, borderColor: c.hairline };
  return onPress ? <Tap onPress={onPress} style={st}>{inner}</Tap> : <View style={st}>{inner}</View>;
}
export const SectionTitle = ({ children, right }: { children: string; right?: React.ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 10 }}><T size={17} weight="bold" role="heading" aria-level={2} style={{ flex: 1 }}>{children}</T>{right}</View>
);
