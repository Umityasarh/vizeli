/* Ortak arayüz parçaları: ekran, kart, düğme, rozet, giriş kutusu. */
import { type ReactNode, type Ref } from 'react';
import {
  type ScrollViewInstance,
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Golge, MaxContentWidth, Spacing, Yazi } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function Ekran({
  children,
  baslik,
  ust,
  alt,
  ustParca,
  yenileniyor,
  onYenile,
  ustBosluk = true,
  kaydirmaRef,
}: {
  children: ReactNode;
  /* Ekranı koddan kaydırmak için (ör. rota çıkınca sonuca inmek) */
  kaydirmaRef?: Ref<ScrollViewInstance>;
  baslik?: string;
  /* Başlığın üstündeki küçük renkli satır (sitedeki "kick") */
  ust?: string;
  alt?: string;
  /* Başlığın da üstünde duran parça (ana ekrandaki logo hapı gibi) */
  ustParca?: ReactNode;
  yenileniyor?: boolean;
  onYenile?: () => void;
  ustBosluk?: boolean;
}) {
  const t = useTheme();
  const ic = useSafeAreaInsets();
  return (
    <ScrollView
      ref={kaydirmaRef}
      style={{ flex: 1, backgroundColor: t.background }}
      contentContainerStyle={[styles.ekranIc, { paddingTop: (ustBosluk ? ic.top : 0) + Spacing.three, paddingBottom: ic.bottom + 110 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onYenile ? <RefreshControl refreshing={!!yenileniyor} onRefresh={onYenile} tintColor={t.brand} colors={[t.brand]} /> : undefined}>
      {ustParca}
      {baslik ? (
        <View style={{ marginBottom: Spacing.three }}>
          {ust ? (
            <ThemedText type="eyebrow" themeColor="brand" style={{ marginBottom: 4 }}>
              {ust}
            </ThemedText>
          ) : null}
          <ThemedText type="title">{baslik}</ThemedText>
          {alt ? (
            <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: 4 }}>
              {alt}
            </ThemedText>
          ) : null}
        </View>
      ) : null}
      {children}
    </ScrollView>
  );
}

export function Kart({ children, style, onPress, erisimEtiketi }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; erisimEtiketi?: string }) {
  const t = useTheme();
  const st = [styles.kart, Golge, { backgroundColor: t.backgroundElement, borderColor: t.line }, style];
  if (!onPress) return <View style={st}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={erisimEtiketi} onPress={onPress} style={({ pressed }) => [st, pressed && { opacity: 0.75 }]}>
      {children}
    </Pressable>
  );
}

export function Dugme({
  baslik,
  onPress,
  tur = 'ana',
  yukleniyor,
  devreDisi,
  style,
}: {
  baslik: string;
  onPress: () => void;
  tur?: 'ana' | 'ikincil' | 'tehlike' | 'sade';
  yukleniyor?: boolean;
  devreDisi?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const arka = tur === 'ana' ? t.brand : tur === 'tehlike' ? t.bad : 'transparent';
  const yazi = tur === 'ana' ? t.brandText : tur === 'tehlike' ? '#ffffff' : tur === 'ikincil' ? t.brand : t.textSecondary;
  const kenar = tur === 'ikincil' ? t.brand : 'transparent';
  const kapali = devreDisi || yukleniyor;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!kapali, busy: !!yukleniyor }}
      disabled={kapali}
      onPress={onPress}
      style={({ pressed }) => [styles.dugme, { backgroundColor: arka, borderColor: kenar, opacity: kapali ? 0.55 : pressed ? 0.8 : 1 }, style]}>
      {yukleniyor ? <ActivityIndicator color={yazi} /> : <ThemedText style={{ color: yazi, fontWeight: 800, fontSize: 16 }}>{baslik}</ThemedText>}
    </Pressable>
  );
}

