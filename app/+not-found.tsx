import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Compass } from 'lucide-react-native';
import { Button, Empty, Page } from '@/ui';

export default function NotFound() {
  const router = useRouter();
  React.useEffect(() => { document.title = 'Page not found · INFLIQ'; }, []);
  return (
    <Page>
      <View style={{ paddingTop: '14vh' as any }}>
        <Empty icon={Compass} title="This page is not here" body="The link may be broken, or the page may have been removed." />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: -28 }}><Button title="Go to home" onPress={() => router.replace('/' as any)} /><Button title="Explore" variant="secondary" onPress={() => router.replace('/explore' as any)} /></View>
      </View>
    </Page>
  );
}
