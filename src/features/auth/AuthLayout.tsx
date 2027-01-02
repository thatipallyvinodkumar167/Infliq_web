import React, { useEffect } from 'react';
import { Backdrop as Glow } from '@/shell/Backdrop';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import photo from '@assets/figma/login/bg-photo.webp';
import { useAuth } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { IconButton, LogoMark, Spinner, T, Wordmark } from '@/ui';
import { safeNext } from './util';

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
/** The Figma hero: photo under the #001487 to #7040BD wash. */
const Backdrop = () => (<>
  <Image source={photo} alt="" style={fill} contentFit="cover" contentPosition="center" priority="high" />
  <LinearGradient colors={['rgba(0,20,135,0.86)', 'rgba(38,26,150,0.72)', 'rgba(112,64,189,0.82)']} locations={[0, 0.5, 1]} style={fill} />
</>);
const Logo = () => <Link href="/" aria-label="INFLIQ home"><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><LogoMark size={38} color="#fff" /><Wordmark height={22} color="#fff" /></View></Link>;
const Headline = ({ size, center }: { size: number; center?: boolean }) => (
  <T size={size} lh={size * 1.28} color="#fff" align={center ? 'center' : undefined} style={{ letterSpacing: -size * 0.018, maxWidth: size * 14, textWrap: 'balance' } as any}>
    Redefines how the world <T size={size} lh={size * 1.28} weight="bold" color="#fff" style={{ letterSpacing: -size * 0.018 }}>connects{"\u00a0"}instant,</T> intelligent, and infinitely inspiring.
  </T>
);
const Legal = ({ color }: { color?: string }) => (
  <View role="navigation" aria-label="Legal and help" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18 }}>
    {[['About', '/settings/about'], ['Help', '/settings/help'], ['Terms', '/terms'], ['Privacy', '/privacy-policy'], ['Delete account', '/delete-account'], ['Child safety', '/child-safety']].map(([l, h]) => <Link key={h} href={h as any}><T size={13} tone="secondary" color={color}>{l}</T></Link>)}
  </View>
);

export function AuthLayout({ title, subtitle, onBack, children, hero }: { title: string; subtitle?: React.ReactNode; onBack?: () => void; children: React.ReactNode; hero?: boolean }) {
  const { c } = useTheme(); const { width, height } = useLayout(); const router = useRouter();
  const status = useAuth((s) => s.status);
  const next = safeNext(useLocalSearchParams<{ next?: string }>().next);
  useEffect(() => { document.title = `${title} · INFLIQ`; }, [title]);
  useEffect(() => { if (status === 'authed') router.replace(next as any); }, [status, next, router]);
  const split = width >= 940;
  const body = status !== 'guest' ? <Spinner /> : (<>
    <View style={{ gap: 6 }}>
      <T size={split ? 30 : 23} weight="bold" role="heading" aria-level={1}>{title}</T>
      {subtitle ? <T tone="secondary">{subtitle}</T> : null}
    </View>
    {children}
  </>);
  if (split) {
    return (
      <View style={{ flexDirection: 'row', minHeight: '100vh' as any, backgroundColor: c.bg }}>
        <Glow />
        <View style={{ flex: 1.12, minWidth: 0 }}>
          <View style={{ position: 'sticky' as any, top: 0, height: '100vh' as any, overflow: 'hidden', backgroundColor: '#13197D', padding: Math.min(64, width * 0.04), justifyContent: 'space-between' }}>
            <Backdrop /><Logo /><Headline size={Math.max(34, Math.min(54, width * 0.034))} />
          </View>
        </View>
        <View role="main" style={{ flex: 1, minWidth: 440, paddingHorizontal: 40, paddingVertical: 32 }}>
          <View style={{ height: 40 }}>{onBack ? <IconButton label="Go back" bg={c.elevated} onPress={onBack} icon={<ArrowLeft size={19} color={c.text} />} /> : null}</View>
          <View style={{ flex: 1, justifyContent: 'center', width: '100%', maxWidth: 408, alignSelf: 'center', gap: 26, paddingVertical: 28 }}>{body}</View>
          <Legal />
        </View>
      </View>
    );
  }
  // Phones: a photo header, then a sheet that fills the rest of the screen and holds the whole form.
  const short = height < 700;
  return (
    <View role="main" style={{ minHeight: '100dvh' as any, backgroundColor: '#13197D' }}>
      <View style={{ position: 'fixed' as any, top: 0, left: 0, right: 0, bottom: 0 }}><Backdrop /></View>
      <View style={{ flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        <View style={{ paddingHorizontal: 22, paddingTop: short ? 14 : 22, paddingBottom: short ? 18 : 30, gap: short ? 14 : 26 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 40 }}>
            {onBack ? <View style={{ position: 'absolute', left: -6 }}><IconButton label="Go back" bg="rgba(255,255,255,0.16)" onPress={onBack} icon={<ArrowLeft size={20} color="#fff" />} /></View> : null}
            <Logo />
          </View>
          {hero
            ? <View style={{ alignItems: 'center' }}><Headline size={short || width < 360 ? 22 : 27} center /></View>
            : <T size={short ? 15 : 17} lh={25} color="rgba(255,255,255,0.9)" align="center">Connect instantly. Inspire infinitely.</T>}
        </View>
        <View style={{ flexGrow: 1, backgroundColor: c.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 'calc(18px + env(safe-area-inset-bottom))' as any, boxShadow: '0 -12px 40px rgba(6,8,50,0.35)' } as any}>
          <View aria-hidden style={{ width: 40, height: 4, borderRadius: 4, backgroundColor: c.border, alignSelf: 'center', marginBottom: 22 }} />
          <View style={{ gap: 20 }}>{body}</View>
          <View style={{ marginTop: 'auto', paddingTop: 28 }}><Legal /></View>
        </View>
      </View>
    </View>
  );
}
