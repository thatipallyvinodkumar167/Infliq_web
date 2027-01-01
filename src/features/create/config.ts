import type { PostType } from '@/api/types';

export type Kind = PostType;
export const CATEGORIES = ['Tech', 'Music', 'Education', 'Vlog', 'Gaming', 'Fitness'];
export const CAPTION_MAX = 2200;
export const MAX_TAGS = 30;
export const MAX_PEOPLE = 30;

type Config = {
  title: string; publish: string; done: string;
  /** Most files it can hold. 0 means text only. */
  max: number; images: boolean; video: boolean; maxSeconds: number; tooLong: string; ratio: number;
  captionLabel: string; captionHint: string; captionMax: number;
  audio?: boolean; people?: boolean; location?: boolean; category?: boolean; community?: boolean; pulse?: boolean; visibility?: boolean; draft?: boolean; schedule?: boolean;
};
const HOURS_4 = 14_400;
const long = 'Videos can be up to 4 hours long.';

/**
 * Drafts and schedules only keep what POST /posts/drafts and /posts/scheduled store. Neither sets the 24 hour expiry or
 * the anonymous flag, so stories cannot be scheduled, and ghost notes can be neither saved nor scheduled.
 */
export const CONFIG: Record<Kind, Config> = {
  post: {
    title: 'New post', publish: 'Share post', done: 'Post shared', max: 10, images: true, video: true, maxSeconds: HOURS_4, tooLong: long, ratio: 1,
    captionLabel: 'Caption', captionHint: 'Write a caption. Add #hashtags to help people find it.', captionMax: CAPTION_MAX,
    audio: true, people: true, location: true, category: true, community: true, pulse: true, visibility: true, draft: true, schedule: true,
  },
  short: {
    title: 'New short', publish: 'Share short', done: 'Short shared', max: 1, images: false, video: true, maxSeconds: 180, tooLong: 'Shorts can be up to 3 minutes long. Upload longer videos to Vision.', ratio: 9 / 16,
    captionLabel: 'Caption', captionHint: 'Describe your short. Add #hashtags to help people find it.', captionMax: CAPTION_MAX,
    audio: true, people: true, location: true, category: true, visibility: true, draft: true, schedule: true,
  },
  story: {
    title: 'New story', publish: 'Share story', done: 'Story shared', max: 1, images: true, video: true, maxSeconds: 60, tooLong: 'Story videos can be up to 60 seconds long.', ratio: 9 / 16,
    captionLabel: 'Caption', captionHint: 'Say something about this moment (optional)', captionMax: CAPTION_MAX,
    audio: true, people: true, location: true, visibility: true, draft: true,
  },
  vision: {
    title: 'Upload to Vision', publish: 'Publish to Vision', done: 'Published to Vision', max: 1, images: false, video: true, maxSeconds: HOURS_4, tooLong: 'Vision videos can be up to 4 hours long.', ratio: 16 / 9,
    captionLabel: 'Description', captionHint: 'Tell viewers what this video is about', captionMax: 5000,
    people: true, location: true, category: true, visibility: true, draft: true,
  },
  ghost_note: {
    title: 'New ghost note', publish: 'Post anonymously', done: 'Ghost note posted', max: 0, images: false, video: false, maxSeconds: 0, tooLong: '', ratio: 1,
    captionLabel: 'Your note', captionHint: 'Say what you would not say with your name on it', captionMax: CAPTION_MAX,
  },
  verified_voice: {
    title: 'New verified voice', publish: 'Share verified voice', done: 'Verified voice shared', max: 10, images: true, video: true, maxSeconds: HOURS_4, tooLong: long, ratio: 1,
    captionLabel: 'Your statement', captionHint: 'Share news or an update with your verified badge', captionMax: CAPTION_MAX,
    people: true, location: true, category: true, visibility: true, draft: true, schedule: true,
  },
};
export const isKind = (s: unknown): s is Kind => typeof s === 'string' && s in CONFIG;
export const acceptFor = (k: Kind) => [CONFIG[k].images && 'image/jpeg,image/png,image/webp,.heic,.heif', CONFIG[k].video && 'video/mp4,video/quicktime,video/webm'].filter(Boolean).join(',');

/** Any script, not only Latin: the server's own caption parser is ASCII only, so we also send the list. */
export const parseTags = (text: string) =>
  Array.from(new Set((text.match(/#([\p{L}\p{M}\p{N}_]{1,50})/gu) ?? []).map((t) => t.slice(1).toLowerCase()))).slice(0, MAX_TAGS);

/** "1:02:03", "2:03" or "45" to seconds. null when it is not a time. */
export function parseTime(s: string): number | null {
  const v = s.trim();
  if (!/^\d+(:[0-5]?\d){0,2}$/.test(v)) return null;
  return v.split(':').reduce((a, b) => a * 60 + Number(b), 0);
}
