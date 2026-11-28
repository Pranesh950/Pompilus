import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';

import { isDemoMode } from './env';
import { db } from './firebase';

/**
 * Stores a push token in pushTokens/{uid} for future remote delivery. The two
 * event reminders are scheduled locally (see lib/notifications.ts), so remote
 * sending is optional and needs a server-side sender — see README.
 */
export async function registerPushToken(uid: string): Promise<void> {
  if (isDemoMode) return;

  try {
    const permissions = await Notifications.getPermissionsAsync();
    if (permissions.status !== 'granted') return;

    let token: string | null = null;
    let tokenType: 'fcm' | 'apns' | 'expo' = Platform.OS === 'ios' ? 'apns' : 'fcm';

    try {
      const deviceToken = await Notifications.getDevicePushTokenAsync();
      token = deviceToken.data;
    } catch {
      // Expo Go and builds without FCM credentials cannot get a device token,
      // so fall back to an Expo push token when a project id is available.
      const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
      if (projectId) {
        const expoToken = await Notifications.getExpoPushTokenAsync({ projectId });
        token = expoToken.data;
        tokenType = 'expo';
      }
    }

    if (!token) return;

    await setDoc(doc(db, 'pushTokens', uid), {
      fcmToken: token,
      tokenType,
      platform: Platform.OS,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Push token registration skipped', error);
  }
}
