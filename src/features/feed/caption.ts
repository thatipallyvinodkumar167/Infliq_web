import type { Post } from '@/api/types';
/** Caption plus any hashtags stored separately and not already written in it. */
export const fullCaption = (p: Pick<Post, 'caption' | 'hashtags'>) => {
  const text = (p.caption || '').trim(); const low = text.toLowerCase();
  const extra = (p.hashtags ?? []).map((h) => `#${h.replace(/^#/, '')}`).filter((h) => h.length > 1 && !low.includes(h.toLowerCase()));
  return [text, extra.join(' ')].filter(Boolean).join('\n');
};
