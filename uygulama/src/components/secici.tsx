/* Açılır liste yerine: dokununca tam ekran, aranabilir, bölümlü bir seçim listesi açılır (sitedeki <select> karşılığı). */
import { useMemo, useState } from 'react';
import { Modal, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing, Yazi } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t, yerel } from '@/dil';

export type SeciciBolum = { baslik?: string; ogeler: { deger: string; ad: string }[] };

export function SeciciAlan({
  etiket,
  deger,
  gorunen,
  bos,
  bolumler,
  onSec,
  aramali = false,
  devreDisi = false,
  not,
}: {
  etiket: string;
  deger: string | null;
  gorunen?: string;
  bos: string;
  bolumler: SeciciBolum[];
  onSec: (deger: string) => void;
  aramali?: boolean;
  devreDisi?: boolean;
  not?: string | null;
}) {
  const tema = useTheme();
  const ic = useSafeAreaInsets();
  const [acik, setAcik] = useState(false);
  const [ara, setAra] = useState('');
  const liste = useMemo(() => {
    const a = ara.trim().toLocaleLowerCase(yerel());
    return bolumler
      .map((b) => ({ title: b.baslik ?? '', data: a ? b.ogeler.filter((o) => o.ad.toLocaleLowerCase(yerel()).includes(a)) : b.ogeler }))
      .filter((b) => b.data.length);
  }, [bolumler, ara]);

  return (
    <View style={{ flex: 1, minWidth: 140 }}>
      <ThemedText type="smallBold" style={{ marginBottom: 6 }}>
        {etiket}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiket}: ${gorunen ?? deger ?? bos}`}
        accessibilityState={{ disabled: devreDisi }}
        disabled={devreDisi}
        onPress={() => setAcik(true)}
        style={({ pressed }) => [styles.alan, { backgroundColor: tema.backgroundElement, borderColor: tema.line, opacity: devreDisi ? 0.5 : pressed ? 0.7 : 1 }]}>
        <ThemedText numberOfLines={1} style={{ flex: 1, color: deger ? tema.text : tema.textSecondary }}>
          {gorunen ?? deger ?? bos}
        </ThemedText>
        <ThemedText themeColor="textSecondary">⌄</ThemedText>
      </Pressable>
      {not ? (
        <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 4 }}>
          {not}
        </ThemedText>
      ) : null}
      <Modal visible={acik} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setAcik(false)}>
        <View style={{ flex: 1, backgroundColor: tema.background, paddingTop: Spacing.three }}>
          <View style={styles.bas}>
            <ThemedText type="subtitle">{etiket}</ThemedText>
            <Pressable accessibilityRole="button" onPress={() => setAcik(false)} hitSlop={10}>
              <ThemedText type="link">{t('genel.vazgec')}</ThemedText>
            </Pressable>
          </View>
          {aramali ? (
            <TextInput
              value={ara}
              onChangeText={setAra}
              placeholder={t('rota.ara')}
              placeholderTextColor={tema.textSecondary}
              autoCorrect={false}
              style={[styles.ara, { color: tema.text, borderColor: tema.line, backgroundColor: tema.backgroundElement }]}
            />
          ) : null}
          <SectionList
            sections={liste}
            keyExtractor={(x, i) => x.deger + i}
            keyboardShouldPersistTaps="handled"
            stickySectionHeadersEnabled={false}
            contentContainerStyle={{ paddingHorizontal: Spacing.three, paddingBottom: ic.bottom + Spacing.four }}
            renderSectionHeader={({ section }) =>
              section.title ? (
                <ThemedText type="eyebrow" themeColor="textSecondary" style={{ marginTop: Spacing.three, marginBottom: 4 }}>
                  {section.title}
                </ThemedText>
              ) : null
            }
            renderItem={({ item }) => {
              const sec = item.deger === deger;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: sec }}
                  onPress={() => {
                    setAcik(false);
                    setAra('');
                    onSec(item.deger);
                  }}
                  style={({ pressed }) => [styles.satir, { borderColor: tema.line, opacity: pressed ? 0.6 : 1 }]}>
                  <ThemedText style={{ flex: 1, fontWeight: sec ? 800 : 500, color: sec ? tema.brand : tema.text }}>{item.ad}</ThemedText>
                  {sec ? <ThemedText themeColor="brand">✓</ThemedText> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  alan: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  bas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, marginBottom: Spacing.two },
  ara: { marginHorizontal: Spacing.three, minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontFamily: Yazi.govde[400], fontSize: 16 },
  satir: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
