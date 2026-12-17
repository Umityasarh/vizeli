/* "Açılınca haber ver": ülke takibi. Site ile aynı hesap ayarı (tercih → ulkeler); e-posta bildirimi sunucudan gider. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ULKE_SINIR } from '@/lib/ayar';
import { useOturum } from '@/lib/oturum';
import { t } from '@/dil';
import { ulkeAdi } from '@/veri/ulkeler';

export function useTakip() {
  const { uye, takipKaydet } = useOturum();
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const liste = uye?.ulkeler ?? [];

  async function degistir(ulke: string) {
    if (!uye) {
      Alert.alert(t('takip.girisGerekli'), t('takip.girisGerekliMetin', { ad: ulkeAdi(ulke) }), [
        { text: t('genel.vazgec'), style: 'cancel' },
        { text: t('genel.girisYap'), onPress: () => router.push('/giris') },
      ]);
      return;
    }
    const var_ = liste.includes(ulke);
    if (!var_ && liste.length >= ULKE_SINIR) {
      Alert.alert(t('takip.sinirBaslik'), t('takip.sinirMetin', { sinir: ULKE_SINIR }));
      return;
    }
    setBekleyen(ulke);
    try {
      await takipKaydet(var_ ? liste.filter((x) => x !== ulke) : [...liste, ulke]);
    } catch (e) {
      Alert.alert(t('genel.kaydedilemedi'), (e as Error).message);
    } finally {
      setBekleyen(null);
    }
  }

  return { liste, takipte: (u: string) => liste.includes(u), degistir, bekleyen };
}
