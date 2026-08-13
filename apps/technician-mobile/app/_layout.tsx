import 'react-native-reanimated';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { MobileRuntimeProvider } from '@home/mobile-foundation';
import { palette } from '@home/ui-kit';

export default function RootLayout() {
  return (
    <MobileRuntimeProvider
      defaultIdentity="user-service-dispatcher"
      identityStorageKey="home-service-technician-identity"
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.canvas } }}
        />
      </GestureHandlerRootView>
    </MobileRuntimeProvider>
  );
}
