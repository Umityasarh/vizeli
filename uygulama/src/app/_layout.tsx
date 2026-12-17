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

SplashScreen.preventAutoHideAsync();
bildirimGosterimiAyarla();

export default function KokDuzen() {
  const sema = useColorScheme() === 'dark' ? 'dark' : 'light';
  const t = Colors[sema];
  const tema = sema === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider value={{ ...tema, colors: { ...tema.colors, primary: t.brand, background: t.background, card: t.background, text: t.text, border: t.line } }}>
        <OturumSaglayici>
          <RadarSaglayici>
            <BildirimYonlendir />
            <Stack screenOptions={{ headerTintColor: t.brand, headerTitleStyle: { color: t.text }, headerStyle: { backgroundColor: t.background }, headerBackTitle: 'Geri' }}>
              <Stack.Screen name="(sekmeler)" options={{ headerShown: false, title: 'Vizeli' }} />
              <Stack.Screen name="ulke/[slug]" options={{ title: '' }} />
              <Stack.Screen name="giris" options={{ title: 'Giriş yap', presentation: 'modal' }} />
              <Stack.Screen name="kayit" options={{ title: 'Üye ol', presentation: 'modal' }} />
              <Stack.Screen name="sifre-unuttum" options={{ title: 'Şifremi unuttum', presentation: 'modal' }} />
              <Stack.Screen name="hesap-sil" options={{ title: 'Hesabımı sil', presentation: 'modal' }} />
            </Stack>
          </RadarSaglayici>
        </OturumSaglayici>
      </ThemeProvider>
    </SafeAreaProvider>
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
