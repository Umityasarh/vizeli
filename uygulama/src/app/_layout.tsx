import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { NunitoSans_400Regular, NunitoSans_500Medium, NunitoSans_600SemiBold, NunitoSans_700Bold, NunitoSans_800ExtraBold } from '@expo-google-fonts/nunito-sans';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors, Yazi } from '@/constants/theme';
import { bildirimDokunusunuDinle, bildirimGosterimiAyarla } from '@/lib/bildirim';
import { GorunumSaglayici, useGorunum } from '@/lib/gorunum';
import { OturumSaglayici } from '@/lib/oturum';
import { siraliUlkeler } from '@/lib/radar';
import { RadarSaglayici, useRadar } from '@/lib/radar-baglam';
import { DilSaglayici, t } from '@/dil';

SplashScreen.preventAutoHideAsync();
bildirimGosterimiAyarla();

export default function KokDuzen() {
  /* Sitedeki yazı tipleri; yüklenene kadar açılış ekranı kalır (yüklenemezse telefonun yazı tipiyle açılır) */
  const [yuklendi, yaziHatasi] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    NunitoSans_400Regular,
    NunitoSans_500Medium,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
    NunitoSans_800ExtraBold,
  });
  const hazir = yuklendi || !!yaziHatasi;
  useEffect(() => {
    if (hazir) SplashScreen.hideAsync().catch(() => {});
  }, [hazir]);
  if (!hazir) return null;

  return (
    <SafeAreaProvider>
      <GorunumSaglayici>
        <DilSaglayici>
          <Gezinme />
        </DilSaglayici>
      </GorunumSaglayici>
    </SafeAreaProvider>
  );
}

/* Dil sağlayıcısının içinde çizilir; dil değişince başlıklar da yeni dille kurulur. */
function Gezinme() {
  const { sema } = useGorunum();
  const renk = Colors[sema];
  const tema = sema === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...tema, colors: { ...tema.colors, primary: renk.brand, background: renk.background, card: renk.background, text: renk.text, border: renk.line } }}>
      <OturumSaglayici>
        <RadarSaglayici>
          <BildirimYonlendir />
          <StatusBar style={sema === 'dark' ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerTintColor: renk.brand,
              headerTitleStyle: { color: renk.text, fontFamily: Yazi.baslik[700] },
              headerStyle: { backgroundColor: renk.background },
              headerShadowVisible: false,
              headerBackTitle: t('baslik.geri'),
            }}>
            <Stack.Screen name="index" options={{ headerShown: false, title: 'Vizeli' }} />
            <Stack.Screen name="ulke/[slug]" options={{ title: '' }} />
            <Stack.Screen name="vizeli-oldum" options={{ title: t('sekme.vizeliOldum') }} />
            <Stack.Screen name="takip" options={{ title: '' }} />
            <Stack.Screen name="vizelerim" options={{ title: '' }} />
            <Stack.Screen name="hesap" options={{ title: '' }} />
            <Stack.Screen name="site/[bolum]" options={{ title: '' }} />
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
  useEffect(
    () =>
      bildirimDokunusunuDinle((d) => {
        /* Hava uyarısı: kayıtlı rotayı sitenin Rotamı Çıkar bölümünde aç */
        if ('plan' in d) router.push({ pathname: '/site/[bolum]', params: { bolum: 'rota', plan: String(d.plan) } });
        else setBekleyen(d.ulke);
      }),
    []
  );
  useEffect(() => {
    if (!bekleyen || !sonuc) return;
    const u = siraliUlkeler(sonuc.radar).find((x) => x.name.toLocaleLowerCase('tr') === bekleyen.toLocaleLowerCase('tr'));
    setBekleyen(null);
    if (u) router.push({ pathname: '/ulke/[slug]', params: { slug: u.slug } });
  }, [bekleyen, sonuc]);
  return null;
}
