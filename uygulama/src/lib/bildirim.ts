/*
 * Telefona randevu bildirimi (push).
 * Akış: uygulama Expo'dan bu cihaza özel bir bildirim adresi (Expo push token) alır, vizeli.online'a kaydeder;
 * takip edilen ülkede açılış olunca sunucu, e-postayla birlikte bu adrese de bildirim gönderir.
 *
 * Şartlar (hepsi gerekir):
 *  1) Expo hesabı ve proje kimliği (app.config.ts → EAS_PROJE_KIMLIGI)
 *  2) Android için Firebase (FCM) anahtarının Expo'ya yüklenmesi
 *  3) Sunucuda "cihaz_kaydet" desteği (site/api/hesap.php, yayına Ümit'in onayıyla)
 *  4) Expo Go değil, test derlemesi: Expo Go Android'de uzak bildirimi desteklemiyor.
 * Şartlar tamam değilse uygulama sessizce e-posta bildirimiyle devam eder.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import { ApiHatasi, hesap } from '@/lib/api';
import { t } from '@/dil';

const KAYITLI = 'vizeli_push_token';

export type PushDurum = { destek: true } | { destek: false; neden: string };

function projeKimligi(): string | undefined {
  const ek = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return ek?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
}

export function pushDurumu(): PushDurum {
  if (Platform.OS === 'web') return { destek: false, neden: t('push.web') };
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient)
    return { destek: false, neden: t('push.expoGo') };
  if (!projeKimligi()) return { destek: false, neden: t('push.projeYok') };
  return { destek: true };
}

/* Bildirim modülü yalnızca destekleniyorsa yüklenir (Expo Go'da uyarı vermesin diye). */
function modul(): typeof import('expo-notifications') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as typeof import('expo-notifications');
}

export function bildirimGosterimiAyarla(): void {
  if (!pushDurumu().destek) return;
  modul().setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export type KayitSonucu = 'tamam' | 'izin_yok' | 'desteklenmiyor' | 'sunucu_hazir_degil';

/* Bildirim izni ister ve cihazı üyenin hesabına kaydeder. Giriş yapılmış olmalı. */
export async function pushKaydet(): Promise<KayitSonucu> {
  if (!pushDurumu().destek) return 'desteklenmiyor';
  const N = modul();
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('randevu', {
      name: t('push.kanal'),
      importance: N.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  let izin = await N.getPermissionsAsync();
  if (!izin.granted && izin.canAskAgain) izin = await N.requestPermissionsAsync();
  if (!izin.granted) return 'izin_yok';
  const { data: token } = await N.getExpoPushTokenAsync({ projectId: projeKimligi() });
  try {
    await hesap({ is: 'cihaz_kaydet', token, platform: Platform.OS });
  } catch (e) {
    if (e instanceof ApiHatasi && e.kod === 404) return 'sunucu_hazir_degil';
    throw e;
  }
  await AsyncStorage.setItem(KAYITLI, token);
  return 'tamam';
}

/* Bildirim izni ister ve bu telefonun Expo bildirim adresini verir; sunucuya kaydı site yapar (site-kopru.ts). */
export async function pushAdresiAl(): Promise<{ token: string; platform: string } | null> {
  if (!pushDurumu().destek) return null;
  const N = modul();
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('randevu', {
      name: t('push.kanal'),
      importance: N.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  let izin = await N.getPermissionsAsync();
  if (!izin.granted && izin.canAskAgain) izin = await N.requestPermissionsAsync();
  if (!izin.granted) return null;
  const { data: token } = await N.getExpoPushTokenAsync({ projectId: projeKimligi() });
  await AsyncStorage.setItem(KAYITLI, token);
  return { token, platform: Platform.OS };
}

/* Çıkışta ve hesap silinirken: bu cihaza artık bildirim gitmesin. */
export async function pushKaydiniSil(): Promise<void> {
  const token = await AsyncStorage.getItem(KAYITLI);
  if (!token) return;
  try {
    await hesap({ is: 'cihaz_sil', token });
  } finally {
    await AsyncStorage.removeItem(KAYITLI);
  }
}

export async function pushKayitliMi(): Promise<boolean> {
  return !!(await AsyncStorage.getItem(KAYITLI));
}

/* Bildirime dokununca: randevu bildiriminde ülke adı ({ ulke: "Hollanda" }), hava uyarısında kayıtlı rota ({ sayfa: "rota", plan: 12 }).
   Uygulama kapalıyken gelen dokunuş da yakalanır. */
export type Dokunus = { ulke: string } | { plan: number };
export function bildirimDokunusunuDinle(ac: (d: Dokunus) => void): () => void {
  if (!pushDurumu().destek) return () => {};
  const N = modul();
  const isle = (y: { notification: { request: { content: { data?: Record<string, unknown> | null } } } } | null | undefined) => {
    const v = y?.notification.request.content.data;
    if (v?.sayfa === 'rota' && typeof v.plan === 'number') ac({ plan: v.plan });
    else if (typeof v?.ulke === 'string' && v.ulke) ac({ ulke: v.ulke });
  };
  isle(N.getLastNotificationResponse());
  const abone = N.addNotificationResponseReceivedListener(isle);
  return () => abone.remove();
}
