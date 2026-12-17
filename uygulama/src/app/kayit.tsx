import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Girdi, Onay, Uyari } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { HesapApi } from '@/lib/api';
import { GIZLILIK } from '@/lib/ayar';

export default function KayitEkrani() {
  const [ad, setAd] = useState('');
  const [eposta, setEposta] = useState('');
  const [sifre, setSifre] = useState('');
  const [aydinlatma, setAydinlatma] = useState(false);
  const [bulten, setBulten] = useState(false);
  const [hata, setHata] = useState('');
  const [bitti, setBitti] = useState(false);
  const [bekle, setBekle] = useState(false);

  async function gonder() {
    setHata('');
    if (!eposta.trim()) return setHata('E-posta adresini yaz.');
    if (sifre.length < 8) return setHata('Şifre en az 8 karakter olmalı.');
    if (!aydinlatma) return setHata('Devam etmek için aydınlatma metnini okuduğunu işaretle.');
    setBekle(true);
    try {
      await HesapApi.kayit({ eposta: eposta.trim(), sifre, ad: ad.trim(), bulten });
      setBitti(true);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setBekle(false);
    }
  }

  if (bitti)
    return (
      <Ekran ustBosluk={false}>
        <Uyari tur="tamam" metin={`${eposta.trim()} adresine bir onay e-postası gönderdik. Bağlantı 48 saat geçerli.`} />
        <ThemedText type="small" style={{ marginBottom: Spacing.three }}>
          Bağlantıyı açınca site, güvenlik için şifreni bir kez daha belirlemeni isteyebilir. Sonra buraya dönüp giriş yap.
        </ThemedText>
        <Dugme baslik="Giriş ekranına git" onPress={() => router.replace('/giris')} />
      </Ekran>
    );

  return (
    <Ekran ustBosluk={false}>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
        Üyelik ücretsiz. Takip ettiğin ülkede randevu açılınca haber verelim.
      </ThemedText>
      {hata ? <Uyari metin={hata} tur="hata" /> : null}
      <Girdi etiket="Adın (isteğe bağlı)" value={ad} onChangeText={setAd} autoComplete="given-name" maxLength={60} />
      <Girdi etiket="E-posta" value={eposta} onChangeText={setEposta} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <Girdi etiket="Şifre (en az 8 karakter)" value={sifre} onChangeText={setSifre} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <Onay secili={aydinlatma} onDegis={setAydinlatma}>
        <ThemedText type="small">
          <ThemedText type="link" onPress={() => openBrowserAsync(GIZLILIK)}>
            Aydınlatma metnini
          </ThemedText>{' '}
          okudum.
        </ThemedText>
      </Onay>
      <Onay secili={bulten} onDegis={setBulten}>
        <ThemedText type="small">Vizeli bülteni de gelsin (ayda bir ipuçları ve fırsatlar; istediğin an kapatırsın).</ThemedText>
      </Onay>
      <Dugme baslik="Üye ol" onPress={gonder} yukleniyor={bekle} />
      <Dugme baslik="Zaten üyeyim, giriş yap" tur="sade" onPress={() => router.replace('/giris')} style={{ marginTop: Spacing.two }} />
    </Ekran>
  );
}
