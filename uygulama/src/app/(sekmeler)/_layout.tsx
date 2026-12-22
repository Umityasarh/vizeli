import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/hooks/use-theme';
import { t } from '@/dil';

/* Alt menü, sitenin telefondaki "Hızlı menü"sü gibi: Vize, Vizeli, Radar, Bütçe, Tümü */
export default function Sekmeler() {
  const tema = useTheme();
  return (
    <NativeTabs backgroundColor={tema.backgroundElement} indicatorColor={tema.brandSoft} labelStyle={{ selected: { color: tema.brand } }} tintColor={tema.brand}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('sekme.vize')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'airplane.departure', selected: 'airplane.departure' }} md="flight_takeoff" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="vizeli">
        <NativeTabs.Trigger.Label>{t('sekme.vizeli')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="sunny" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="radar">
        <NativeTabs.Trigger.Label>{t('sekme.radar')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'dot.radiowaves.left.and.right', selected: 'dot.radiowaves.left.and.right' }} md="radar" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="butce">
        <NativeTabs.Trigger.Label>{t('sekme.butce')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'banknote', selected: 'banknote.fill' }} md="payments" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tumu">
        <NativeTabs.Trigger.Label>{t('sekme.tumu')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} md="apps" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
