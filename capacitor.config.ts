import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Обёртка Android (APK/AAB) вокруг веб-сборки игры.
 * Сборка веба под устройство: CAP_BUILD=1 npm run build && npx cap sync android
 * Далее: cd android && ./gradlew assembleDebug (или assembleRelease для подписанного AAB).
 */
const config: CapacitorConfig = {
  appId: 'ru.div1kik.groomingsalon',
  appName: 'Лапки и бантики',
  webDir: 'dist',
  android: {
    backgroundColor: '#f7dcd3',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
