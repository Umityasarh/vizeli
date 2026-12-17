import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Girdi, Uyari } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useOturum } from '@/lib/oturum';

/* Mağaza kuralı: hesap açılabilen uygulamada hesap silme uygulamanın içinden yapılabilmeli. Sunucudaki "sil" işlemini kullanır (site ile aynı). */
export default function HesapSilEkrani() {
  const { uye, hesabiSil } = useOturum();
  const [onay, setOnay] = useState('');
  const [hata, setHata] = useState('');
  const [bekle, setBekle] = useState(false);
  const [bitti, setBitti] = useState(false);

  async function sil() {
    setHata('');
    setBekle(true);
    try {
      await hesabiSil(onay.trim());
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
        <Uyari tur="tamam" metin="Hesabın ve kayıtlı bilgilerin silindi." />
        <Dugme baslik="Tamam" onPress={() => router.back()} />
      </Ekran>
    );

  if (!uye)
    return (
      <Ekran ustBosluk={false}>
        <Uyari metin="Hesabını silmek için önce giriş yap." />
        <Dugme baslik="Giriş yap" onPress={() => router.replace('/giris')} />
      </Ekran>
    );

  return (
    <Ekran ustBosluk={false}>
      <ThemedText type="small" style={{ marginBottom: Spacing.two }}>
        Hesabını silersen üyelik bilgilerin, takip ettiğin ülkeler, kayıtlı planların ve bu telefonun bildirim kaydı kalıcı olarak silinir. Bu işlem geri alınamaz.
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
        Onaylanmış randevu bildirimlerin radarda kimliğin olmadan kalır.
      </ThemedText>
      {hata ? <Uyari metin={hata} tur="hata" /> : null}
      <Girdi
        etiket={`Onaylamak için e-posta adresini yaz (${uye.eposta})`}
        value={onay}
        onChangeText={setOnay}
        autoCapitalize="none"
        keyboardType="email-address"
        autoCorrect={false}
      />
      <Dugme baslik="Hesabımı kalıcı olarak sil" tur="tehlike" onPress={sil} yukleniyor={bekle} devreDisi={onay.trim().toLowerCase() !== uye.eposta.toLowerCase()} />
    </Ekran>
  );
}
