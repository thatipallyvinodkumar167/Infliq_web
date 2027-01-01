import { create } from 'zustand';
/** Global overlays that any screen can open. */
export const useOverlays = create<{ create: boolean; setCreate: (v: boolean) => void }>((set) => ({ create: false, setCreate: (create) => set({ create }) }));
/** Routes that fill the screen: no top bar, no right rail, no bottom padding. */
export const isImmersive = (path: string) => path.startsWith('/shorts') || path.startsWith('/stories');
export const isAuthRoute = (path: string) => ['/login', '/signup', '/forgot-password'].includes(path);
