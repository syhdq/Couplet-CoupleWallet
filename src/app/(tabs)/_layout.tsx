import { Tabs } from 'expo-router';

import { Dock } from '@/components/Dock';
import { colors } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <Dock {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
      <Tabs.Screen name="transactions" options={{ title: 'Transaksi' }} />
      <Tabs.Screen name="report" options={{ title: 'Laporan' }} />
      <Tabs.Screen name="plan" options={{ title: 'Rencana' }} />
    </Tabs>
  );
}
