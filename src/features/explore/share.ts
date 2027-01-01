import { toast } from '@/ui';
/** Native share sheet on touch devices, copied link elsewhere. For pages that are not posts. */
export async function shareLink(path: string, title: string) {
  const url = window.location.origin + path;
  try {
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) await navigator.share({ url, title });
    else { await navigator.clipboard.writeText(url); toast.success('Link copied'); }
  } catch (e) { if ((e as Error)?.name !== 'AbortError') toast.error('Could not share this link.'); }
}
