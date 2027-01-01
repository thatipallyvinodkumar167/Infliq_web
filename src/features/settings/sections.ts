import { Accessibility, Activity, Archive, BadgeCheck, Bell, Bookmark, ChartNoAxesColumn, CircleHelp, CreditCard, Info, Languages, LifeBuoy, Lock, ShieldCheck, SunMoon, User, Users, Wrench, type LucideIcon } from 'lucide-react-native';

/** `open` sections work without an account. */
export type Section = { href: string; label: string; body: string; icon: LucideIcon; words?: string; open?: boolean };
export const GROUPS: { title: string; items: Section[] }[] = [
  { title: 'Account', items: [
    { href: '/settings/personal', label: 'Personal information', body: 'Name, photo, email and phone', icon: User, words: 'username bio birthday gender website location avatar profile contact' },
    { href: '/settings/security', label: 'Password and security', body: 'Password, two-factor, devices', icon: ShieldCheck, words: '2fa sessions login alerts recovery codes logged in emails' },
    { href: '/settings/tools', label: 'Account tools', body: 'Account type, export, deactivate', icon: Wrench, words: 'download data delete creator business personal close' },
    { href: '/settings/verified', label: 'Verified', body: 'Badge and verification', icon: BadgeCheck, words: 'blue badge membership' },
    { href: '/settings/payments', label: 'Payments and orders', body: 'Payment history', icon: CreditCard, words: 'billing subscription tip boost' },
  ] },
  { title: 'Privacy and people', items: [
    { href: '/settings/privacy', label: 'Privacy', body: 'Who can see and reach you', icon: Lock, words: 'private account activity status message comment tag contacts' },
    { href: '/settings/connections', label: 'Connections', body: 'Requests, close friends, blocked', icon: Users, words: 'follow requests muted restricted block mute friends' },
    { href: '/settings/notifications', label: 'Notifications', body: 'Alerts and do not disturb', icon: Bell, words: 'push email pause dnd quiet' },
  ] },
  { title: 'Your content', items: [
    { href: '/settings/activity', label: 'Your activity', body: 'Likes, comments and time spent', icon: Activity, words: 'history liked saved usage screen time' },
    { href: '/saved', label: 'Saved', body: 'Posts you saved', icon: Bookmark, words: 'bookmarks collections' },
    { href: '/archive', label: 'Archive', body: 'Posts and past stories', icon: Archive, words: 'story hidden' },
    { href: '/insights', label: 'Insights', body: 'Views and reach', icon: ChartNoAxesColumn, words: 'analytics statistics' },
  ] },
  { title: 'Display', items: [
    { href: '/settings/appearance', label: 'Appearance', body: 'Light, dark or system', icon: SunMoon, words: 'theme mode night', open: true },
    { href: '/settings/accessibility', label: 'Accessibility', body: 'Text size, motion, captions', icon: Accessibility, words: 'contrast autoplay data saver font' },
    { href: '/settings/language', label: 'Language', body: 'Your preferred language', icon: Languages, words: 'translate english hindi telugu' },
  ] },
  { title: 'Support', items: [
    { href: '/settings/help', label: 'Help', body: 'Topics and support requests', icon: LifeBuoy, words: 'contact ticket problem bug', open: true },
    { href: '/settings/faq', label: 'Questions', body: 'Quick answers', icon: CircleHelp, words: 'faq', open: true },
    { href: '/settings/about', label: 'About and policies', body: 'Terms, privacy, version', icon: Info, words: 'legal cookies licenses community guidelines child safety', open: true },
  ] },
];
export const isOpen = (path: string) => path.startsWith('/settings/policy') || GROUPS.some((g) => g.items.some((i) => i.open && i.href === path));
