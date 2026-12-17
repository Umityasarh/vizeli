import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Girdi, Uyari } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { HesapApi } from '@/lib/api';
import { t } from '@/dil';

export default function SifreUnuttumEkrani() {
  const [eposta, setEposta] = useState('');
  const [hata, setHata] = useState('');
  const [bitti, setBitti] = useState(false);
  const [bekle, setBekle] = useState(false);

  async function gonder() {
    setHata('');
    if (!eposta.trim()) return setHata(t('kayit.epostaYaz'));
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
          <Uyari tur="tamam" metin={t('sifreUnuttum.gonderildi')} />
          <ThemedText type="small" style={{ marginBottom: Spacing.three }}>
            {t('sifreUnuttum.sonraki')}
          </ThemedText>
          <Dugme baslik={t('sifreUnuttum.giriseDon')} onPress={() => router.replace('/giris')} />
        </>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
            {t('sifreUnuttum.metin')}
          </ThemedText>
          {hata ? <Uyari metin={hata} tur="hata" /> : null}
          <Girdi etiket={t('genel.eposta')} value={eposta} onChangeText={setEposta} autoCapitalize="none" autoComplete="email" keyboardType="email-address" onSubmitEditing={gonder} />
          <Dugme baslik={t('sifreUnuttum.gonder')} onPress={gonder} yukleniyor={bekle} />
        </>
      )}
    </Ekran>
  );
}
