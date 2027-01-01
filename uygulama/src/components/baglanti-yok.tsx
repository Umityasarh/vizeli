/* Site sayfası açılamadığında (internet yok ya da sunucu cevap vermiyor) gösterilen sade ekran. */
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Dugme } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/dil';

export function BaglantiYok({ onYeniden, sunucu, ustBosluk = 0 }: { onYeniden: () => void; sunucu?: boolean; ustBosluk?: number }) {
  const tema = useTheme();
  return (
    <View style={[styles.kap, { backgroundColor: tema.background, paddingTop: ustBosluk + 24 }]} accessibilityRole="alert">
      <View style={[styles.ikon, { backgroundColor: tema.brandSoft }]}>
        <Svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke={tema.brand} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 20h.01" />
          {sunucu ? null : <Path d="M3 3l18 18" />}
        </Svg>
      </View>
      <ThemedText type="heading" style={styles.baslik}>
        {sunucu ? t('site.sunucuBaslik') : t('site.yokBaslik')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.metin}>
        {sunucu ? t('site.sunucuMetin') : t('site.yokMetin')}
      </ThemedText>
      <Dugme baslik={t('site.yeniden')} onPress={onYeniden} />
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  ikon: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  baslik: { fontSize: 20, textAlign: 'center' },
  metin: { textAlign: 'center', maxWidth: 300, marginBottom: 6 },
});
