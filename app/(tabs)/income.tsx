import { router } from 'expo-router';
import { Button, Card, MoneyText, Row, Screen, Txt } from '../../src/ui/kit';
import { t } from '../../src/i18n';
import type { TrKey } from '../../src/i18n/tr';
import { fmt } from '../../src/domain/money';
import { incomeYearly } from '../../src/domain/annualize';
import { useTaxInput } from '../../src/state/useTaxInput';

export default function Income() {
  const incomes = useTaxInput((s) => s.incomes);
  const year = useTaxInput((s) => s.profile?.taxYear ?? new Date().getFullYear());
  return (
    <Screen>
      <Txt variant="title">{t('tab.income')}</Txt>
      {incomes.length === 0 ? <Txt variant="muted">{t('inc.none')}</Txt> : null}
      {incomes.map((i) => (
        <Card key={i.id} onPress={() => router.push({ pathname: '/income-form', params: { id: i.id } })}>
          <Txt variant="h2">{i.label}</Txt>
          <Row left={t(`inc.kind.${i.kind}` as TrKey)} right={fmt(incomeYearly(i, year)) + t('common.perYear')} muted />
          {i.grossMonthlyCents ? <MoneyText cents={i.grossMonthlyCents} size={20} /> : null}
        </Card>
      ))}
      <Button title={t('wiz.s4.add')} onPress={() => router.push('/income-form')} />
    </Screen>
  );
}
