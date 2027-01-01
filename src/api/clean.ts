// Screens assume names and text are strings and lists hold no gaps. A damaged record would otherwise crash the page,
// so every response is tidied once here.
const TEXT = new Set(['name', 'username', 'caption', 'title', 'description', 'body', 'category', 'tag', 'topic', 'created_at', 'createdAt']);
const LISTS = new Set(['hashtags', 'media', 'taggedUsers', 'memberPreview', 'chapters', 'posts', 'videos', 'relatedVideos', 'communities', 'comments']);

export function clean<T>(value: T, key = ''): T {
  if (Array.isArray(value)) {
    const items = LISTS.has(key) ? value.filter((x) => x != null) : value;
    return items.map((x) => clean(x)) as T;
  }
  if (value === null) return (TEXT.has(key) ? '' : LISTS.has(key) ? [] : null) as T;
  if (typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, clean(v, k)])) as T;
}
