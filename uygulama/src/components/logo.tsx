import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Golge } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useOturum } from '@/lib/oturum';
import { t } from '@/dil';
import { LOGO_SVG } from '@/veri/site-parca';

/* Sitedeki gülen güneş logosu */
export function Logo({ boyut = 32 }: { boyut?: number }) {
  return <SvgXml xml={LOGO_SVG} width={boyut} height={boyut} />;
}

/* Sitenin üstündeki hap: logo, "Vizeli" ve Giriş düğmesi (giriş yapılmışsa Hesabım) */
export function UstHap() {
  const tema = useTheme();
  const { uye } = useOturum();
  return (
    <View style={styles.sar}>
      <View style={[styles.hap, Golge, { backgroundColor: tema.backgroundElement, borderColor: tema.line }]}>
        <View accessible accessibilityLabel={t('anasayfa.logo')} style={styles.marka}>
          <Logo />
          <ThemedText type="heading" style={{ fontSize: 20 }}>
            Vizeli
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(uye ? '/hesap' : '/giris')}
          style={({ pressed }) => [styles.giris, { borderColor: tema.line, opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText type="smallBold">{uye ? (uye.ad?.split(' ')[0] || t('sekme.hesap')) : t('anasayfa.giris')}</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sar: { alignItems: 'flex-end', marginBottom: 14 },
  hap: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 6, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  marka: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  giris: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
});
