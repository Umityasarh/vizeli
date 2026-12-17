import { openBrowserAsync } from 'expo-web-browser';

import { ThemedText } from '@/components/themed-text';
import { Dugme, Ekran, Kart } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { SITE } from '@/lib/ayar';

/*
 * "Vizeli oldum" adımı (rota, eSIM, transfer, şehir planı) sitede yenileniyor.
 * Ümit ilk sürüme eklenmesini istedi; ekranlar sitedeki yenileme bitince son hâlinden buraya yazılacak.
 * O zamana kadar bu sekme yerini tutar ve siteye yönlendirir.
 */
export default function VizeliOldumEkrani() {
  return (
    <Ekran baslik="Vizeli oldum" alt="Vizen çıktı, sırada yolculuk var">
      <Kart>
        <ThemedText type="heading">Bu bölüm hazırlanıyor</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ marginVertical: Spacing.two }}>
          Rota, eSIM, havalimanı transferi ve şehir planı ekranları çok yakında burada. Şimdilik sitede kullanabilirsin.
        </ThemedText>
        <Dugme baslik="Sitede aç" tur="ikincil" onPress={() => openBrowserAsync(`${SITE}/`)} />
      </Kart>
    </Ekran>
  );
}
