import { useState } from 'react';
import { View } from 'react-native';
import { isIsoDate } from '../domain/dates';
import type { Cents } from '../domain/money';
import type { IncomeKind, IncomeSource } from '../domain/types';
import { t } from '../i18n';
import type { TrKey } from '../i18n/tr';
import { newId } from '../db/id';
import { Button, Chips, Field, FieldLabel, MoneyField, NumberField, ToggleRow, Txt } from './kit';
import { space } from './theme';

const KINDS: IncomeKind[] = ['employment', 'werkstudent', 'minijob', 'business', 'ug_salary', 'ug_dividend'];
const WITHHOLDING_KINDS: IncomeKind[] = ['employment', 'werkstudent', 'ug_salary'];

export function IncomeForm({ initial, taxYear, onSave, onCancel }: {
  initial?: IncomeSource; taxYear: number; onSave: (i: IncomeSource) => void; onCancel?: () => void;
}) {
  const [kind, setKind] = useState<IncomeKind>(initial?.kind ?? 'employment');
  const [label, setLabel] = useState(initial?.label ?? '');
  const [amount, setAmount] = useState<Cents | undefined>(
    initial ? (initial.grossMonthlyCents ?? initial.grossYearlyCents ?? initial.business?.expectedRevenueYearlyCents) : undefined);
  const [start, setStart] = useState(initial?.startDate ?? `${taxYear}-01-01`);
  const [end, setEnd] = useState(initial?.endDate ?? '');
  const [withheld, setWithheld] = useState<Cents | undefined>(initial?.withheldLohnsteuerYTDCents);
  const [bizType, setBizType] = useState<'gewerbe' | 'freiberuf'>(initial?.business?.type ?? 'gewerbe');
  const [hebesatz, setHebesatz] = useState(initial?.business?.hebesatzPct ?? 400);
  const [prevRev, setPrevRev] = useState<Cents | undefined>(initial?.business?.previousYearRevenueCents ?? 0);
  const [klein, setKlein] = useState(initial?.business?.kleinunternehmer ?? false);
  const [ugInsured, setUgInsured] = useState(initial?.ugSalarySocialInsured ?? false);

  const startOk = isIsoDate(start);
  const endOk = end === '' || isIsoDate(end);
  const valid = amount !== undefined && startOk && endOk;

  const save = () => {
    if (!valid || amount === undefined) return;
    const base: IncomeSource = {
      id: initial?.id ?? newId(), kind, label: label.trim() || t(`inc.kind.${kind}` as TrKey),
      startDate: start, endDate: end === '' ? undefined : end,
    };
    if (kind === 'business') {
      base.business = { type: bizType, expectedRevenueYearlyCents: amount, hebesatzPct: hebesatz,
        kleinunternehmer: klein, previousYearRevenueCents: prevRev ?? 0 };
    } else if (kind === 'ug_dividend') {
      base.grossYearlyCents = amount;
    } else {
      base.grossMonthlyCents = amount;
      if (WITHHOLDING_KINDS.includes(kind)) base.withheldLohnsteuerYTDCents = withheld;
      if (kind === 'ug_salary') base.ugSalarySocialInsured = ugInsured;
    }
    onSave(base);
  };

  const amountLabel = kind === 'business' ? t('inc.revenueYear') : kind === 'ug_dividend' ? t('inc.grossMonthlyDividend') : t('inc.grossMonthly');

  return (
    <View style={{ gap: space.md }}>
      <Chips options={KINDS.map((k) => ({ value: k, label: t(`inc.kind.${k}` as TrKey) }))} value={kind} onChange={setKind} />
      <Field label={t('inc.label')} value={label} onChangeText={setLabel} placeholder={t('inc.labelPlaceholder')} />
      <MoneyField label={amountLabel} cents={amount} onChange={setAmount} info={kind === 'business' ? t('inc.revenueInfo') : undefined} />
      <Field label={t('inc.start')} value={start} onChangeText={setStart} keyboardType="numbers-and-punctuation" hint={startOk ? undefined : t('inc.dateBad')} />
      <Field label={t('inc.end')} value={end} onChangeText={setEnd} keyboardType="numbers-and-punctuation" hint={endOk ? undefined : t('inc.dateBad')} />
      {WITHHOLDING_KINDS.includes(kind) ? (
        <MoneyField label={t('inc.withheld')} cents={withheld} onChange={setWithheld} info={t('inc.withheldInfo')} />
      ) : null}
      {kind === 'ug_salary' ? <ToggleRow label={t('inc.ugInsured')} value={ugInsured} onChange={setUgInsured} info={t('inc.ugInsuredInfo')} /> : null}
      {kind === 'business' ? (
        <View style={{ gap: space.md }}>
          <FieldLabel label={t('inc.bizType')} info={t('inc.bizTypeInfo')} />
          <Chips options={[{ value: 'gewerbe' as const, label: t('inc.gewerbe') }, { value: 'freiberuf' as const, label: t('inc.freiberuf') }]}
            value={bizType} onChange={setBizType} />
          {bizType === 'gewerbe' ? <NumberField label={t('inc.hebesatz')} value={hebesatz} onChange={setHebesatz} info={t('inc.hebesatzInfo')} /> : null}
          <MoneyField label={t('inc.prevRevenue')} cents={prevRev} onChange={setPrevRev} />
          <ToggleRow label={t('inc.klein')} value={klein} onChange={setKlein} info={t('inc.kleinInfo')} />
        </View>
      ) : null}
      <Button title={t('common.save')} onPress={save} disabled={!valid} />
      {onCancel ? <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} /> : null}
      {!valid && amount === undefined ? <Txt variant="muted">{amountLabel}</Txt> : null}
    </View>
  );
}
