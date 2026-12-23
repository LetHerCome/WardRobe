import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/ui/TabBar';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: 'none' }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="closet" />
      <Tabs.Screen name="looks" />
      <Tabs.Screen name="agenda" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
