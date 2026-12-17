import { openBrowserAsync } from 'expo-web-browser';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Kart } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { SITE } from '@/lib/ayar';
import { t } from '@/dil';

/*
 * "Vizeli oldum" adımı (rota, eSIM, transfer, şehir planı) sitede yenileniyor.
 * Ümit ilk sürüme eklenmesini istedi; ekranlar sitedeki yenileme bitince son hâlinden buraya yazılacak.
 * O zamana kadar bu sekme yerini tutar ve siteye yönlendirir.
 */
export default function VizeliOldumEkrani() {
  return (
    <Ekran ustBosluk={false} baslik={t('sekme.vizeliOldum')} alt={t('vizeliOldum.alt')}>
      <Kart>
        <ThemedText type="heading">{t('vizeliOldum.hazirlaniyor')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ marginVertical: Spacing.two }}>
          {t('vizeliOldum.metin')}
        </ThemedText>
        <Dugme baslik={t('vizeliOldum.sitedeAc')} tur="ikincil" onPress={() => openBrowserAsync(`${SITE}/`)} />
      </Kart>
    </Ekran>
  );
}
