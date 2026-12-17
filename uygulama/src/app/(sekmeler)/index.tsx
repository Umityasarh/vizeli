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
import { t, yerel } from '@/dil';
import { ulkeAdi } from '@/veri/ulkeler';

export default function RadarEkrani() {
  const tema = useTheme();
  const { sonuc, hata, yukleniyor, yenile } = useRadar();
  const takip = useTakip();
  const [filtre, setFiltre] = useState<'hepsi' | 'takip'>('hepsi');
  const [ara, setAra] = useState('');

  const ulkeler = useMemo(() => {
    if (!sonuc) return [];
    const a = ara.trim().toLocaleLowerCase(yerel());
    return siraliUlkeler(sonuc.radar).filter(
      (u) => (filtre === 'hepsi' || takip.takipte(u.name)) && (!a || u.name.toLocaleLowerCase('tr').includes(a) || ulkeAdi(u.name).toLocaleLowerCase(yerel()).includes(a)),
    );
  }, [sonuc, filtre, ara, takip]);

  const alt = sonuc ? t('radar.guncellendi', { zaman: ne_zaman(sonuc.radar.uretim) }) : t('radar.alt');

  return (
    <Ekran baslik={t('radar.baslik')} alt={alt} yenileniyor={yukleniyor && !!sonuc} onYenile={yenile}>
      {hata ? <Uyari metin={hata} tur={sonuc ? 'bilgi' : 'hata'} /> : null}
      {!sonuc && yukleniyor ? <Yukleniyor /> : null}
      {!sonuc && !yukleniyor ? <Dugme baslik={t('genel.tekrarDene')} onPress={yenile} /> : null}

      {sonuc ? (
        <>
          <TextInput
            value={ara}
            onChangeText={setAra}
            placeholder={t('radar.ara')}
            placeholderTextColor={tema.textSecondary}
            accessibilityLabel={t('radar.ara')}
            style={[styles.ara, { color: tema.text, backgroundColor: tema.backgroundElement, borderColor: tema.line }]}
          />
          <View style={styles.filtre} accessibilityRole="tablist">
            {(
              [
                ['hepsi', t('radar.tumu')],
                ['takip', t('radar.takipEttiklerim', { n: takip.liste.length })],
              ] as const
            ).map(([k, ad]) => (
              <Pressable
                key={k}
                accessibilityRole="tab"
                accessibilityState={{ selected: filtre === k }}
                onPress={() => setFiltre(k)}
                style={[styles.secim, { backgroundColor: filtre === k ? tema.brand : tema.backgroundElement, borderColor: filtre === k ? tema.brand : tema.line }]}>
                <ThemedText type="smallBold" style={{ color: filtre === k ? tema.brandText : tema.text }}>
                  {ad}
                </ThemedText>
              </Pressable>
            ))}
          </View>

          {filtre === 'takip' && !takip.liste.length ? (
            <Uyari metin={t('radar.takipBos')} />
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
            {t('radar.kaynakNotu')}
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
