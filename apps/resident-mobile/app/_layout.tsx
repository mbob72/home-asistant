import 'react-native-reanimated';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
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
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: palette.canvas },
            }}
          />
        </GestureHandlerRootView>
      </ResidentHomeProvider>
    </MobileRuntimeProvider>
  );
}
