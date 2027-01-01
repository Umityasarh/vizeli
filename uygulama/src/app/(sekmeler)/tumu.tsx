/*
 * Alt menüdeki "Tümü": sitedeki sol menünün karşılığı. Üstte uygulamaya özel ekranlar (Takibim, Vizelerim, Hesabım),
 * altta sitenin bütün bölümleri, sitedeki renk ve simgeleriyle. Uygulamada yazılmış bölüm uygulamada,
 * yazılmamış olan sitenin kendi sayfasıyla (uygulamanın içinde) açılır.
 */
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';


import { UstHap } from '@/components/logo';
import { ThemedText } from '@/components/themed-text';
import { Ekran, Kart } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useOturum } from '@/lib/oturum';
import { t, type Anahtar } from '@/dil';
import { BOLUMLER, bolumAc, type BolumAnahtar } from '@/veri/bolumler';

function Satir({ ikon, emoji, renk, ad, alt, onPress, son }: { ikon?: string; emoji?: string; renk: string; ad: string; alt?: string; onPress: () => void; son?: boolean }) {
  const tema = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.satir, !son && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tema.line }, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.ikon, { backgroundColor: renk + '22' }]}>
        {ikon ? <SvgXml xml={ikon} width={18} height={18} color={renk} /> : <ThemedText style={{ fontSize: 17 }}>{emoji}</ThemedText>}
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText type="smallBold" style={{ fontSize: 15 }}>
          {ad}
        </ThemedText>
        {alt ? (
          <ThemedText type="tiny" themeColor="textSecondary">
            {alt}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText themeColor="textSecondary" style={{ fontSize: 18 }}>
        ›
      </ThemedText>
    </Pressable>
  );
}

/* Sitedeki menünün grupları ve sırası */
/* Sitedeki gibi "Vize yolculuğu" ve "Vizeli oldum" grubun başında durur ve ana sayfayı o adımda açar. */
const GRUPLAR: { ad: Anahtar; k: BolumAnahtar[]; bas?: { emoji: string; renk: string; yol: Href } }[] = [
  { ad: 'tumu.grupVize', k: ['plan', 'merkez', 'atama', 'basvuru', 'evrak', 'sigorta', 'butce'], bas: { emoji: '🛂', renk: '#6a35c9', yol: '/' } },
  { ad: 'tumu.grupVizeli', k: ['rota', 'ucak', 'arac', 'cascade'], bas: { emoji: '😎', renk: '#f59e0b', yol: '/vizeli' } },
  { ad: 'tumu.grupDiger', k: ['kapida', 'ukusa', 'rehber'] },
];

export default function Tumu() {
  const { uye } = useOturum();
  const senin: { emoji: string; renk: string; ad: string; alt: string; yol: Href }[] = [
    { emoji: '🔔', renk: '#6a35c9', ad: t('sekme.takip'), alt: t('tumu.takipAlt'), yol: '/takip' },
    { emoji: '🎫', renk: '#f59e0b', ad: t('sekme.vizelerim'), alt: t('tumu.vizelerimAlt'), yol: '/vizelerim' },
    { emoji: '👤', renk: '#475569', ad: t('sekme.hesap'), alt: t('tumu.hesapAlt'), yol: uye ? '/hesap' : '/giris' },
  ];
  return (
    <Ekran ustParca={<UstHap />} baslik={t('tumu.baslik')}>
      <ThemedText type="eyebrow" themeColor="brand" style={styles.grup}>
        {t('tumu.senin')}
      </ThemedText>
      <Kart style={styles.kart}>
        {senin.map((s, i) => (
          <Satir key={s.ad} emoji={s.emoji} renk={s.renk} ad={s.ad} alt={s.alt} son={i === senin.length - 1} onPress={() => router.push(s.yol)} />
        ))}
      </Kart>

      {GRUPLAR.map((g) => {
        const liste = BOLUMLER.filter((b) => g.k.includes(b.k));
        return (
          <View key={g.ad}>
            <ThemedText type="eyebrow" themeColor="brand" style={[styles.grup, { marginTop: Spacing.four }]}>
              {t(g.ad)}
            </ThemedText>
            <Kart style={styles.kart}>
              {g.bas ? <Satir emoji={g.bas.emoji} renk={g.bas.renk} ad={t(g.ad)} onPress={() => router.navigate(g.bas!.yol)} /> : null}
              {liste.map((b, i) => (
                <Satir key={b.k} ikon={b.ikon} renk={b.renk} ad={t(`bolum.${b.k}` as Anahtar)} son={i === liste.length - 1} onPress={() => bolumAc(b.k)} />
              ))}
            </Kart>
          </View>
        );
      })}
      <ThemedText type="tiny" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.three }}>
        {t('tumu.not')}
      </ThemedText>
    </Ekran>
  );
}

const styles = StyleSheet.create({
  grup: { marginBottom: 8, marginLeft: 4 },
  kart: { paddingVertical: 4, paddingHorizontal: 14 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  ikon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
