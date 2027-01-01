import { toast } from '@/ui/toast';

/** Some in-app browsers refuse the clipboard API; the old copy command still works there. */
async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return; } catch { /* try the old way */ }
  const was = document.activeElement as HTMLElement | null;
  const box = document.createElement('textarea');
  box.value = text; box.readOnly = true; box.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  // An open dialog keeps focus to itself, so the field has to sit inside it.
  (document.querySelector('dialog[open], [aria-modal="true"]') ?? document.body).appendChild(box);
  box.select();
  const ok = document.execCommand('copy');
  box.remove(); was?.focus?.({ preventScroll: true });
  if (!ok) throw new Error('Copy refused');
}

export async function copyLink(path: string, done = 'Link copied'): Promise<boolean> {
  try { await copyText(window.location.origin + path); toast.success(done); return true; } catch { toast.error('Could not copy the link.'); return false; }
}

/** Native share sheet on touch devices, copied link elsewhere or when the sheet cannot open. Null when nothing was shared. */
export async function shareLink(path: string, title = 'INFLIQ', done?: string): Promise<'external' | 'copy_link' | null> {
  if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ url: window.location.origin + path, title }); return 'external'; } catch (e) { if ((e as Error)?.name === 'AbortError') return null; }
  }
  return (await copyLink(path, done)) ? 'copy_link' : null;
}
