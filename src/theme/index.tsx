import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import { create } from 'zustand';
import { storage } from '@/lib/storage';
import { bp, dark, highContrast, light, type Palette } from './tokens';

export * from './tokens';
export type ThemeMode = 'light' | 'dark' | 'system';

export const useThemeMode = create<{ mode: ThemeMode; setMode: (m: ThemeMode) => void }>((set) => ({
  mode: (storage.get('theme') as ThemeMode) || 'system',
  setMode: (mode) => { storage.set('theme', mode); set({ mode }); },
}));

export const useContrast = create<{ high: boolean; setHigh: (v: boolean) => void }>((set) => ({
  high: storage.get('contrast') === 'high',
  setHigh: (high) => { storage.set('contrast', high ? 'high' : 'normal'); set({ high }); },
}));

type ThemeValue = { c: Palette; isDark: boolean };
const Ctx = createContext<ThemeValue>({ c: light, isDark: false });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const mode = useThemeMode((s) => s.mode);
  const high = useContrast((s) => s.high);
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  const value = useMemo(() => ({ c: high ? highContrast[isDark ? 'dark' : 'light'] : isDark ? dark : light, isDark }), [isDark, high]);
  useEffect(() => {
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    document.body.style.backgroundColor = value.c.bg;
  }, [isDark, value]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);

/** Forces the dark palette below it (Shorts, story viewer and other media stages). */
export function DarkZone({ children }: { children: React.ReactNode }) {
  return <Ctx.Provider value={{ c: dark, isDark: true }}>{children}</Ctx.Provider>;
}

export function useLayout() {
  const { width, height } = useWindowDimensions();
  return { width, height, isMobile: width < bp.tablet, isTablet: width >= bp.tablet && width < bp.desktop, isDesktop: width >= bp.desktop, isWide: width >= bp.wide };
}
