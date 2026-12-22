/*
 * Form satırları: radar özet kartındaki gibi tek çerçevenin içinde alt alta satırlar.
 * Solda alanın adı, sağda kalın yazıyla değeri; dokununca seçim açılır. Bütün seçim alanları bu görünümü kullanır.
 */
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, Yazi } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/dil';

/* Satırları tek çerçevede toplar; aralarına ince çizgi çeker */
export function SatirGrubu({ children, altBosluk = true }: { children: ReactNode; altBosluk?: boolean }) {
  const tema = useTheme();
  const cocuklar = Children.toArray(children).filter((c) => isValidElement(c));
  return (
    <View style={[styles.grup, { borderColor: tema.line, backgroundColor: tema.backgroundElement, marginBottom: altBosluk ? Spacing.three : 0 }]}>
      {cocuklar.map((c, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={[styles.cizgi, { backgroundColor: tema.line }]} /> : null}
          {c}
        </Fragment>
      ))}
    </View>
  );
}

/* Tek satır: etiket solda, değer sağda. onPress verilirse dokunulabilir ve sağda ok çıkar. */
export function Satir({
  etiket,
  deger,
  bos,
  alt,
  onPress,
  devreDisi = false,
  sesEtiketi,
  sag,
}: {
  etiket: string;
  deger?: string | null;
  bos?: string;
  alt?: string | null;
  onPress?: () => void;
  devreDisi?: boolean;
  sesEtiketi?: string;
  sag?: ReactNode;
}) {
  const tema = useTheme();
  const icerik = (
    <>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <ThemedText style={{ fontSize: 15, color: tema.textSecondary }}>{etiket}</ThemedText>
        {alt ? (
          <ThemedText type="tiny" themeColor="textSecondary">
            {alt}
          </ThemedText>
        ) : null}
      </View>
      {sag ?? (
        <ThemedText
          numberOfLines={2}
          style={[
            styles.deger,
            deger ? { color: tema.text, fontFamily: Yazi.baslik[800] } : { color: tema.textSecondary, fontFamily: Yazi.govde[600] },
          ]}>
          {deger || bos || ''}
        </ThemedText>
      )}
      {onPress ? (
        <ThemedText themeColor="textSecondary" style={styles.ok}>
          ›
        </ThemedText>
      ) : null}
    </>
  );
  if (!onPress) return <View style={styles.satir}>{icerik}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sesEtiketi ?? `${etiket}: ${deger || bos || ''}`}
      accessibilityState={{ disabled: devreDisi }}
      disabled={devreDisi}
      onPress={onPress}
      style={({ pressed }) => [styles.satir, { opacity: devreDisi ? 0.5 : 1, backgroundColor: pressed ? tema.backgroundSelected : 'transparent' }]}>
      {icerik}
    </Pressable>
  );
}

/* Sayı satırı: − ve + ile yerinde değişir (kişi sayısı, gün sayısı) */
export function SatirSayac({ etiket, deger, enAz, enCok, onDegis, birim }: { etiket: string; deger: number; enAz: number; enCok: number; onDegis: (n: number) => void; birim?: string }) {
  const tema = useTheme();
  const dugme = (yazi: string, ses: string, yeni: number, kapali: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={ses}
      accessibilityState={{ disabled: kapali }}
      disabled={kapali}
      hitSlop={6}
      onPress={() => onDegis(yeni)}
      style={({ pressed }) => [styles.sayacDugme, { borderColor: tema.line, opacity: kapali ? 0.35 : pressed ? 0.6 : 1 }]}>
      <ThemedText style={{ fontSize: 19, lineHeight: 22, color: tema.brand, fontFamily: Yazi.govde[700] }}>{yazi}</ThemedText>
    </Pressable>
  );
  return (
    <Satir
      etiket={etiket}
      sag={
        <View style={styles.sayac} accessibilityLabel={`${etiket}: ${deger}`}>
          {dugme('−', t('satir.azalt', { ad: etiket }), deger - 1, deger <= enAz)}
          <ThemedText accessibilityLiveRegion="polite" style={[styles.deger, { minWidth: 30, textAlign: 'center', color: tema.text, fontFamily: Yazi.baslik[800] }]}>
            {birim ? `${deger} ${birim}` : String(deger)}
          </ThemedText>
          {dugme('+', t('satir.artir', { ad: etiket }), deger + 1, deger >= enCok)}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  grup: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  cizgi: { height: StyleSheet.hairlineWidth * 2, marginLeft: 16 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 16, paddingVertical: 12 },
  deger: { fontSize: 16, lineHeight: 21, textAlign: 'right', flexShrink: 1, maxWidth: '62%' },
  ok: { fontSize: 22, lineHeight: 24, marginLeft: 2 },
  sayac: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sayacDugme: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
