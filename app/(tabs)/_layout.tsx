import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { t } from '../../src/i18n';
import { useTheme } from '../../src/ui/theme';

type Name = keyof typeof Ionicons.glyphMap;
/** Seçili sekmede dolu ikon, diğerlerinde çizgi ikon (renk tek başına durum taşımasın). */
const icon = (on: Name, off: Name) => ({ color, focused, size }: { color: unknown; focused: boolean; size: number }) =>
  <Ionicons name={focused ? on : off} size={size - 2} color={color as string} />;

export default function TabsLayout() {
  const c = useTheme();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.muted,
      tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      sceneStyle: { backgroundColor: c.bg },
    }}>
      <Tabs.Screen name="index" options={{ title: t('tab.home'), tabBarIcon: icon('wallet', 'wallet-outline') }} />
      <Tabs.Screen name="months" options={{ title: t('tab.months'), tabBarIcon: icon('bar-chart', 'bar-chart-outline') }} />
      <Tabs.Screen name="plan" options={{ title: t('tab.plan'), tabBarIcon: icon('git-branch', 'git-branch-outline') }} />
      <Tabs.Screen name="items" options={{ title: t('tab.items'), tabBarIcon: icon('list', 'list-outline') }} />
      <Tabs.Screen name="tax" options={{ title: t('tab.tax'), tabBarIcon: icon('receipt', 'receipt-outline') }} />
    </Tabs>
  );
}
