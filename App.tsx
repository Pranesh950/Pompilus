import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ConnectionsProvider } from './src/context/ConnectionsContext';
import { isDemoMode } from './src/lib/env';
import { configureNotificationChannel } from './src/lib/notifications';
import { registerPushToken } from './src/lib/push';
import { RootNavigator } from './src/navigation/RootNavigator';
import { warmDemoStore } from './src/services/demoStore';
import { colors } from './src/theme';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.text,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
    notification: colors.accent,
  },
};

/** Keeps pushTokens/{uid} fresh; reminders themselves are scheduled locally. */
function PushRegistrar() {
  const { profile } = useAuth();

  useEffect(() => {
    if (!profile || isDemoMode) return;
    void registerPushToken(profile.uid);
  }, [profile?.uid, profile]);

  return null;
}

export default function App() {
  useEffect(() => {
    void configureNotificationChannel();
    if (isDemoMode) void warmDemoStore();
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ConnectionsProvider>
          <NavigationContainer theme={navigationTheme}>
            <RootNavigator />
          </NavigationContainer>
          <PushRegistrar />
          <StatusBar style="dark" />
        </ConnectionsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
