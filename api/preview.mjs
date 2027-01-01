// Chat apps and social sites do not run JavaScript, so a shared link would always show the same card.
// vercel.json sends only their preview fetchers here; people always get the real page.
const API = (process.env.EXPO_PUBLIC_API_URL || 'https://16.112.220.169.sslip.io').replace(/\/+$/, '') + '/api/v1';
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const ABOUT = 'INFLIQ: share posts, stories, shorts and long-form Vision videos with the communities that matter to you.';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const short = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
const https = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);

async function read(path) {
  try {
    const r = await fetch(API + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(4000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
// Read as a visitor without an account, and only public things from public accounts get their own card.
const open = (x) => !!x && x.visibility === 'public' && !x.author?.isPrivate && !x.is_archived && !x.is_draft;

/** What to show for a path, or null for the general card. */
export async function card(kind, id) {
  if (kind === 'user') return /^[\w.]{1,40}$/.test(id) ? { path: `/u/${id}`, title: `@${id} on INFLIQ`, text: `See posts, shorts and videos from @${id}.` } : null;
  if (!UUID.test(id)) return null;
  if (kind === 'vision') {
    const v = (await read(`/vision/${id}`))?.video;
    if (!open(v)) return null;
    return { path: `/vision/${id}`, title: short(v.title || v.description, 90) || 'Video on INFLIQ', text: short(v.title ? v.description : '', 180) || `Video by ${v.author ? `@${v.author.username}` : 'Ghost Note'}`, image: https(v.playback?.thumbnailUrl), video: true };
  }
  const p = (await read(`/posts/${id}`))?.post;
  if (!open(p) || p.type === 'story') return null;
  const who = p.author && !p.is_anonymous ? `@${p.author.username}` : 'Ghost Note';
  const m = p.media?.[0];
  return {
    path: p.type === 'short' ? `/shorts?id=${id}` : `/post/${id}`, title: `${who} on INFLIQ`, text: short(p.caption || p.title, 180) || (p.type === 'short' ? 'Watch this short.' : 'See this post.'),
    image: https(m && (m.kind === 'video' ? m.thumbnail_url : m.thumbnail_url || m.cdn_url)), video: m?.kind === 'video',
  };
}

export function page(site, c) {
  const x = c ?? { path: '/', title: 'INFLIQ — Connects in an instant', text: ABOUT };
  const url = esc(site + x.path); const title = esc(x.title); const text = esc(x.text); const image = esc(x.image || `${site}/og.png`);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="description" content="${text}"><link rel="canonical" href="${url}">
<meta property="og:site_name" content="INFLIQ"><meta property="og:type" content="${x.video ? 'video.other' : 'website'}"><meta property="og:url" content="${url}"><meta property="og:title" content="${title}"><meta property="og:description" content="${text}"><meta property="og:image" content="${image}">
<meta name="twitter:card" content="${x.image ? 'summary_large_image' : 'summary'}"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${text}"><meta name="twitter:image" content="${image}">
</head><body><p><a href="${url}">${title}</a></p></body></html>`;
}

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams;
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://www.infliq.in';
  const c = await card(q.get('kind') ?? '', q.get('id') ?? '');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Short, so a post that is deleted or made private soon stops showing its card.
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
  res.end(page((process.env.SITE_URL || site).replace(/\/+$/, ''), c));
}
