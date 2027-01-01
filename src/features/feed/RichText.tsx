import React, { useState } from 'react';
import { Link } from 'expo-router';
import { Text } from 'react-native';
import { T } from '@/ui';
import { font, useTheme } from '@/theme';

const TOKEN = /(https?:\/\/[^\s<>"']+[^\s<>"'.,!?;:)\]]|#[\p{L}\p{N}_]+|@[A-Za-z0-9_](?:[A-Za-z0-9_.]*[A-Za-z0-9_])?)/gu;
type Props = { text: string; size?: number; color?: string; accent?: string; weight?: React.ComponentProps<typeof T>['weight']; align?: React.ComponentProps<typeof T>['align']; lead?: React.ReactNode; clamp?: number; lh?: number };

/** Text with linked #hashtags, @mentions and URLs. `clamp` = characters shown before "more". */
export function RichText({ text, size = 14.5, color, accent, weight, align, lead, clamp, lh }: Props) {
  const { c } = useTheme(); const [open, setOpen] = useState(false);
  const tint = accent ?? c.primaryText;
  let shown = text; let cut = false;
  if (clamp && !open) {
    const byLines = text.split('\n').slice(0, 4).join('\n');
    if (byLines.length < text.length || text.length > clamp * 1.15) {
      const s = byLines.slice(0, clamp); const sp = s.lastIndexOf(' ');
      shown = (s.length < byLines.length && sp > clamp * 0.6 ? s.slice(0, sp) : s).trimEnd(); cut = true;
    }
  }
  const link = { color: tint, fontFamily: font.medium };
  return (
    <T size={size} color={color} weight={weight} align={align} lh={lh} style={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' } as any}>
      {lead}
      {shown.split(TOKEN).map((p, i) => {
        if (i % 2 === 0) return p;
        if (p[0] === '#') return <Link key={i} href={`/hashtag/${encodeURIComponent(p.slice(1))}` as any} style={link}>{p}</Link>;
        if (p[0] === '@') return <Link key={i} href={`/u/${p.slice(1)}` as any} style={link}>{p}</Link>;
        return <Text key={i} style={link} {...({ href: p, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer nofollow' } } as any)}>{p.replace(/^https?:\/\/(www\.)?/, '')}</Text>;
      })}
      {cut ? <Text role="button" {...({ tabIndex: 0, onKeyDown: (e: any) => { if (e.key === 'Enter') setOpen(true); } } as any)} aria-label="Show full text" onPress={() => setOpen(true)} style={{ color: color ?? c.text2, fontFamily: font.medium }}>… more</Text> : null}
    </T>
  );
}
