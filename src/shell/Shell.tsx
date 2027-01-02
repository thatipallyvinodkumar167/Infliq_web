import React, { Suspense } from 'react';
import { View } from 'react-native';
import { Link, usePathname, useRouter } from 'expo-router';
import { Bell, Bookmark, Clapperboard, Home, MessageCircle, Plus, Search, Settings, Users, type LucideIcon, CalendarDays, Vote, Menu } from 'lucide-react-native';
import { lazy } from '@/lib/lazy';
import { useAuth, useGate } from '@/auth/store';
import { useLayout, useTheme } from '@/theme';
import { Avatar, Button, Dialog, FeedNavIcon, GlobeNavActiveIcon, GlobeNavIcon, IconButton, LogoMark, MenuDialog, PlayNavIcon, T, Tap, Wordmark } from '@/ui';
import { Backdrop } from './Backdrop';
import { isAuthRoute, isImmersive, useOverlays } from './nav';
import { useConnection } from './useConnection';
import { useUnread, useUnreadStream } from './useUnread';
import { isOpen } from '@/features/settings/sections';

/** Legal pages anyone can open, at the same addresses as infliq.in. */
const PUBLIC_PAGES = ['/privacy-policy', '/terms', '/delete-account', '/child-safety'];

/** Each page names itself as canonical, on the site address the build wrote into index.html. */
function useCanonical(path: string) {
  React.useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (link) link.href = new URL(path, link.href).href;
  }, [path]);
}

const CreateMenu = lazy(() => import('@/features/create/CreateMenu'));
/** Visitors who are not logged in only get the sign-in pages and the public help and legal pages they link to. */
function useLoginWall(path: string) {
  const status = useAuth((s) => s.status); const router = useRouter();
  const blocked = status === 'guest' && !isAuthRoute(path) && !PUBLIC_PAGES.includes(path) && !(path.startsWith('/settings/') && isOpen(path));
  const hadSession = React.useRef(false);
  React.useEffect(() => {
    if (status === 'authed') hadSession.current = true;
    if (!blocked) return;
    // After logging out go to a plain login page; a visitor following a link returns to it once signed in.
    const here = path + window.location.search;
    const next = hadSession.current || here === '/' ? '' : `?next=${encodeURIComponent(here)}`;
    hadSession.current = false;
    router.replace(`/login${next}` as any);
  }, [blocked, status, path, router]);
  return blocked;
}
const Effects = lazy(() => import('@/features/settings/ShellEffects'));

/** Every route shares the document scroll: a new page starts at the top, Back and Forward keep the browser's position. */
let popped = false;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { popped = true; });
function useScrollReset(path: string) {
  React.useLayoutEffect(() => { if (!popped) window.scrollTo(0, 0); popped = false; }, [path]);
}

type Item = { href: string; label: string; icon: (color: string, on: boolean) => React.ReactNode; auth?: boolean; badge?: number };
const lucide = (I: LucideIcon) => function NavGlyph(color: string, on: boolean) { return <I size={24} color={color} strokeWidth={on ? 2.5 : 1.9} />; };

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const { c } = useTheme(); const { isMobile, isWide } = useLayout();
  const { create, setCreate } = useOverlays();
  useUnreadStream();
  useConnection();
  useScrollReset(path);
  useCanonical(path);
  const blocked = useLoginWall(path);
  if (isAuthRoute(path)) return <>{children}</>;
  // The navigator must stay mounted for the redirect, so the page is hidden rather than removed.
  if (blocked) return <View style={{ display: 'none' }}>{children}</View>;
  const immersive = isImmersive(path);
  return (
    <View style={{ flex: 1, flexDirection: 'row', minHeight: '100vh' as any, backgroundColor: c.bg }}>
      {(!immersive || !isMobile) && <Backdrop />}
      {!isMobile && <SideBar wide={isWide && !immersive} path={path} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        {isMobile && !immersive && <TopBar path={path} />}
        {children}
      </View>
      {isMobile && !path.startsWith('/stories') && <TabBar path={path} />}
      <LoginPrompt />
      <Suspense fallback={null}><Effects /></Suspense>
      {create && <Suspense fallback={null}><CreateMenu open onClose={() => setCreate(false)} /></Suspense>}
    </View>
  );
}

