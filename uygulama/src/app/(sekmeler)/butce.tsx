/* Alt menüdeki "Bütçe": sitenin Bütçe bölümü. Uygulamaya taşınana kadar sitenin kendi sayfası içeride açılır. */
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SiteBolumu } from '@/components/site-bolumu';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/dil';

export default function ButceSekmesi() {
  const tema = useTheme();
  const ic = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: tema.background }}>
      <View style={{ paddingTop: ic.top + 10, paddingBottom: 10, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: tema.line }}>
        <ThemedText type="heading" accessibilityRole="header" style={{ fontSize: 17 }}>
          {t('bolum.butce')}
        </ThemedText>
      </View>
      <View style={{ flex: 1, paddingBottom: ic.bottom + 50 }}>
        <SiteBolumu bolum="butce" />
      </View>
    </View>
  );
}
