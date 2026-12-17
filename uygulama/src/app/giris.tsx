import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Girdi, Uyari } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useOturum } from '@/lib/oturum';

export default function GirisEkrani() {
  const { giris } = useOturum();
  const [eposta, setEposta] = useState('');
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState('');
  const [bekle, setBekle] = useState(false);

  async function gonder() {
    setHata('');
    if (!eposta.trim() || !sifre) return setHata('E-posta ve şifreni yaz.');
    setBekle(true);
    try {
      await giris(eposta, sifre);
      router.back();
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setBekle(false);
    }
  }

  return (
    <Ekran ustBosluk={false}>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
        Sitedeki Vizeli hesabınla giriş yap. Takip ettiğin ülkeler ve planların burada da görünür.
      </ThemedText>
      {hata ? <Uyari metin={hata} tur="hata" /> : null}
      <Girdi etiket="E-posta" value={eposta} onChangeText={setEposta} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <Girdi etiket="Şifre" value={sifre} onChangeText={setSifre} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={gonder} />
      <Dugme baslik="Giriş yap" onPress={gonder} yukleniyor={bekle} />
      <View style={{ gap: Spacing.two, marginTop: Spacing.three }}>
        <Dugme baslik="Şifremi unuttum" tur="sade" onPress={() => router.replace('/sifre-unuttum')} />
        <Dugme baslik="Hesabın yok mu? Üye ol" tur="ikincil" onPress={() => router.replace('/kayit')} />
      </View>
    </Ekran>
  );
}
