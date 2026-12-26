/** Версия игры и адреса для обновления Android-сборки (APK поверх старой версии). */
export const APP_VERSION = '1.14.1';
/** Должен совпадать с versionCode в android/app/build.gradle (для веб-проверок и тестов). */
export const APP_VERSION_CODE = 25;
/**
 * Манифест последней сборки: его публикует CI вместе с APK в GitHub Release `apk-latest`.
 * В обычном браузере обновление не нужно (GitHub Pages всегда отдаёт свежую версию).
 */
export const UPDATE_MANIFEST_URL = 'https://github.com/Div1kik/GroomingSalonNew/releases/latest/download/update.json';
export const APK_DOWNLOAD_URL = 'https://github.com/Div1kik/GroomingSalonNew/releases/latest/download/app-debug.apk';

export interface UpdateInfo {
  versionCode: number;
  versionName?: string;
  apkUrl?: string;
  notes?: string;
  builtAt?: string;
}

/** Нативный мост Android-оболочки (MainActivity): версия установленного APK и установка обновления. */
export interface NativeUpdater {
  versionCode(): number;
  downloadAndInstall(url: string): void;
  openUrl?(url: string): void;
}
