import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { UlkeKarti } from '@/components/radar-parca';
import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Uyari, Yukleniyor } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useRadar } from '@/lib/radar-baglam';
import { siraliUlkeler } from '@/lib/radar';
import { ne_zaman } from '@/lib/tarih';
import { useTakip } from '@/lib/takip';

export default function RadarEkrani() {
  const t = useTheme();
  const { sonuc, hata, yukleniyor, yenile } = useRadar();
  const takip = useTakip();
  const [filtre, setFiltre] = useState<'hepsi' | 'takip'>('hepsi');
  const [ara, setAra] = useState('');

  const ulkeler = useMemo(() => {
    if (!sonuc) return [];
    const a = ara.trim().toLocaleLowerCase('tr');
    return siraliUlkeler(sonuc.radar).filter(
      (u) => (filtre === 'hepsi' || takip.takipte(u.name)) && (!a || u.name.toLocaleLowerCase('tr').includes(a)),
    );
  }, [sonuc, filtre, ara, takip]);

  const alt = sonuc ? `Veri ${ne_zaman(sonuc.radar.uretim)} güncellendi` : 'Vize randevularının en son ne zaman açıldığı';

  return (
    <Ekran baslik="Randevu radarı" alt={alt} yenileniyor={yukleniyor && !!sonuc} onYenile={yenile}>
      {hata ? <Uyari metin={hata} tur={sonuc ? 'bilgi' : 'hata'} /> : null}
      {!sonuc && yukleniyor ? <Yukleniyor /> : null}
      {!sonuc && !yukleniyor ? <Dugme baslik="Tekrar dene" onPress={yenile} /> : null}

      {sonuc ? (
        <>
          <TextInput
            value={ara}
            onChangeText={setAra}
            placeholder="Ülke ara"
            placeholderTextColor={t.textSecondary}
            accessibilityLabel="Ülke ara"
            style={[styles.ara, { color: t.text, backgroundColor: t.backgroundElement, borderColor: t.line }]}
          />
          <View style={styles.filtre} accessibilityRole="tablist">
            {(
              [
                ['hepsi', 'Tüm ülkeler'],
                ['takip', `Takip ettiklerim (${takip.liste.length})`],
              ] as const
            ).map(([k, ad]) => (
              <Pressable
                key={k}
                accessibilityRole="tab"
                accessibilityState={{ selected: filtre === k }}
                onPress={() => setFiltre(k)}
                style={[styles.secim, { backgroundColor: filtre === k ? t.brand : t.backgroundElement, borderColor: filtre === k ? t.brand : t.line }]}>
                <ThemedText type="smallBold" style={{ color: filtre === k ? t.brandText : t.text }}>
                  {ad}
                </ThemedText>
              </Pressable>
            ))}
          </View>

          {filtre === 'takip' && !takip.liste.length ? (
            <Uyari metin="Henüz takip ettiğin ülke yok. Bir ülkenin yanındaki yıldıza dokun; randevu açılınca sana haber verelim." />
          ) : null}

          {ulkeler.map((u) => (
            <UlkeKarti
              key={u.slug}
              u={u}
              takipte={takip.takipte(u.name)}
              onPress={() => router.push({ pathname: '/ulke/[slug]', params: { slug: u.slug } })}
              onTakip={() => takip.degistir(u.name)}
            />
          ))}

          <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: Spacing.three, textAlign: 'center' }}>
            Veriler herkese açık duyurulardan ve Vizeli ekibinin resmî sitelerde gördüklerinden derlenir. Tahminler garanti değildir. Vizeli randevu satmaz;
            randevuyu yalnızca resmî siteden al.
          </ThemedText>
        </>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  ara: { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, marginBottom: Spacing.two },
  filtre: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.three },
  secim: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
});
