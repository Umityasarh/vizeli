import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Girdi, Onay, Uyari } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { HesapApi } from '@/lib/api';
import { GIZLILIK } from '@/lib/ayar';
import { t } from '@/dil';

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
    if (!eposta.trim()) return setHata(t('kayit.epostaYaz'));
    if (sifre.length < 8) return setHata(t('kayit.sifreKisa'));
    if (!aydinlatma) return setHata(t('kayit.aydinlatmaGerekli'));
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
        <Uyari tur="tamam" metin={t('kayit.gonderildi', { eposta: eposta.trim() })} />
        <ThemedText type="small" style={{ marginBottom: Spacing.three }}>
          {t('kayit.sonraki')}
        </ThemedText>
        <Dugme baslik={t('kayit.giriseGit')} onPress={() => router.replace('/giris')} />
      </Ekran>
    );

  return (
    <Ekran ustBosluk={false}>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
        {t('kayit.metin')}
      </ThemedText>
      {hata ? <Uyari metin={hata} tur="hata" /> : null}
      <Girdi etiket={t('kayit.adIstege')} value={ad} onChangeText={setAd} autoComplete="given-name" maxLength={60} />
      <Girdi etiket={t('genel.eposta')} value={eposta} onChangeText={setEposta} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <Girdi etiket={t('kayit.sifreEn8')} value={sifre} onChangeText={setSifre} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <Onay secili={aydinlatma} onDegis={setAydinlatma}>
        <ThemedText type="small">
          {t('kayit.onayOnce')}
          <ThemedText type="link" onPress={() => openBrowserAsync(GIZLILIK)}>
            {t('kayit.onayBag')}
          </ThemedText>
          {t('kayit.onaySonra')}
        </ThemedText>
      </Onay>
      <Onay secili={bulten} onDegis={setBulten}>
        <ThemedText type="small">{t('kayit.bulten')}</ThemedText>
      </Onay>
      <Dugme baslik={t('genel.uyeOl')} onPress={gonder} yukleniyor={bekle} />
      <Dugme baslik={t('kayit.zatenUye')} tur="sade" onPress={() => router.replace('/giris')} style={{ marginTop: Spacing.two }} />
    </Ekran>
  );
}
