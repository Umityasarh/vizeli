import Constants from 'expo-constants';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Bolum, Cipler, Dugme, Ekran, Girdi, Kart, Uyari, Yukleniyor } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HesapApi } from '@/lib/api';
import { GIZLILIK, SITE } from '@/lib/ayar';
import { useGorunum, type Gorunum } from '@/lib/gorunum';
import { useOturum } from '@/lib/oturum';
import { cihazDili, DILLER, t, useDil, type Dil } from '@/dil';
import { ulkeAdi } from '@/veri/ulkeler';

export default function HesapEkrani() {
  const tema = useTheme();
  const { uye, hazir, cevrimdisi, cikis, guncelle, yenile } = useOturum();
  const [ad, setAd] = useState('');
  const [mesaj, setMesaj] = useState<{ m: string; tur: 'tamam' | 'hata' } | null>(null);
  const [bekle, setBekle] = useState(false);
  const [eski, setEski] = useState('');
  const [yeni, setYeni] = useState('');
  const [sifreAcik, setSifreAcik] = useState(false);

  useEffect(() => setAd(uye?.ad ?? ''), [uye?.ad]);

  const { secim, dilSec } = useDil();
  const gorunum = useGorunum();
  const surum = t('hesap.surum', { surum: Constants.expoConfig?.version ?? '' });
  const cihazAd = DILLER.find((d) => d.kod === cihazDili())?.ad ?? '';
  const dilSecenek: [Dil | null, string][] = [[null, t('hesap.dilCihaz', { ad: cihazAd })], ...DILLER.map((d): [Dil, string] => [d.kod, d.ad])];
  const altBaglantilar = (
    <>
    <Bolum baslik={t('hesap.dil')}>
      <View style={styles.dil} accessibilityRole="radiogroup">
        {dilSecenek.map(([kod, ad]) => {
          const secili = secim === kod;
          return (
            <Pressable
              key={kod ?? 'cihaz'}
              accessibilityRole="radio"
              accessibilityState={{ checked: secili }}
              onPress={() => dilSec(kod)}
              style={[styles.cip, { backgroundColor: secili ? tema.brand : tema.backgroundElement, borderColor: secili ? tema.brand : tema.line }]}>
              <ThemedText type="small" style={{ color: secili ? tema.brandText : tema.text }}>
                {ad}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </Bolum>
    <Bolum baslik={t('hesap.gorunum')}>
      <Cipler<Gorunum>
        secenekler={[
          ['acik', t('hesap.gorunumAcik')],
          ['koyu', t('hesap.gorunumKoyu')],
          ['sistem', t('hesap.gorunumSistem')],
        ]}
        deger={gorunum.secim}
        onDegis={gorunum.degistir}
      />
    </Bolum>
    <Bolum baslik={t('hesap.hakkinda')}>
      <Dugme baslik={t('hesap.gizlilik')} tur="sade" onPress={() => openBrowserAsync(GIZLILIK)} />
      <Dugme baslik="vizeli.online" tur="sade" onPress={() => openBrowserAsync(`${SITE}/`)} />
      <ThemedText type="tiny" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.two }}>
        {surum}
      </ThemedText>
    </Bolum>
    </>
  );

  if (!hazir) return <Yukleniyor />;

  if (!uye)
    return (
      <Ekran ustBosluk={false} baslik={t('hesap.baslik')}>
        <Kart>
          <ThemedText type="heading">{t('hesap.hesabin')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginVertical: Spacing.two }}>
            {t('hesap.girisMetin')}
          </ThemedText>
          <View style={{ gap: Spacing.two }}>
            <Dugme baslik={t('genel.girisYap')} onPress={() => router.push('/giris')} />
            <Dugme baslik={t('genel.uyeOl')} tur="ikincil" onPress={() => router.push('/kayit')} />
          </View>
        </Kart>
        {altBaglantilar}
      </Ekran>
    );

  async function adKaydet() {
    setMesaj(null);
    setBekle(true);
    try {
      await guncelle({ ad: ad.trim() });
      setMesaj({ m: t('hesap.adKaydedildi'), tur: 'tamam' });
    } catch (e) {
      setMesaj({ m: (e as Error).message, tur: 'hata' });
    } finally {
      setBekle(false);
    }
  }

  async function bultenDegis(v: boolean) {
    try {
      await guncelle({ bulten: v });
    } catch (e) {
      Alert.alert(t('genel.kaydedilemedi'), (e as Error).message);
    }
  }

  async function sifreDegistir() {
    setMesaj(null);
    if (yeni.length < 8) return setMesaj({ m: t('hesap.sifreKisa'), tur: 'hata' });
    setBekle(true);
    try {
      await HesapApi.sifreDegistir(eski, yeni);
      setEski('');
      setYeni('');
      setSifreAcik(false);
      setMesaj({ m: t('hesap.sifreDegisti'), tur: 'tamam' });
    } catch (e) {
      setMesaj({ m: (e as Error).message, tur: 'hata' });
    } finally {
      setBekle(false);
    }
  }

  async function verileriIndir() {
    setMesaj(null);
    setBekle(true);
    try {
      const j = await HesapApi.verilerim();
      await Share.share({ title: t('hesap.verilerimBaslik'), message: JSON.stringify(j, null, 2) });
    } catch (e) {
      setMesaj({ m: (e as Error).message, tur: 'hata' });
    } finally {
      setBekle(false);
    }
  }

  function cikisYap() {
    Alert.alert(t('hesap.cikisSoru'), t('hesap.cikisMetin'), [
      { text: t('genel.vazgec'), style: 'cancel' },
      { text: t('hesap.cikisYap'), style: 'destructive', onPress: () => cikis() },
    ]);
  }

  return (
    <Ekran ustBosluk={false} baslik={t('hesap.baslik')} alt={uye.eposta} onYenile={yenile}>
      {cevrimdisi ? <Uyari metin={t('hesap.cevrimdisi')} /> : null}
      {mesaj ? <Uyari metin={mesaj.m} tur={mesaj.tur} /> : null}

      <Kart>
        <Girdi etiket={t('hesap.adin')} value={ad} onChangeText={setAd} maxLength={60} autoComplete="given-name" />
        <Dugme baslik={t('hesap.adiKaydet')} tur="ikincil" onPress={adKaydet} yukleniyor={bekle} devreDisi={ad.trim() === (uye.ad ?? '')} />
      </Kart>

      <Kart>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
          <View style={{ flex: 1 }}>
            <ThemedText type="smallBold">{t('hesap.bulten')}</ThemedText>
            <ThemedText type="tiny" themeColor="textSecondary">
              {t('hesap.bultenAlt')}
            </ThemedText>
          </View>
          <Switch value={uye.bulten} onValueChange={bultenDegis} trackColor={{ true: tema.brand }} accessibilityLabel={t('hesap.bulten')} />
        </View>
      </Kart>

      <Kart>
        <ThemedText type="smallBold">{t('hesap.takipUlkeler')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.two }}>
          {uye.ulkeler.length ? uye.ulkeler.map(ulkeAdi).join(', ') : t('hesap.henuzYok')}
        </ThemedText>
        <Dugme baslik={t('hesap.takibiDuzenle')} tur="sade" onPress={() => router.navigate('/takip')} />
      </Kart>

      {uye.planlar.length ? (
        <Kart>
          <ThemedText type="smallBold">{t('hesap.planlar')}</ThemedText>
          {uye.planlar.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={t('hesap.planAc', { ad: p.baslik })}
              onPress={() => router.push({ pathname: '/site/[bolum]', params: { bolum: p.tur === 'plan' ? 'kvp' : 'rota', plan: String(p.id) } })}
              style={({ pressed }) => [styles.plan, { borderColor: tema.line, opacity: pressed ? 0.6 : 1 }]}>
              <ThemedText type="small" style={{ flex: 1 }}>
                {p.tur === 'plan' ? '🗺️' : '🧭'} {p.baslik}
              </ThemedText>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {t('hesap.ac')}
              </ThemedText>
            </Pressable>
          ))}
          <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 6 }}>
            {t('hesap.planNotu')}
          </ThemedText>
        </Kart>
      ) : null}

      <Bolum baslik={t('hesap.guvenlik')}>
        {sifreAcik ? (
          <Kart>
            <Girdi etiket={t('hesap.mevcutSifre')} value={eski} onChangeText={setEski} secureTextEntry autoComplete="current-password" />
            <Girdi etiket={t('hesap.yeniSifre')} value={yeni} onChangeText={setYeni} secureTextEntry autoComplete="new-password" />
            <Dugme baslik={t('hesap.sifreyiDegistir')} onPress={sifreDegistir} yukleniyor={bekle} />
          </Kart>
        ) : (
          <Dugme baslik={t('hesap.sifremiDegistir')} tur="ikincil" onPress={() => setSifreAcik(true)} />
        )}
        <Dugme baslik={t('hesap.cikisYap')} tur="sade" onPress={cikisYap} style={{ marginTop: Spacing.two }} />
      </Bolum>

      <Bolum baslik={t('hesap.verilerBolum')}>
        <ThemedText type="tiny" themeColor="textSecondary" style={{ marginBottom: Spacing.two }}>
          {t('hesap.verilerimNot')}
        </ThemedText>
        <Dugme baslik={t('hesap.verilerim')} tur="ikincil" onPress={verileriIndir} yukleniyor={bekle} />
        <Dugme baslik={t('hesap.hesabimiSil')} tur="sade" onPress={() => router.push('/hesap-sil')} style={{ marginTop: Spacing.two }} />
      </Bolum>

      {altBaglantilar}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  plan: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderRadius: 12, marginTop: 6 },
  dil: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  cip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
});
