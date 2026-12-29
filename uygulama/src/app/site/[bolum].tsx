/* Uygulamaya henüz taşınmamış site bölümü: başlık uygulamanın, içerik vizeli.online'ın */
import { Stack, useLocalSearchParams } from 'expo-router';

import { SiteBolumu } from '@/components/site-bolumu';
import { t, type Anahtar } from '@/dil';
import { useOturum } from '@/lib/oturum';

export default function SiteSayfasi() {
  const { bolum, hedef, plan } = useLocalSearchParams<{ bolum: string; hedef?: string; plan?: string }>();
  const { uye } = useOturum();
  const ad = t(`bolum.${bolum}` as Anahtar);
  /* Kayıtlı plan: hesaptaki plan listesinden kimliğiyle bulunur ve siteye verilir */
  const p = plan ? uye?.planlar.find((x) => String(x.id) === plan) : undefined;
  return (
    <>
      <Stack.Screen options={{ title: ad.startsWith('bolum.') ? 'Vizeli' : ad }} />
      <SiteBolumu bolum={bolum} hedef={hedef} plan={p ? { id: p.id, tur: p.tur, baslik: p.baslik, veri: p.veri } : undefined} />
    </>
  );
}
