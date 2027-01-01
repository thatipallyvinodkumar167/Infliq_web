import { create } from 'zustand';
import { api } from '@/api/endpoints';
import { tokens } from '@/api/client';
import { queryClient } from '@/api/query';
import type { LoginResult, Me } from '@/api/types';

type AuthState = {
  status: 'loading' | 'guest' | 'authed';
  me: Me | null;
  /** Non-null while the "log in to continue" dialog is open. */
  prompt: string | null;
  boot: () => Promise<void>;
  /** Call with any response that carries tokens (login, 2FA, account picker, register). */
  finishLogin: (r: LoginResult) => Promise<void>;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
  setPrompt: (p: string | null) => void;
};

export const useAuth = create<AuthState>((set, get) => ({
  status: tokens.get() ? 'loading' : 'guest',
  me: null,
  prompt: null,
  boot: async () => {
    if (!tokens.get()) return set({ status: 'guest', me: null });
    try {
      const { user } = await api.users.me();
      set({ me: user, status: 'authed' });
    } catch {
      // Keep the session on a network failure; only the server can end it (which clears the tokens).
      set({ status: tokens.get() ? 'authed' : 'guest' });
    }
  },
  finishLogin: async (r) => {
    if (!r.accessToken || !r.refreshToken) throw new Error('The server did not return a session. Please try again.');
    queryClient.clear();
    tokens.set({ accessToken: r.accessToken, refreshToken: r.refreshToken });
    set({ status: 'authed', me: (r.user as Me) ?? null, prompt: null });
    await get().refreshMe();
  },
  refreshMe: async () => {
    try { set({ me: (await api.users.me()).user }); } catch { /* summary from login stays in place */ }
  },
  logout: async () => {
    const t = tokens.get();
    try { await api.auth.logout(t?.refreshToken); } catch { /* local sign-out must always succeed */ }
    tokens.set(null);
    queryClient.clear();
    set({ status: 'guest', me: null });
  },
  setPrompt: (prompt) => set({ prompt }),
}));

tokens.subscribe((t) => {
  const s = useAuth.getState();
  if (!t && s.status !== 'guest') { queryClient.clear(); useAuth.setState({ status: 'guest', me: null }); }
  if (t && s.status === 'guest') void s.boot();
});

/** const gate = useGate(); gate('like posts', () => like.mutate()) : runs when signed in, else opens the login dialog. */
export function useGate() {
  return (reason: string, run: () => void) => {
    const s = useAuth.getState();
    if (s.status === 'authed') run(); else s.setPrompt(reason);
  };
}
