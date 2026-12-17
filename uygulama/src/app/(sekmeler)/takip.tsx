import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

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

const PUSH_MESAJ: Record<KayitSonucu, string> = {
  tamam: 'Bu telefon kaydedildi. Takip ettiğin ülkede randevu açılınca bildirim gelecek.',
  izin_yok: 'Bildirim izni verilmedi. Telefonun Ayarlar > Uygulamalar > Vizeli > Bildirimler bölümünden açabilirsin.',
  desteklenmiyor: 'Bu sürümde telefon bildirimi henüz yok; bildirimler e-postayla gelir.',
  sunucu_hazir_degil: 'Telefon bildirimi sunucuda henüz açılmadı; şimdilik bildirimler e-postayla gelir.',
};

export default function TakipEkrani() {
  const t = useTheme();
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
      setPush({ yukleniyor: false, mesaj: PUSH_MESAJ[s], tur: s === 'tamam' ? 'tamam' : 'bilgi' });
    } catch (e) {
      setPush({ yukleniyor: false, mesaj: (e as Error).message, tur: 'hata' });
    }
  }

  if (hazir && !uye) {
    return (
      <Ekran baslik="Takibim" alt="Randevu açılınca haber al">
        <Kart>
          <ThemedText type="heading">Randevu açılınca haber verelim</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginVertical: Spacing.two }}>
            En fazla {ULKE_SINIR} ülke seç. Seçtiğin ülkede randevu ya da bekleme listesi açılınca sana e-posta gönderiyoruz. Sitedeki seçimlerin burada da geçerli.
          </ThemedText>
          <View style={{ gap: Spacing.two }}>
            <Dugme baslik="Giriş yap" onPress={() => router.push('/giris')} />
            <Dugme baslik="Üye ol" tur="ikincil" onPress={() => router.push('/kayit')} />
          </View>
        </Kart>
      </Ekran>
    );
  }

  return (
    <Ekran baslik="Takibim" alt={`${takip.liste.length} / ${ULKE_SINIR} ülke takipte`} onYenile={yenile}>
      {takiptekiler.map((u) => (
        <Kart key={u.slug} onPress={() => router.push({ pathname: '/ulke/[slug]', params: { slug: u.slug } })} erisimEtiketi={`${u.name}, ayrıntılar`}>
          <View style={styles.satir}>
            <View style={{ flex: 1, gap: 4 }}>
              <ThemedText type="heading">{u.name}</ThemedText>
              <TurRozeti tur={u.last_kind} />
              {u.last_posted_at ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Son duyuru {ne_zaman(u.last_posted_at)}
                </ThemedText>
              ) : null}
            </View>
            <Dugme baslik="Çıkar" tur="sade" yukleniyor={takip.bekleyen === u.name} onPress={() => takip.degistir(u.name)} style={{ minHeight: 40 }} />
          </View>
        </Kart>
      ))}
      {disarida.map((a) => (
        <Kart key={a}>
          <View style={styles.satir}>
            <ThemedText type="heading" style={{ flex: 1 }}>
              {a}
            </ThemedText>
            <Dugme baslik="Çıkar" tur="sade" yukleniyor={takip.bekleyen === a} onPress={() => takip.degistir(a)} style={{ minHeight: 40 }} />
          </View>
        </Kart>
      ))}
      {!takip.liste.length ? <Uyari metin="Henüz takip ettiğin ülke yok. Aşağıdan ülke ekle." /> : null}

      <Dugme
        baslik={ekle ? 'Listeyi kapat' : 'Ülke ekle'}
        tur={ekle ? 'sade' : 'ikincil'}
        onPress={() => setEkle(!ekle)}
        devreDisi={!ekle && takip.liste.length >= ULKE_SINIR}
        style={{ marginTop: Spacing.two }}
      />
      {!ekle && takip.liste.length >= ULKE_SINIR ? (
        <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 6 }}>
          {ULKE_SINIR} ülke sınırına ulaştın. Yeni ülke için önce birini çıkar.
        </ThemedText>
      ) : null}
      {ekle ? (
        <View style={styles.izgara}>
          {ulkeler
            .filter((u) => !takip.takipte(u.name))
            .map((u) => (
              <Pressable
                key={u.slug}
                accessibilityRole="button"
                accessibilityLabel={`${u.name} ekle`}
                disabled={takip.liste.length >= ULKE_SINIR || !!takip.bekleyen}
                onPress={() => takip.degistir(u.name)}
                style={({ pressed }) => [styles.cip, { borderColor: t.line, backgroundColor: t.backgroundElement, opacity: pressed || takip.liste.length >= ULKE_SINIR ? 0.5 : 1 }]}>
                <ThemedText type="small">+ {u.name}</ThemedText>
              </Pressable>
            ))}
        </View>
      ) : null}

      <Bolum baslik="Nasıl haber alırsın">
        <Kart>
          <ThemedText type="smallBold">E-posta</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Açık. Bildirimler {uye?.eposta} adresine gider.
          </ThemedText>
        </Kart>
        <Kart>
          <ThemedText type="smallBold">Telefon bildirimi</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: durum.destek ? Spacing.two : 0 }}>
            {durum.destek ? (kayitli ? 'Bu telefon kayıtlı.' : 'Bu telefona da bildirim gelsin mi?') : durum.neden}
          </ThemedText>
          {durum.destek ? <Dugme baslik={kayitli ? 'Kaydı yenile' : 'Bildirimleri aç'} tur={kayitli ? 'sade' : 'ana'} yukleniyor={push.yukleniyor} onPress={pushAc} /> : null}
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
