import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { bildirimDokunusunuDinle, bildirimGosterimiAyarla } from '@/lib/bildirim';
import { OturumSaglayici } from '@/lib/oturum';
import { siraliUlkeler } from '@/lib/radar';
import { RadarSaglayici, useRadar } from '@/lib/radar-baglam';
import { DilSaglayici, t } from '@/dil';

SplashScreen.preventAutoHideAsync();
bildirimGosterimiAyarla();

export default function KokDuzen() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <DilSaglayici>
        <Gezinme />
      </DilSaglayici>
    </SafeAreaProvider>
  );
}

/* Dil sağlayıcısının içinde çizilir; dil değişince başlıklar da yeni dille kurulur. */
function Gezinme() {
  const sema = useColorScheme() === 'dark' ? 'dark' : 'light';
  const renk = Colors[sema];
  const tema = sema === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...tema, colors: { ...tema.colors, primary: renk.brand, background: renk.background, card: renk.background, text: renk.text, border: renk.line } }}>
      <OturumSaglayici>
        <RadarSaglayici>
          <BildirimYonlendir />
          <Stack screenOptions={{ headerTintColor: renk.brand, headerTitleStyle: { color: renk.text }, headerStyle: { backgroundColor: renk.background }, headerBackTitle: t('baslik.geri') }}>
            <Stack.Screen name="(sekmeler)" options={{ headerShown: false, title: 'Vizeli' }} />
            <Stack.Screen name="ulke/[slug]" options={{ title: '' }} />
            <Stack.Screen name="giris" options={{ title: t('baslik.girisYap'), presentation: 'modal' }} />
            <Stack.Screen name="kayit" options={{ title: t('baslik.uyeOl'), presentation: 'modal' }} />
            <Stack.Screen name="sifre-unuttum" options={{ title: t('baslik.sifreUnuttum'), presentation: 'modal' }} />
            <Stack.Screen name="hesap-sil" options={{ title: t('baslik.hesapSil'), presentation: 'modal' }} />
          </Stack>
        </RadarSaglayici>
      </OturumSaglayici>
    </ThemeProvider>
  );
}

/* Bildirime dokunulunca o ülkenin sayfasını açar. Ülke adını radar verisindeki kısa adla eşler. */
function BildirimYonlendir() {
  const { sonuc } = useRadar();
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  useEffect(() => bildirimDokunusunuDinle(setBekleyen), []);
  useEffect(() => {
    if (!bekleyen || !sonuc) return;
    const u = siraliUlkeler(sonuc.radar).find((x) => x.name.toLocaleLowerCase('tr') === bekleyen.toLocaleLowerCase('tr'));
    setBekleyen(null);
    if (u) router.push({ pathname: '/ulke/[slug]', params: { slug: u.slug } });
  }, [bekleyen, sonuc]);
  return null;
}
