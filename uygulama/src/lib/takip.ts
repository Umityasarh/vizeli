/* "Açılınca haber ver": ülke takibi. Site ile aynı hesap ayarı (tercih → ulkeler); e-posta bildirimi sunucudan gider. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ULKE_SINIR } from '@/lib/ayar';
import { useOturum } from '@/lib/oturum';

export function useTakip() {
  const { uye, takipKaydet } = useOturum();
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const liste = uye?.ulkeler ?? [];

  async function degistir(ulke: string) {
    if (!uye) {
      Alert.alert('Giriş yapman gerekiyor', `${ulke} için randevu açılınca haber almak üzere önce giriş yap ya da üye ol.`, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Giriş yap', onPress: () => router.push('/giris') },
      ]);
      return;
    }
    const var_ = liste.includes(ulke);
    if (!var_ && liste.length >= ULKE_SINIR) {
      Alert.alert('Ülke sınırı', `En fazla ${ULKE_SINIR} ülke takip edebilirsin. Yeni bir ülke eklemek için önce birini çıkar.`);
      return;
    }
    setBekleyen(ulke);
    try {
      await takipKaydet(var_ ? liste.filter((x) => x !== ulke) : [...liste, ulke]);
    } catch (e) {
      Alert.alert('Kaydedilemedi', (e as Error).message);
    } finally {
      setBekleyen(null);
    }
  }

  return { liste, takipte: (u: string) => liste.includes(u), degistir, bekleyen };
}
