import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTaxInput } from '../src/state/useTaxInput';

export default function RootLayout() {
  const load = useTaxInput((s) => s.load);
  const loaded = useTaxInput((s) => s.loaded);
  const hasProfile = useTaxInput((s) => s.profile !== null);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (loaded && !hasProfile) router.replace('/onboarding'); }, [loaded, hasProfile]);

  if (!loaded) return null;
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="income-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="expense-form" options={{ presentation: 'modal' }} />
        <Stack.Screen name="quick-add" options={{ presentation: 'modal' }} />
        <Stack.Screen name="import-csv" options={{ presentation: 'modal' }} />
        <Stack.Screen name="month-actual" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
