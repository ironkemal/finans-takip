import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';
import { t } from '../src/i18n';
import { useTaxInput } from '../src/state/useTaxInput';
import { IncomeForm } from '../src/ui/IncomeForm';
import { Button, Screen, Txt } from '../src/ui/kit';

export default function IncomeFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const incomes = useTaxInput((s) => s.incomes);
  const year = useTaxInput((s) => s.profile?.taxYear ?? new Date().getFullYear());
  const upsert = useTaxInput((s) => s.upsertIncome);
  const del = useTaxInput((s) => s.deleteIncome);
  const initial = id ? incomes.find((i) => i.id === id) : undefined;

  const confirmDelete = () =>
    Alert.alert(t('common.confirmDelete'), initial?.label, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => { if (id) del(id); router.back(); } },
    ]);

  return (
    <Screen>
      <Txt variant="title">{initial ? t('inc.editTitle') : t('inc.new')}</Txt>
      <IncomeForm key={id ?? 'new'} initial={initial} taxYear={year}
        onSave={(i) => { upsert(i); router.back(); }} onCancel={() => router.back()} />
      {initial ? <Button variant="danger" title={t('common.delete')} onPress={confirmDelete} /> : null}
    </Screen>
  );
}
