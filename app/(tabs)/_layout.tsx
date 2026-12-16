import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { t } from '../../src/i18n';
import { useTheme } from '../../src/ui/theme';

const glyph = (g: string) => ({ color }: { color: unknown }) => <Text style={{ color: color as string, fontSize: 18 }}>{g}</Text>;

export default function TabsLayout() {
  const c = useTheme();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.muted,
      tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
    }}>
      <Tabs.Screen name="index" options={{ title: t('tab.home'), tabBarIcon: glyph('◐') }} />
      <Tabs.Screen name="months" options={{ title: t('tab.months'), tabBarIcon: glyph('▤') }} />
      <Tabs.Screen name="plan" options={{ title: t('tab.plan'), tabBarIcon: glyph('⇢') }} />
      <Tabs.Screen name="items" options={{ title: t('tab.items'), tabBarIcon: glyph('≡') }} />
      <Tabs.Screen name="tax" options={{ title: t('tab.tax'), tabBarIcon: glyph('%') }} />
    </Tabs>
  );
}