function SideBar({ wide, path }: { wide: boolean; path: string }) {
  const { c } = useTheme(); const { me, status } = useAuth(); const unread = useUnread(); const { height } = useLayout(); const gate = useGate(); const setCreate = useOverlays((s) => s.setCreate);
  const items: Item[] = [
    { href: '/', label: 'Home', icon: lucide(Home) },
    { href: '/pulse', label: 'Pulse', icon: (col, on) => (on ? <GlobeNavActiveIcon size={24} color={col} /> : <GlobeNavIcon size={24} color={col} />) },
    { href: '/explore', label: 'Explore', icon: lucide(Search) },
    { href: '/shorts', label: 'Shorts', icon: (col) => <PlayNavIcon size={22} color={col} /> },
    { href: '/vision', label: 'Vision', icon: lucide(Clapperboard) },
    { href: '/communities', label: 'Communities', icon: lucide(Users) },
    { href: '/events', label: 'Events', icon: lucide(CalendarDays) },
    { href: '/debates', label: 'Debates', icon: lucide(Vote) },
    { href: '/messages', label: 'Messages', icon: lucide(MessageCircle), auth: true },
    { href: '/notifications', label: 'Notifications', icon: lucide(Bell), auth: true, badge: unread },
    { href: '/saved', label: 'Saved', icon: lucide(Bookmark), auth: true },
  ];
  // Short windows (laptops with browser toolbars) get tighter rows; if they still don't fit, only the menu scrolls.
  const tight = height < 860;
  const cell = { flexDirection: 'row', alignItems: 'center', gap: 16, height: tight ? 40 : 50, borderRadius: 14, paddingHorizontal: 13, justifyContent: wide ? 'flex-start' : 'center' } as const;
  return (
    <View role="navigation" aria-label="Main" style={{ width: wide ? 248 : 76, height: '100vh' as any, position: 'sticky' as any, top: 0, borderRightWidth: 1, borderColor: c.hairline, paddingHorizontal: 12, paddingVertical: tight ? 12 : 20, backgroundColor: c.bg, zIndex: 5, ...({ overflowY: 'auto' } as any) }}>
      <Link href="/" aria-label="INFLIQ home" style={{ marginBottom: tight ? 10 : 22, marginLeft: wide ? 11 : 0, alignSelf: wide ? 'flex-start' : 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, height: 38 }}><LogoMark size={32} color={c.primaryText} />{wide && <Wordmark height={20} color={c.text} />}</View>
      </Link>
      <View style={{ gap: tight ? 0 : 2, flexGrow: 0, flexShrink: 1, flexBasis: 'auto', minHeight: 80, ...({ overflowY: 'auto' } as any) }}>
        {items.map((i) => {
          if (i.auth && status === 'guest') return null;
          const on = i.href === '/' ? path === '/' : path.startsWith(i.href);
          return (
            <Tap key={i.href} href={i.href} aria-label={i.badge ? `${i.label}, ${i.badge} unread` : i.label} aria-current={on ? 'page' : undefined} style={[cell, on && { backgroundColor: c.primarySoft }]}>
                <View>{i.icon(on ? c.primaryText : c.text, on)}{i.badge ? <View style={{ position: 'absolute', top: -5, right: -7, minWidth: 17, height: 17, borderRadius: 17, backgroundColor: c.like, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T size={10.5} weight="bold" color="#fff">{i.badge > 99 ? '99+' : i.badge}</T></View> : null}</View>
                {wide && <T size={16} weight={on ? 'bold' : 'medium'} color={on ? c.primaryText : c.text}>{i.label}</T>}
              </Tap>
          );
        })}
      </View>
      <Tap aria-label="Create" onPress={() => gate('create a post', () => setCreate(true))} hover={c.primaryPressed} style={[cell, { backgroundColor: c.primary, marginTop: tight ? 8 : 12, flexShrink: 0, justifyContent: 'center', gap: 8 }]}>
        <Plus size={22} color="#fff" strokeWidth={2.4} />{wide && <T size={15.5} weight="bold" color="#fff">Create</T>}
      </Tap>
      <View style={{ flex: 1 }} />
      <View style={{ gap: tight ? 0 : 2, marginTop: tight ? 8 : 16 }}>
        {status !== 'guest' && <Tap href="/settings" aria-label="Settings" style={[cell, path.startsWith('/settings') && { backgroundColor: c.primarySoft }]}><Settings size={23} color={c.text} strokeWidth={1.9} />{wide && <T size={16} weight="medium">Settings</T>}</Tap>}
        {me ? (
          <Tap href={`/u/${me.username}`} aria-label="Your profile" style={[cell, { height: tight ? 48 : 58, gap: 11 }]}><Avatar user={me} size={36} />{wide && <View style={{ flex: 1, minWidth: 0 }}><T size={14} weight="semibold" numberOfLines={1}>{me.name || me.username}</T><T size={13} tone="secondary" numberOfLines={1}>@{me.username}</T></View>}</Tap>
        ) : status === 'guest' ? <GuestCta wide={wide} /> : null}
      </View>
    </View>
  );
}
function GuestCta({ wide }: { wide: boolean }) {
  const r = useRouter(); const { c } = useTheme();
  if (!wide) return <IconButton label="Log in" bg={c.primarySoft} size={48} onPress={() => r.push('/login' as any)} icon={<Avatar size={28} />} />;
  return <View style={{ gap: 8 }}><Button title="Log in" full onPress={() => r.push('/login' as any)} /><Button title="Create account" variant="secondary" full onPress={() => r.push('/signup' as any)} /></View>;
}
function TopBar({ path }: { path: string }) {
  const { c } = useTheme(); const r = useRouter(); const unread = useUnread(); const guest = useAuth((s) => s.status === 'guest');
  const [menu, setMenu] = React.useState(false);
  if (path !== '/' && path !== '/pulse') return null;
  // Everything the tab bar has no room for.
  const more = ([['Vision', '/vision', Clapperboard], ['Communities', '/communities', Users], ['Events', '/events', CalendarDays], ['Debates', '/debates', Vote], ['Saved', '/saved', Bookmark], ['Settings', '/settings', Settings]] as const)
    .filter(([, href]) => !guest || (href !== '/saved' && href !== '/settings'))
    .map(([label, href, icon]) => ({ label, icon, onPress: () => r.push(href as any) }));
  return (
    <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8, position: 'sticky' as any, top: 0, zIndex: 20, backgroundColor: c.bg, borderBottomWidth: 1, borderColor: c.hairline }}>
      <IconButton label="Menu" bg={c.elevated} onPress={() => setMenu(true)} icon={<Menu size={19} color={c.text} />} />
      <View style={{ flex: 1 }}><Wordmark height={20} color={c.text} /></View>
      {menu && <MenuDialog open onClose={() => setMenu(false)} items={more} />}
      <IconButton label="Search" bg={c.elevated} onPress={() => r.push('/explore' as any)} icon={<Search size={19} color={c.text} />} />
      {guest ? <Button size="sm" title="Log in" onPress={() => r.push('/login' as any)} /> : <>
        <IconButton label={unread ? `Notifications, ${unread} unread` : 'Notifications'} badge={unread > 0} bg={c.elevated} onPress={() => r.push('/notifications' as any)} icon={<Bell size={19} color={c.text} />} />
        <IconButton label="Messages" bg={c.elevated} onPress={() => r.push('/messages' as any)} icon={<MessageCircle size={19} color={c.text} />} /></>}
    </View>
  );
}
function TabBar({ path }: { path: string }) {
  const th = useTheme(); const me = useAuth((s) => s.me); const gate = useGate(); const setCreate = useOverlays((s) => s.setCreate);
  const onMedia = path.startsWith('/shorts');
  const bg = onMedia ? 'rgba(0,0,0,0.72)' : th.c.bg; const off = onMedia ? '#D5D7DE' : th.c.text2; const onC = onMedia ? '#fff' : th.c.primaryText;
  const mine = me ? `/u/${me.username}` : '/login';
  const item = (href: string, label: string, icon: (c: string) => React.ReactNode) => { const on = href === '/' ? path === '/' : path.startsWith(href); return <Tap key={href} href={href} aria-label={label} aria-current={on ? 'page' : undefined} hover={false} style={{ flex: 1, height: 58, alignItems: 'center', justifyContent: 'center' }}>{icon(on ? onC : off)}</Tap>; };
  return (
    <View role="navigation" aria-label="Main" style={{ position: 'fixed' as any, left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: bg, borderTopWidth: onMedia ? 0 : 1, borderColor: th.c.hairline, zIndex: 30, paddingBottom: 'env(safe-area-inset-bottom)' as any }}>
      {item('/pulse', 'Pulse', (c) => <GlobeNavIcon size={25} color={c} />)}
      {item('/', 'Home', (c) => <FeedNavIcon size={21} color={c} />)}
      <Tap aria-label="Create" hover={false} onPress={() => gate('create a post', () => setCreate(true))} style={{ flex: 1, height: 58, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 42, height: 34, borderRadius: 11, backgroundColor: th.c.primary, alignItems: 'center', justifyContent: 'center' }}><Plus size={22} color="#fff" strokeWidth={2.5} /></View></Tap>
      {item('/shorts', 'Shorts', (c) => <PlayNavIcon size={22} color={c} />)}
      {item(mine, me ? 'Profile' : 'Log in', () => <Avatar user={me} size={28} />)}
    </View>
  );
}
function LoginPrompt() {
  const { prompt, setPrompt } = useAuth(); const r = useRouter(); const { c } = useTheme();
  const go = (p: string) => { setPrompt(null); r.push(p as any); };
  return (
    <Dialog open={!!prompt} onClose={() => setPrompt(null)} width={400}>
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 12 }}><LogoMark size={52} color={c.primaryText} /><T size={21} weight="bold" align="center">Log in to {prompt}</T><T tone="secondary" align="center">Join INFLIQ to follow creators, react and share your own stories.</T></View>
      <Button title="Log in" size="lg" full onPress={() => go('/login')} /><Button title="Create a new account" size="lg" variant="secondary" full onPress={() => go('/signup')} />
    </Dialog>
  );
}
