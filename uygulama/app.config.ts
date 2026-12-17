import type { ExpoConfig } from 'expo/config';

/*
 * Uygulamanın adı ve mağaza paket kimliği burada, tek yerde durur.
 * Ümit 17 Aralık 2026'da kesinleştirdi: ad "Vizeli", paket kimliği "online.vizeli.app" (iOS ve Android).
 * Paket kimliği mağazaya ilk yüklemeden sonra değiştirilemez.
 */
const UYGULAMA_ADI = 'Vizeli';
const PAKET_KIMLIGI = 'online.vizeli.app';

/* Expo hesabı açılıp proje bağlanınca (eas init) Expo'nun verdiği proje kimliği buraya ya da EAS_PROJE_KIMLIGI ortam değişkenine yazılır.
   Telefona bildirim (push) göndermek için gerekir; Expo Go denemesi için gerekmez. */
const EAS_PROJE_KIMLIGI = process.env.EAS_PROJE_KIMLIGI ?? '';

const LACIVERT = '#2a1850';

const config: ExpoConfig = {
  name: UYGULAMA_ADI,
  slug: 'vizeli',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'vizeli',
  userInterfaceStyle: 'automatic',
  backgroundColor: LACIVERT,
  ios: {
    bundleIdentifier: PAKET_KIMLIGI,
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: PAKET_KIMLIGI,
    adaptiveIcon: {
      backgroundColor: LACIVERT,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-notifications',
      {
        color: LACIVERT,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: LACIVERT,
        image: './assets/images/splash-icon.png',
        imageWidth: 160,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    /* Site ve API adresi. Site ile uygulama aynı sunucuyu ve aynı veriyi kullanır. */
    siteKok: 'https://vizeli.online',
    /* Toplayıcının (GitHub Actions) ürettiği radar verisi; site de buradan okur. */
    veriKok: 'https://umityasarh.github.io/vizeli/data/',
    ...(EAS_PROJE_KIMLIGI ? { eas: { projectId: EAS_PROJE_KIMLIGI } } : {}),
  },
};

export default config;
