import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { isIsoDate } from '../domain/dates';
import { fmtRound, type Cents } from '../domain/money';
import { withResolved } from '../domain/netGross';
import { getParams } from '../domain/params';
import type { IncomeKind, IncomeSource, KnownDeductions, WorkPattern } from '../domain/types';
import { t } from '../i18n';
import type { TrKey } from '../i18n/tr';
import { newId } from '../db/id';
import type { Profile } from '../domain/types';
import { AmountFields, type AmountState } from './AmountFields';
import { Banner, Button, Chips, Collapsible, DateField, Field, FieldLabel, MoneyField, NumberField, ToggleRow, Txt } from './kit';
import { space } from './theme';

const KINDS: IncomeKind[] = ['employment', 'werkstudent', 'minijob', 'business', 'ug_salary', 'ug_dividend'];
const DAYS = [0, 1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }));

const defaultAmount = (kind: IncomeKind): AmountState => {
  switch (kind) {
    case 'minijob': return { basis: 'gross', period: 'monthly', amountCents: undefined };
    case 'business': return { basis: 'gross', period: 'monthly', amountCents: undefined };
    case 'ug_dividend': return { basis: 'gross', period: 'yearly', amountCents: undefined };
    default: return { basis: 'net', period: 'monthly', amountCents: undefined };
  }
};

const startLabel = (kind: IncomeKind) =>
  kind === 'business' ? t('inc.start.business') : kind === 'minijob' ? t('inc.start.minijob')
    : kind === 'ug_salary' ? t('inc.start.ug') : t('inc.start.employment');

function initialAmount(i: IncomeSource): AmountState {
  if (i.entry) return { ...i.entry };
  if (i.kind === 'business' && i.business) return { basis: 'gross', period: 'yearly', amountCents: i.business.expectedRevenueYearlyCents };
  if (i.kind === 'ug_dividend') return { basis: 'gross', period: 'yearly', amountCents: i.grossYearlyCents };
  return { basis: 'gross', period: 'monthly', amountCents: i.grossMonthlyCents };
}

