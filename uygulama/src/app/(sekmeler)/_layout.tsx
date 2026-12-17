import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/hooks/use-theme';
import { t } from '@/dil';

export default function Sekmeler() {
  const tema = useTheme();
  return (
    <NativeTabs backgroundColor={tema.background} indicatorColor={tema.backgroundSelected} labelStyle={{ selected: { color: tema.brand } }} tintColor={tema.brand}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('sekme.radar')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'dot.radiowaves.left.and.right', selected: 'dot.radiowaves.left.and.right' }} md="radar" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="takip">
        <NativeTabs.Trigger.Label>{t('sekme.takip')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'bell', selected: 'bell.fill' }} md="notifications" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="vizelerim">
        <NativeTabs.Trigger.Label>{t('sekme.vizelerim')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.text.rectangle', selected: 'person.text.rectangle.fill' }} md="badge" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="vizeli-oldum">
        <NativeTabs.Trigger.Label>{t('sekme.vizeliOldum')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'airplane', selected: 'airplane' }} md="flight_takeoff" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="hesap">
        <NativeTabs.Trigger.Label>{t('sekme.hesap')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
