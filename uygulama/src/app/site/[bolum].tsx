/* Uygulamaya henüz taşınmamış site bölümü: başlık uygulamanın, içerik vizeli.online'ın */
import { Stack, useLocalSearchParams } from 'expo-router';

import { SiteBolumu } from '@/components/site-bolumu';
import { t, type Anahtar } from '@/dil';

export default function SiteSayfasi() {
  const { bolum, hedef, plan } = useLocalSearchParams<{ bolum: string; hedef?: string; plan?: string }>();
  const ad = t(`bolum.${bolum}` as Anahtar);
  return (
    <>
      <Stack.Screen options={{ title: ad.startsWith('bolum.') ? 'Vizeli' : ad }} />
      <SiteBolumu bolum={bolum} hedef={hedef} plan={plan} />
    </>
  );
}