export function IncomeForm({ initial, profile, onSave, onCancel }: {
  initial?: IncomeSource; profile: Profile; onSave: (i: IncomeSource) => void; onCancel?: () => void;
}) {
  const year = profile.taxYear;
  const { params } = getParams(year);

  const [kind, setKind] = useState<IncomeKind>(initial?.kind ?? 'employment');
  const [amount, setAmount] = useState<AmountState>(initial ? initialAmount(initial) : defaultAmount('employment'));
  const [label, setLabel] = useState(initial?.label ?? '');
  const [start, setStart] = useState(initial?.startDate ?? `${year}-01-01`);
  const [end, setEnd] = useState(initial?.endDate ?? '');
  const [kvPv, setKvPv] = useState<Cents | undefined>(initial?.deductions?.kvPvMonthlyCents);
  const [rvAv, setRvAv] = useState<Cents | undefined>(initial?.deductions?.rvAvMonthlyCents);
  const [tax, setTax] = useState<Cents | undefined>(initial?.deductions?.taxMonthlyCents);
  const [home, setHome] = useState(initial?.workPattern?.homeDaysPerWeek ?? 0);
  const [office, setOffice] = useState(initial?.workPattern?.officeDaysPerWeek ?? 5);
  const [km, setKm] = useState(initial?.workPattern?.commuteKm ?? 0);
  const [weeks, setWeeks] = useState(initial?.workPattern?.weeksPerYear ?? 46);
  const [hours, setHours] = useState(initial?.weeklyHours ?? 20);
  const [bizType, setBizType] = useState<'gewerbe' | 'freiberuf'>(initial?.business?.type ?? 'gewerbe');
  const [hebesatz, setHebesatz] = useState(initial?.business?.hebesatzPct ?? 400);
  const [prevRev, setPrevRev] = useState<Cents | undefined>(initial?.business?.previousYearRevenueCents);
  const [klein, setKlein] = useState(initial?.business?.kleinunternehmer ?? false);
  const [ugInsured, setUgInsured] = useState(initial?.ugSalarySocialInsured ?? false);

  const changeKind = (k: IncomeKind) => { setKind(k); setAmount(defaultAmount(k)); };

  const isEmployee = kind === 'employment' || kind === 'werkstudent' || kind === 'ug_salary';
  const hasPattern = kind === 'employment' || kind === 'werkstudent';
  const known: KnownDeductions | undefined = useMemo(() => {
    if (!isEmployee) return undefined;
    if (kvPv === undefined && rvAv === undefined && tax === undefined) return undefined;
    return { kvPvMonthlyCents: kvPv, rvAvMonthlyCents: rvAv, taxMonthlyCents: tax };
  }, [isEmployee, kvPv, rvAv, tax]);

  const needsDates = kind !== 'ug_dividend';
  const startOk = !needsDates || isIsoDate(start);
  const endOk = end === '' || isIsoDate(end);
  const valid = amount.amountCents !== undefined && amount.amountCents > 0 && startOk && endOk && !!profile.state;

  const save = () => {
    if (!valid || amount.amountCents === undefined) return;
    const base: IncomeSource = {
      id: initial?.id ?? newId(), kind, label: label.trim() || t(`inc.kind.${kind}` as TrKey),
      startDate: needsDates ? start : `${year}-01-01`, endDate: needsDates && end !== '' ? end : undefined,
      entry: { basis: amount.basis, period: amount.period, amountCents: amount.amountCents },
    };
    if (kind === 'business') {
      const yearly = amount.period === 'monthly' ? amount.amountCents * 12 : amount.amountCents;
      base.business = { type: bizType, expectedRevenueYearlyCents: yearly, hebesatzPct: hebesatz,
        kleinunternehmer: klein, previousYearRevenueCents: prevRev ?? 0 };
      onSave(base);
      return;
    }
    if (isEmployee) base.deductions = known;
    if (kind === 'ug_salary') base.ugSalarySocialInsured = ugInsured;
    if (kind === 'werkstudent') base.weeklyHours = hours;
    if (hasPattern) {
      const wp: WorkPattern = { officeDaysPerWeek: office, homeDaysPerWeek: home, commuteKm: km, weeksPerYear: weeks };
      base.workPattern = wp;
    }
    onSave(withResolved(base, profile, params));
  };

  const revenueLabel = amount.period === 'monthly' ? t('inc.revenue.monthly') : t('inc.revenue.yearly');
  const minijobLimit = fmtRound(Math.round(params.social.minijobLimitMonthly * 100));
  const overMinijob = kind === 'minijob' && amount.amountCents !== undefined &&
    (amount.period === 'monthly' ? amount.amountCents : amount.amountCents / 12) > params.social.minijobLimitMonthly * 100;

  return (
    <View style={{ gap: space.md }}>
      {!initial ? (
        <Chips options={KINDS.map((k) => ({ value: k, label: t(`inc.kind.${k}` as TrKey) }))} value={kind} onChange={changeKind} />
      ) : null}

      {kind === 'business' ? (
        <View style={{ gap: space.md }}>
          <Chips options={[{ value: 'monthly' as const, label: t('amt.period.monthly') }, { value: 'yearly' as const, label: t('amt.period.yearly') }]}
            value={amount.period} onChange={(period) => setAmount({ ...amount, period,
              amountCents: amount.amountCents === undefined ? undefined : period === 'yearly' ? amount.amountCents * 12 : Math.round(amount.amountCents / 12) })} />
          <MoneyField key={amount.period} label={revenueLabel} cents={amount.amountCents} info={t('inc.revenueNote')}
            onChange={(a) => setAmount({ ...amount, amountCents: a })} />
          <FieldLabel label={t('inc.bizType')} info={t('inc.bizTypeInfo')} />
          <Chips options={[{ value: 'gewerbe' as const, label: t('inc.gewerbe') }, { value: 'freiberuf' as const, label: t('inc.freiberuf') }]}
            value={bizType} onChange={setBizType} />
          <ToggleRow label={t('inc.klein')} value={klein} onChange={setKlein} info={t('inc.kleinInfo')} />
        </View>
      ) : kind === 'minijob' ? (
        <View style={{ gap: space.md }}>
          <MoneyField label={t('inc.minijobAmount')} cents={amount.amountCents} onChange={(a) => setAmount({ ...amount, amountCents: a })} />
          {overMinijob ? <Banner text={t('inc.minijobWarn', { limit: minijobLimit })} /> : null}
        </View>
      ) : (
        <AmountFields kind={kind} profile={profile} value={amount} onChange={setAmount} known={known} ugInsured={ugInsured}
          labelOverride={kind === 'ug_dividend' ? t('inc.dividend.amount') : undefined} />
      )}

      {needsDates ? <DateField label={startLabel(kind)} value={start} onChange={setStart} hint={startOk ? undefined : t('inc.dateBad')} /> : null}

      {kind === 'werkstudent' ? (
        <NumberField label={t('inc.hours')} value={hours} onChange={setHours} info={t('inc.hoursInfo')} suffix="saat" decimals={1} />
      ) : null}
      {kind === 'werkstudent' && hours > 20 ? <Banner text={t('inc.hoursWarn')} /> : null}

      {kind === 'ug_salary' ? <ToggleRow label={t('inc.ugInsured')} value={ugInsured} onChange={setUgInsured} info={t('inc.ugInsuredInfo')} /> : null}

      {hasPattern ? (
        <View style={{ gap: space.sm }}>
          <FieldLabel label={t('inc.pattern.home')} info={t('inc.pattern.info')} />
          <Chips options={DAYS} value={home} onChange={setHome} />
          <FieldLabel label={t('inc.pattern.office')} />
          <Chips options={DAYS} value={office} onChange={setOffice} />
          <Txt variant="muted">{t('inc.pattern.summary', { home: Math.round(home * weeks), office: Math.round(office * weeks) })}</Txt>
        </View>
      ) : null}

      <Collapsible title={t('extra.show')}>
        <Txt variant="muted">{t('inc.extraHint')}</Txt>
        {hasPattern ? (
          <View style={{ gap: space.md }}>
            <NumberField label={t('inc.pattern.km')} value={km} onChange={setKm} info={t('inc.pattern.kmInfo')} suffix="km" />
            <NumberField label={t('inc.pattern.weeks')} value={weeks} onChange={setWeeks} info={t('inc.pattern.weeksInfo')} decimals={0} />
          </View>
        ) : null}
        {isEmployee ? (
          <View style={{ gap: space.md }}>
            <Txt variant="label">{t('inc.known.title')}</Txt>
            {kind !== 'werkstudent' ? (
              <MoneyField label={t('inc.known.kvpv')} info={t('inc.known.kvpvInfo')} cents={kvPv} onChange={setKvPv} />
            ) : null}
            <MoneyField label={kind === 'werkstudent' ? t('inc.known.rv') : t('inc.known.rvav')} info={t('inc.known.rvavInfo')} cents={rvAv} onChange={setRvAv} />
            <MoneyField label={t('inc.known.tax')} info={t('inc.known.taxInfo')} cents={tax} onChange={setTax} />
          </View>
        ) : null}
        {kind === 'business' ? (
          <View style={{ gap: space.md }}>
            {bizType === 'gewerbe' ? <NumberField label={t('inc.hebesatz')} value={hebesatz} onChange={setHebesatz} info={t('inc.hebesatzInfo')} suffix="%" decimals={0} /> : null}
            <MoneyField label={t('inc.prevRevenue')} cents={prevRev} onChange={setPrevRev} />
          </View>
        ) : null}
        {needsDates ? <DateField label={t('inc.endLabel')} value={end} onChange={setEnd} optional hint={endOk ? undefined : t('inc.dateBad')} /> : null}
        <Field label={t('inc.labelOptional')} value={label} onChangeText={setLabel} placeholder={t('inc.labelPlaceholder')} />
      </Collapsible>

      <Button title={t('common.save')} onPress={save} disabled={!valid} />
      {onCancel ? <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} /> : null}
    </View>
  );
}
