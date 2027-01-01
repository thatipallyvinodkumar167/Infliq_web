import React from 'react';
import { Link } from 'expo-router';
import { useTheme } from '@/theme';

const TOKEN = /(https?:\/\/[^\s<>"']+[^\s<>"'.,!?;:)\]]|#[\p{L}\p{N}_]+|@[A-Za-z0-9_.]*[A-Za-z0-9_])/gu;
/** Caption text with tappable hashtags, mentions and web links. Render inside a T. */
export function RichText({ text, color }: { text: string; color?: string }) {
  const { c } = useTheme();
  const style = { color: color ?? c.primaryText, fontWeight: '600' } as const;
  return (<>{text.split(TOKEN).map((t, i) => {
    if (i % 2 === 0) return t;
    if (t[0] === '#') return <Link key={i} href={`/hashtag/${encodeURIComponent(t.slice(1))}` as any} style={style}>{t}</Link>;
    if (t[0] === '@') return <Link key={i} href={`/u/${t.slice(1)}` as any} style={style}>{t}</Link>;
    return <a key={i} href={t} target="_blank" rel="noopener noreferrer nofollow" style={{ color: style.color, wordBreak: 'break-all' }}>{t.replace(/^https?:\/\//, '')}</a>;
  })}</>);
}
/** Text plus any hashtags that are stored separately and not already written in it. */
export const withTags = (text?: string, tags?: string[]) => {
  const body = (text ?? '').trim(); const low = body.toLowerCase();
  const extra = (tags ?? []).map((t) => `#${t.replace(/^#/, '')}`).filter((t) => !low.includes(t.toLowerCase()));
  return [body, extra.join(' ')].filter(Boolean).join(' ');
};
