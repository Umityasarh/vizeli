import Constants from 'expo-constants';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Bolum, Dugme, Ekran, Girdi, Kart, Uyari, Yukleniyor } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HesapApi } from '@/lib/api';
import { GIZLILIK, SITE } from '@/lib/ayar';
import { useOturum } from '@/lib/oturum';

export default function HesapEkrani() {
  const t = useTheme();
  const { uye, hazir, cevrimdisi, cikis, guncelle, yenile } = useOturum();
  const [ad, setAd] = useState('');
  const [mesaj, setMesaj] = useState<{ m: string; tur: 'tamam' | 'hata' } | null>(null);
  const [bekle, setBekle] = useState(false);
  const [eski, setEski] = useState('');
  const [yeni, setYeni] = useState('');
  const [sifreAcik, setSifreAcik] = useState(false);

  useEffect(() => setAd(uye?.ad ?? ''), [uye?.ad]);

  const surum = `Sürüm ${Constants.expoConfig?.version ?? ''}`;
  const altBaglantilar = (
    <Bolum baslik="Hakkında">
      <Dugme baslik="Aydınlatma metni ve gizlilik" tur="sade" onPress={() => openBrowserAsync(GIZLILIK)} />
      <Dugme baslik="vizeli.online" tur="sade" onPress={() => openBrowserAsync(`${SITE}/`)} />
      <ThemedText type="tiny" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.two }}>
        {surum}
      </ThemedText>
    </Bolum>
  );

  if (!hazir) return <Yukleniyor />;

  if (!uye)
    return (
      <Ekran baslik="Hesabım">
        <Kart>
          <ThemedText type="heading">Vizeli hesabın</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginVertical: Spacing.two }}>
            Sitedeki hesabınla giriş yap; takip ettiğin ülkeler ve planların burada da görünsün. Hesabın yoksa ücretsiz üye olabilirsin.
          </ThemedText>
          <View style={{ gap: Spacing.two }}>
            <Dugme baslik="Giriş yap" onPress={() => router.push('/giris')} />
            <Dugme baslik="Üye ol" tur="ikincil" onPress={() => router.push('/kayit')} />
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
      setMesaj({ m: 'Adın kaydedildi.', tur: 'tamam' });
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
      Alert.alert('Kaydedilemedi', (e as Error).message);
    }
  }

  async function sifreDegistir() {
    setMesaj(null);
    if (yeni.length < 8) return setMesaj({ m: 'Yeni şifre en az 8 karakter olmalı.', tur: 'hata' });
    setBekle(true);
    try {
      await HesapApi.sifreDegistir(eski, yeni);
      setEski('');
      setYeni('');
      setSifreAcik(false);
      setMesaj({ m: 'Şifren değişti. Diğer cihazlardaki oturumların kapatıldı.', tur: 'tamam' });
    } catch (e) {
      setMesaj({ m: (e as Error).message, tur: 'hata' });
    } finally {
      setBekle(false);
    }
  }

  function cikisYap() {
    Alert.alert('Çıkış yapılsın mı?', 'Bu telefona randevu bildirimi gelmez; e-posta bildirimlerin devam eder.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış yap', style: 'destructive', onPress: () => cikis() },
    ]);
  }

  return (
    <Ekran baslik="Hesabım" alt={uye.eposta} onYenile={yenile}>
      {cevrimdisi ? <Uyari metin="İnternete bağlanılamadı; hesap bilgilerin en son hâliyle gösteriliyor." /> : null}
      {mesaj ? <Uyari metin={mesaj.m} tur={mesaj.tur} /> : null}

      <Kart>
        <Girdi etiket="Adın" value={ad} onChangeText={setAd} maxLength={60} autoComplete="given-name" />
        <Dugme baslik="Adı kaydet" tur="ikincil" onPress={adKaydet} yukleniyor={bekle} devreDisi={ad.trim() === (uye.ad ?? '')} />
      </Kart>

      <Kart>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
          <View style={{ flex: 1 }}>
            <ThemedText type="smallBold">Vizeli bülteni</ThemedText>
            <ThemedText type="tiny" themeColor="textSecondary">
              Ayda bir ipuçları ve fırsatlar
            </ThemedText>
          </View>
          <Switch value={uye.bulten} onValueChange={bultenDegis} trackColor={{ true: t.brand }} accessibilityLabel="Vizeli bülteni" />
        </View>
      </Kart>

      <Kart>
        <ThemedText type="smallBold">Takip ettiğin ülkeler</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.two }}>
          {uye.ulkeler.length ? uye.ulkeler.join(', ') : 'Henüz yok'}
        </ThemedText>
        <Dugme baslik="Takibimi düzenle" tur="sade" onPress={() => router.navigate('/takip')} />
      </Kart>

      {uye.planlar.length ? (
        <Kart>
          <ThemedText type="smallBold">Kayıtlı planların</ThemedText>
          {uye.planlar.map((p) => (
            <ThemedText key={p.id} type="small" themeColor="textSecondary">
              • {p.baslik}
            </ThemedText>
          ))}
          <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 6 }}>
            Planlar şimdilik sitede açılıyor.
          </ThemedText>
        </Kart>
      ) : null}

      <Bolum baslik="Güvenlik">
        {sifreAcik ? (
          <Kart>
            <Girdi etiket="Mevcut şifre" value={eski} onChangeText={setEski} secureTextEntry autoComplete="current-password" />
            <Girdi etiket="Yeni şifre (en az 8 karakter)" value={yeni} onChangeText={setYeni} secureTextEntry autoComplete="new-password" />
            <Dugme baslik="Şifreyi değiştir" onPress={sifreDegistir} yukleniyor={bekle} />
          </Kart>
        ) : (
          <Dugme baslik="Şifremi değiştir" tur="ikincil" onPress={() => setSifreAcik(true)} />
        )}
        <Dugme baslik="Çıkış yap" tur="sade" onPress={cikisYap} style={{ marginTop: Spacing.two }} />
        <Dugme baslik="Hesabımı sil" tur="sade" onPress={() => router.push('/hesap-sil')} />
      </Bolum>

      {altBaglantilar}
    </Ekran>
  );
}
