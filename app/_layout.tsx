import React, { useEffect } from 'react';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold, useFonts } from '@expo-google-fonts/dm-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import { Navigator, Slot, type ErrorBoundaryProps } from 'expo-router';
import { queryClient } from '@/api/query';
import { useAuth } from '@/auth/store';
import { reloadForChunk } from '@/lib/lazy';
import { PageBoundary, PageProblem } from '@/shell/PageBoundary';
import { Shell } from '@/shell/Shell';
import { ThemeProvider } from '@/theme';
import { MotionHost } from '@/ui/Motion';
import { Toaster } from '@/ui/toast';

/** Last resort, when the shell itself fails. Page crashes are caught inside Shell, where the menu stays usable. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { reloadForChunk(error); }, [error]);
  return <PageProblem error={error} retry={() => { void retry(); }} />;
}

export default function RootLayout() {
  // The page shows without waiting for the font files; text picks the font up as it arrives.
  useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold });
  const boot = useAuth((s) => s.boot);
  useEffect(() => { void boot(); }, [boot]);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider><Shell><Navigator><PageBoundary><Slot /></PageBoundary></Navigator></Shell><MotionHost /><Toaster /></ThemeProvider>
    </QueryClientProvider>
  );
}
