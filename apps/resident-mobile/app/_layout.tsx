import 'react-native-reanimated';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { MobileRuntimeProvider } from '@home/mobile-foundation';
import { palette } from '@home/ui-kit';
import { ResidentHomeProvider } from '../src/features/home/runtime';

export default function RootLayout() {
  return (
    <MobileRuntimeProvider
      defaultIdentity="user-h01-supervisor"
      identityStorageKey="home-service-resident-identity"
    >
      <ResidentHomeProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider>
            <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: palette.canvas }}>
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: palette.canvas },
                }}
              />
            </SafeAreaView>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </ResidentHomeProvider>
    </MobileRuntimeProvider>
  );
}
