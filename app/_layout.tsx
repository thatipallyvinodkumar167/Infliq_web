import React, { useEffect } from 'react';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold, useFonts } from '@expo-google-fonts/dm-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import { Slot, type ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';
import { queryClient } from '@/api/query';
import { useAuth } from '@/auth/store';
import { Shell } from '@/shell/Shell';
import { ThemeProvider } from '@/theme';
import { Button, T } from '@/ui';
import { Toaster } from '@/ui/toast';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <View role="alert" style={{ minHeight: '100vh' as any, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}><T size={22} weight="bold">This page hit a problem</T><T tone="secondary" align="center">Reload to try again. Your posts and account are not affected.</T><Button title="Reload" onPress={() => { void retry(); }} style={{ alignSelf: 'center' }} /></View>;
}

export default function RootLayout() {
  // The page shows without waiting for the font files; text picks the font up as it arrives.
  useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold });
  const boot = useAuth((s) => s.boot);
  useEffect(() => { void boot(); }, [boot]);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider><Shell><Slot /></Shell><Toaster /></ThemeProvider>
    </QueryClientProvider>
  );
}