export function Rozet({ metin, renk }: { metin: string; renk: string }) {
  return (
    <View style={[styles.rozet, { backgroundColor: renk + '22', borderColor: renk + '55' }]}>
      <View style={[styles.nokta, { backgroundColor: renk }]} />
      <ThemedText type="tiny" style={{ color: renk, fontWeight: 700 }}>
        {metin}
      </ThemedText>
    </View>
  );
}

export function Girdi({ etiket, ...p }: TextInputProps & { etiket: string }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: Spacing.three }}>
      <ThemedText type="smallBold" style={{ marginBottom: 6 }}>
        {etiket}
      </ThemedText>
      <TextInput
        accessibilityLabel={etiket}
        placeholderTextColor={t.textSecondary}
        {...p}
        style={[styles.girdi, { fontFamily: Yazi.govde[400], color: t.text, backgroundColor: t.backgroundElement, borderColor: t.line }, p.style]}
      />
    </View>
  );
}

export function Uyari({ metin, tur = 'bilgi' }: { metin: string; tur?: 'bilgi' | 'hata' | 'tamam' }) {
  const t = useTheme();
  const r = tur === 'hata' ? t.bad : tur === 'tamam' ? t.ok : t.brand;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.uyari, { borderColor: r + '55', backgroundColor: r + '14' }]}>
      <ThemedText type="small" style={{ color: tur === 'bilgi' ? t.text : r }}>
        {metin}
      </ThemedText>
    </View>
  );
}

export function Bolum({ baslik, children, sag }: { baslik: string; children: ReactNode; sag?: ReactNode }) {
  return (
    <View style={{ marginTop: Spacing.four }}>
      <View style={styles.bolumBas}>
        <ThemedText type="heading">{baslik}</ThemedText>
        {sag}
      </View>
      {children}
    </View>
  );
}

export function Satir({ sol, sag }: { sol: string; sag: string }) {
  const t = useTheme();
  return (
    <View style={[styles.satir, { borderColor: t.line }]}>
      <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
        {sol}
      </ThemedText>
      <ThemedText type="smallBold" style={{ flex: 1, textAlign: 'right' }}>
        {sag}
      </ThemedText>
    </View>
  );
}

export function Yukleniyor() {
  const t = useTheme();
  return (
    <View style={{ padding: Spacing.five, alignItems: 'center' }}>
      <ActivityIndicator color={t.brand} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  ekranIc: { paddingHorizontal: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  kart: { borderRadius: 20, borderWidth: 1, padding: Spacing.three, marginBottom: Spacing.three },
  dugme: { minHeight: 50, borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.three },
  rozet: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  nokta: { width: 8, height: 8, borderRadius: 4 },
  girdi: { minHeight: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
  uyari: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: Spacing.three },
  bolumBas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.two },
  satir: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
});

export function Onay({ secili, onDegis, children }: { secili: boolean; onDegis: (v: boolean) => void; children: ReactNode }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: secili }}
      onPress={() => onDegis(!secili)}
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: Spacing.three }}>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: secili ? t.brand : t.textSecondary,
          backgroundColor: secili ? t.brand : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 1,
        }}>
        {secili ? <ThemedText style={{ color: t.brandText, fontSize: 15, lineHeight: 18, fontWeight: 800 }}>✓</ThemedText> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

/* Tek seçimli küçük düğmeler (çip) */
export function Cipler<T extends string | number | null>({ secenekler, deger, onDegis }: { secenekler: [T, string][]; deger: T; onDegis: (v: T) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.three }}>
      {secenekler.map(([v, ad]) => {
        const secili = v === deger;
        return (
          <Pressable
            key={String(v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: secili }}
            onPress={() => onDegis(v)}
            style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, backgroundColor: secili ? t.brand : t.backgroundElement, borderColor: secili ? t.brand : t.line }}>
            <ThemedText type="small" style={{ color: secili ? t.brandText : t.text }}>
              {ad}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}
