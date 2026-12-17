import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/hooks/use-theme';

export default function Sekmeler() {
  const t = useTheme();
  return (
    <NativeTabs backgroundColor={t.background} indicatorColor={t.backgroundSelected} labelStyle={{ selected: { color: t.brand } }} tintColor={t.brand}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Radar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'dot.radiowaves.left.and.right', selected: 'dot.radiowaves.left.and.right' }} md="radar" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="takip">
        <NativeTabs.Trigger.Label>Takibim</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'bell', selected: 'bell.fill' }} md="notifications" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="vizeli-oldum">
        <NativeTabs.Trigger.Label>Vizeli oldum</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'airplane', selected: 'airplane' }} md="flight_takeoff" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="hesap">
        <NativeTabs.Trigger.Label>Hesabım</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
