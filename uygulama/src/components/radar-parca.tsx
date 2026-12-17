import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Kart, Rozet } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { turAd, type Tur, type Ulke } from '@/lib/radar';
import { gunAd, kalanGun, ne_zaman } from '@/lib/tarih';
import { t, tl } from '@/dil';
import { ulkeAdi } from '@/veri/ulkeler';

export function useTurRenk() {
  const tema = useTheme();
  return (k: Tur | null) => (k === 'open' ? tema.acik : k === 'waitlist' ? tema.bekleme : k === 'seen' ? tema.gorulen : tema.textSecondary);
}

export function TurRozeti({ tur }: { tur: Tur | null }) {
  const renk = useTurRenk();
  return <Rozet metin={tur ? turAd(tur) : t('tur.hicYok')} renk={renk(tur)} />;
}

export function UlkeKarti({ u, takipte, onPress, onTakip }: { u: Ulke; takipte: boolean; onPress: () => void; onTakip: () => void }) {
  const tema = useTheme();
  const sehir = u.last_cities.length ? u.last_cities.join(', ') : '';
  return (
    <Kart onPress={onPress} erisimEtiketi={t('genel.ayrintilar', { ad: ulkeAdi(u.name) })}>
      <View style={styles.ust}>
        <View style={{ flex: 1 }}>
          <ThemedText type="heading">{ulkeAdi(u.name)}</ThemedText>
          <ThemedText type="tiny" themeColor="textSecondary">
            {u.operator}
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(takipte ? 'radar.takibiBirak' : 'radar.haberVer', { ad: ulkeAdi(u.name) })}
          hitSlop={8}
          onPress={onTakip}
          style={({ pressed }) => [styles.takip, { borderColor: takipte ? tema.brand : tema.line, backgroundColor: takipte ? tema.brandSoft : tema.backgroundElement, opacity: pressed ? 0.6 : 1 }]}>
          <ThemedText type="tiny" style={{ fontWeight: 700, fontSize: 13, color: takipte ? tema.brand : tema.text }}>
            {takipte ? `✓ ${t('radarOzet.takipte')}` : `🔔 ${t('radarOzet.haberVer')}`}
          </ThemedText>
        </Pressable>
      </View>
      <View style={{ marginTop: Spacing.two, gap: 6 }}>
        <TurRozeti tur={u.last_kind} />
        {u.last_posted_at ? (
          <ThemedText type="small" themeColor="textSecondary">
            {ne_zaman(u.last_posted_at)}
            {sehir ? ` · ${sehir}` : ''}
          </ThemedText>
        ) : null}
        {u.next_estimate ? (
          <ThemedText type="small">
            {t('radar.tahminiSonraki')}<ThemedText type="smallBold">{gunAd(u.next_estimate, false)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{` (${kalanGun(u.next_estimate)})`}</ThemedText>
          </ThemedText>
        ) : null}
      </View>
    </Kart>
  );
}

/* Haftanın günlerine göre açılış sayısı: basit yatay çubuklar */
export function GunGrafigi({ sayilar }: { sayilar: number[] }) {
  const tema = useTheme();
  const en = Math.max(1, ...sayilar);
  const AD = tl('zaman.haftaKisa');
  return (
    <View accessible accessibilityLabel={AD.map((a, i) => `${a} ${sayilar[i] ?? 0}`).join(', ')} style={{ gap: 6 }}>
      {AD.map((a, i) => (
        <View key={a} style={styles.cubukSatir}>
          <ThemedText type="tiny" themeColor="textSecondary" style={{ width: 36 }}>
            {a}
          </ThemedText>
          <View style={[styles.cubukZemin, { backgroundColor: tema.backgroundSelected }]}>
            <View style={[styles.cubuk, { width: `${((sayilar[i] ?? 0) / en) * 100}%`, backgroundColor: tema.brand }]} />
          </View>
          <ThemedText type="tiny" style={{ width: 22, textAlign: 'right' }}>
            {sayilar[i] ?? 0}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ust: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  takip: { minHeight: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cubukSatir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cubukZemin: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  cubuk: { height: 10, borderRadius: 5 },
});
