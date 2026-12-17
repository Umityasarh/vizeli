import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Girdi, Uyari } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { HesapApi } from '@/lib/api';

export default function SifreUnuttumEkrani() {
  const [eposta, setEposta] = useState('');
  const [hata, setHata] = useState('');
  const [bitti, setBitti] = useState(false);
  const [bekle, setBekle] = useState(false);

  async function gonder() {
    setHata('');
    if (!eposta.trim()) return setHata('E-posta adresini yaz.');
    setBekle(true);
    try {
      await HesapApi.sifreUnuttum(eposta.trim());
      setBitti(true);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setBekle(false);
    }
  }

  return (
    <Ekran ustBosluk={false}>
      {bitti ? (
        <>
          <Uyari tur="tamam" metin="Bu adresle bir hesap varsa şifre yenileme bağlantısı gönderdik (1 saat geçerli)." />
          <ThemedText type="small" style={{ marginBottom: Spacing.three }}>
            Bağlantı sitede açılır. Yeni şifreni orada belirleyip buradan giriş yapabilirsin.
          </ThemedText>
          <Dugme baslik="Giriş ekranına dön" onPress={() => router.replace('/giris')} />
        </>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
            Hesabının e-posta adresini yaz, şifre yenileme bağlantısı gönderelim.
          </ThemedText>
          {hata ? <Uyari metin={hata} tur="hata" /> : null}
          <Girdi etiket="E-posta" value={eposta} onChangeText={setEposta} autoCapitalize="none" autoComplete="email" keyboardType="email-address" onSubmitEditing={gonder} />
          <Dugme baslik="Bağlantı gönder" onPress={gonder} yukleniyor={bekle} />
        </>
      )}
    </Ekran>
  );
}
