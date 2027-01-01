import React from 'react';
import { View } from 'react-native';
import { usePathname } from 'expo-router';
import { isChunkError, reloadForChunk } from '@/lib/lazy';
import { Button, T } from '@/ui';

export function PageProblem({ error, retry }: { error: Error; retry: () => void }) {
  const chunk = isChunkError(error);
  return (
    <View role="alert" style={{ flex: 1, minHeight: '80vh' as any, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}>
      <T size={22} weight="bold">This page hit a problem</T>
      <T tone="secondary" align="center">{chunk ? 'Part of this page could not be loaded. Check your connection and reload.' : 'Reload to try again. Your posts and account are not affected.'}</T>
      <Button title="Reload" onPress={() => { if (chunk) window.location.reload(); else retry(); }} style={{ alignSelf: 'center' }} />
    </View>
  );
}

type State = { error: Error | null; path: string };
/** Keeps a crash inside the page, so the menu still works. Opening another page clears it. Must sit inside the navigator: one that unmounts forgets its address and lands on Home. */
export const PageBoundary = ({ children }: { children: React.ReactNode }) => <Boundary path={usePathname()}>{children}</Boundary>;
class Boundary extends React.Component<{ path: string; children: React.ReactNode }, State> {
  state: State = { error: null, path: this.props.path };
  static getDerivedStateFromError(error: Error) { return { error }; }
  static getDerivedStateFromProps(p: { path: string }, s: State) { return p.path === s.path ? null : { path: p.path, error: null }; }
  componentDidCatch(error: Error) { reloadForChunk(error); }
  render() { return this.state.error ? <PageProblem error={this.state.error} retry={() => this.setState({ error: null })} /> : this.props.children; }
}
