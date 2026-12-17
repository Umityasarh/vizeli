import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { UstHap } from '@/components/logo';
import { TurRozeti } from '@/components/radar-parca';
import { ThemedText } from '@/components/themed-text';
import { Bolum, Dugme, Ekran, Kart, Uyari } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ULKE_SINIR } from '@/lib/ayar';
import { pushDurumu, pushKaydet, pushKayitliMi, type KayitSonucu } from '@/lib/bildirim';
import { useOturum } from '@/lib/oturum';
import { siraliUlkeler } from '@/lib/radar';
import { useRadar } from '@/lib/radar-baglam';
import { ne_zaman } from '@/lib/tarih';
import { useTakip } from '@/lib/takip';
import { t, yerel } from '@/dil';
import { ulkeAdi } from '@/veri/ulkeler';

const PUSH_MESAJ = {
  tamam: 'push.tamam',
  izin_yok: 'push.izinYok',
  desteklenmiyor: 'push.desteklenmiyor',
  sunucu_hazir_degil: 'push.sunucuHazirDegil',
} as const satisfies Record<KayitSonucu, string>;

export default function TakipEkrani() {
  const tema = useTheme();
  const { uye, hazir, yenile } = useOturum();
  const { sonuc } = useRadar();
  const takip = useTakip();
  const [ekle, setEkle] = useState(false);
  const [push, setPush] = useState<{ yukleniyor: boolean; mesaj?: string; tur?: 'tamam' | 'hata' | 'bilgi' }>({ yukleniyor: false });
  const [kayitli, setKayitli] = useState(false);
  const durum = pushDurumu();

  useEffect(() => {
    pushKayitliMi().then(setKayitli);
  }, []);

  const ulkeler = useMemo(() => (sonuc ? siraliUlkeler(sonuc.radar) : []), [sonuc]);
  const takiptekiler = ulkeler.filter((u) => takip.takipte(u.name));
  /* Radarda olmayan ama hesapta kayıtlı ülkeler de görünsün (sitede seçilmiş olabilir) */
  const disarida = takip.liste.filter((a) => !ulkeler.some((u) => u.name === a));

  async function pushAc() {
    setPush({ yukleniyor: true });
    try {
      const s = await pushKaydet();
      setKayitli(s === 'tamam');
      setPush({ yukleniyor: false, mesaj: t(PUSH_MESAJ[s]), tur: s === 'tamam' ? 'tamam' : 'bilgi' });
    } catch (e) {
      setPush({ yukleniyor: false, mesaj: (e as Error).message, tur: 'hata' });
    }
  }

  if (hazir && !uye) {
    return (
      <Ekran ustParca={<UstHap />} ust={t('radarOzet.ust')} baslik={t('takip.baslik')} alt={t('takip.alt')}>
        <Kart>
          <ThemedText type="heading">{t('takip.girisBaslik')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginVertical: Spacing.two }}>
            {t('takip.girisMetin', { sinir: ULKE_SINIR })}
          </ThemedText>
          <View style={{ gap: Spacing.two }}>
            <Dugme baslik={t('genel.girisYap')} onPress={() => router.push('/giris')} />
            <Dugme baslik={t('genel.uyeOl')} tur="ikincil" onPress={() => router.push('/kayit')} />
          </View>
        </Kart>
      </Ekran>
    );
  }

  return (
    <Ekran ustParca={<UstHap />} ust={t('radarOzet.ust')} baslik={t('takip.baslik')} alt={t('takip.altSayi', { n: takip.liste.length, sinir: ULKE_SINIR })} onYenile={yenile}>
      {takiptekiler.map((u) => (
        <Kart key={u.slug} onPress={() => router.push({ pathname: '/ulke/[slug]', params: { slug: u.slug } })} erisimEtiketi={t('genel.ayrintilar', { ad: ulkeAdi(u.name) })}>
          <View style={styles.satir}>
            <View style={{ flex: 1, gap: 4 }}>
              <ThemedText type="heading">{ulkeAdi(u.name)}</ThemedText>
              <TurRozeti tur={u.last_kind} />
              {u.last_posted_at ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('takip.sonDuyuru', { zaman: ne_zaman(u.last_posted_at) })}
                </ThemedText>
              ) : null}
            </View>
            <Dugme baslik={t('takip.cikar')} tur="sade" yukleniyor={takip.bekleyen === u.name} onPress={() => takip.degistir(u.name)} style={{ minHeight: 40 }} />
          </View>
        </Kart>
      ))}
      {disarida.map((a) => (
        <Kart key={a}>
          <View style={styles.satir}>
            <ThemedText type="heading" style={{ flex: 1 }}>
              {ulkeAdi(a)}
            </ThemedText>
            <Dugme baslik={t('takip.cikar')} tur="sade" yukleniyor={takip.bekleyen === a} onPress={() => takip.degistir(a)} style={{ minHeight: 40 }} />
          </View>
        </Kart>
      ))}
      {!takip.liste.length ? <Uyari metin={t('takip.bos')} /> : null}

      <Dugme
        baslik={t(ekle ? 'takip.listeyiKapat' : 'takip.ulkeEkle')}
        tur={ekle ? 'sade' : 'ikincil'}
        onPress={() => setEkle(!ekle)}
        devreDisi={!ekle && takip.liste.length >= ULKE_SINIR}
        style={{ marginTop: Spacing.two }}
      />
      {!ekle && takip.liste.length >= ULKE_SINIR ? (
        <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 6 }}>
          {t('takip.sinirDoldu', { sinir: ULKE_SINIR })}
        </ThemedText>
      ) : null}
      {ekle ? (
        <View style={styles.izgara}>
          {ulkeler
            .filter((u) => !takip.takipte(u.name))
            .sort((x, y) => ulkeAdi(x.name).localeCompare(ulkeAdi(y.name), yerel()))
            .map((u) => (
              <Pressable
                key={u.slug}
                accessibilityRole="button"
                accessibilityLabel={t('takip.ekle', { ad: ulkeAdi(u.name) })}
                disabled={takip.liste.length >= ULKE_SINIR || !!takip.bekleyen}
                onPress={() => takip.degistir(u.name)}
                style={({ pressed }) => [styles.cip, { borderColor: tema.line, backgroundColor: tema.backgroundElement, opacity: pressed || takip.liste.length >= ULKE_SINIR ? 0.5 : 1 }]}>
                <ThemedText type="small">+ {ulkeAdi(u.name)}</ThemedText>
              </Pressable>
            ))}
        </View>
      ) : null}

      <Bolum baslik={t('takip.nasil')}>
        <Kart>
          <ThemedText type="smallBold">{t('genel.eposta')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('takip.epostaAcik', { eposta: uye?.eposta ?? '' })}
          </ThemedText>
        </Kart>
        <Kart>
          <ThemedText type="smallBold">{t('takip.telefon')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: durum.destek ? Spacing.two : 0 }}>
            {durum.destek ? t(kayitli ? 'takip.telefonKayitli' : 'takip.telefonSor') : durum.neden}
          </ThemedText>
          {durum.destek ? <Dugme baslik={t(kayitli ? 'takip.kaydiYenile' : 'takip.bildirimAc')} tur={kayitli ? 'sade' : 'ana'} yukleniyor={push.yukleniyor} onPress={pushAc} /> : null}
        </Kart>
        {push.mesaj ? <Uyari metin={push.mesaj} tur={push.tur} /> : null}
      </Bolum>
    </Ekran>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.three },
  cip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
});
