/** @type {import('expo/config').ExpoConfig} */
module.exports = {
  expo: {
    name: 'Pompilus',
    slug: 'pompilus',
    scheme: 'pompilus',
    version: '1.0.0',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    icon: './assets/icon.png',
    primaryColor: '#FFFC00',
    ios: {
      supportsTablet: false,
      bundleIdentifier: 'com.novievents.app',
      infoPlist: {
        NSContactsUsageDescription:
          'Pompilus uses your contacts to find classmates who are already on the app.',
      },
    },
    android: {
      package: 'com.novievents.app',
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
      permissions: ['android.permission.READ_CONTACTS', 'android.permission.POST_NOTIFICATIONS'],
      adaptiveIcon: {
        backgroundColor: '#070E18',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
    },
    plugins: [
      'expo-font',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 200,
          resizeMode: 'contain',
          backgroundColor: '#070E18',
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/icon.png',
          color: '#111111',
        },
      ],
      [
        'expo-contacts',
        {
          contactsPermission:
            'Pompilus uses your contacts to find classmates who are already on the app.',
        },
      ],
    ],
    extra: {
      eas: {
        projectId: process.env.EAS_PROJECT_ID,
      },
    },
  },
};
