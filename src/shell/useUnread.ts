import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { API_ORIGIN, authFetch } from '@/api/client';
import { api } from '@/api/endpoints';
import { queryClient } from '@/api/query';
import { usePageVisible } from '@/lib/usePageVisible';
import { ringBell } from '@/ui/Motion';
import { useAuth } from '@/auth/store';

export const useUnread = () => {
  const authed = useAuth((s) => s.status === 'authed');
  return useQuery({ queryKey: ['unread'], queryFn: async () => (await api.notifications.unread()).unreadCount, enabled: authed, staleTime: Infinity }).data ?? 0;
};
/** Live badge over SSE. fetch-based because EventSource cannot send the Authorization header. Mount once. */
export function useUnreadStream() {
  const authed = useAuth((s) => s.status === 'authed');
  // Only the tab being looked at holds the connection. Browsers allow about six per site on older networks, so a few open tabs could otherwise leave a new one loading forever.
  const visible = usePageVisible();
  useEffect(() => {
    if (!authed || !visible) return;
    const ac = new AbortController(); let delay = 2000;
    (async () => {
      while (!ac.signal.aborted) {
        try {
          const res = await authFetch(`${API_ORIGIN}/api/v1/notifications/stream`, { signal: ac.signal, headers: { Accept: 'text/event-stream' } });
          if (!res.ok || !res.body) throw new Error(String(res.status));
          delay = 2000;
          const rd = res.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
          for (;;) {
            const { value, done } = await rd.read(); if (done) break;
            buf += value; const parts = buf.split('\n\n'); buf = parts.pop() ?? '';
            for (const p of parts) {
              const line = p.split('\n').find((l) => l.startsWith('data:')); if (!line) continue;
              const n = JSON.parse(line.slice(5)).unreadCount as number;
              if (n > (queryClient.getQueryData<number>(['unread']) ?? n)) ringBell();
              if (n > (queryClient.getQueryData<number>(['unread']) ?? n)) void queryClient.invalidateQueries({ queryKey: ['notifications'] });
              queryClient.setQueryData(['unread'], n);
            }
          }
        } catch { if (ac.signal.aborted) return; }
        await new Promise((r) => setTimeout(r, delay)); delay = Math.min(delay * 2, 60_000);
      }
    })();
    return () => ac.abort();
  }, [authed, visible]);
}
