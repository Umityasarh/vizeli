import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Kart, Rozet } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TUR_AD, type Tur, type Ulke } from '@/lib/radar';
import { gunAd, kalanGun, ne_zaman } from '@/lib/tarih';

export function useTurRenk() {
  const t = useTheme();
  return (k: Tur | null) => (k === 'open' ? t.acik : k === 'waitlist' ? t.bekleme : k === 'seen' ? t.gorulen : t.textSecondary);
}

export function TurRozeti({ tur }: { tur: Tur | null }) {
  const renk = useTurRenk();
  return <Rozet metin={tur ? TUR_AD[tur] : 'Henüz açılış görülmedi'} renk={renk(tur)} />;
}

export function UlkeKarti({ u, takipte, onPress, onTakip }: { u: Ulke; takipte: boolean; onPress: () => void; onTakip: () => void }) {
  const t = useTheme();
  const sehir = u.last_cities.length ? u.last_cities.join(', ') : '';
  return (
    <Kart onPress={onPress} erisimEtiketi={`${u.name}, ayrıntılar`}>
      <View style={styles.ust}>
        <View style={{ flex: 1 }}>
          <ThemedText type="heading">{u.name}</ThemedText>
          <ThemedText type="tiny" themeColor="textSecondary">
            {u.operator}
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={takipte ? `${u.name} takibini bırak` : `${u.name} açılınca haber ver`}
          hitSlop={12}
          onPress={onTakip}
          style={[styles.takip, { borderColor: takipte ? t.sun : t.line, backgroundColor: takipte ? t.sun + '33' : 'transparent' }]}>
          <ThemedText style={{ fontSize: 18 }}>{takipte ? '★' : '☆'}</ThemedText>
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
            Tahmini sonraki açılış: <ThemedText type="smallBold">{gunAd(u.next_estimate, false)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{` (${kalanGun(u.next_estimate)})`}</ThemedText>
          </ThemedText>
        ) : null}
      </View>
    </Kart>
  );
}

/* Haftanın günlerine göre açılış sayısı: basit yatay çubuklar */
export function GunGrafigi({ sayilar }: { sayilar: number[] }) {
  const t = useTheme();
  const en = Math.max(1, ...sayilar);
  const AD = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  return (
    <View accessible accessibilityLabel={AD.map((a, i) => `${a} ${sayilar[i] ?? 0}`).join(', ')} style={{ gap: 6 }}>
      {AD.map((a, i) => (
        <View key={a} style={styles.cubukSatir}>
          <ThemedText type="tiny" themeColor="textSecondary" style={{ width: 32 }}>
            {a}
          </ThemedText>
          <View style={[styles.cubukZemin, { backgroundColor: t.backgroundSelected }]}>
            <View style={[styles.cubuk, { width: `${((sayilar[i] ?? 0) / en) * 100}%`, backgroundColor: t.brand }]} />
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
  takip: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cubukSatir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cubukZemin: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  cubuk: { height: 10, borderRadius: 5 },
});
