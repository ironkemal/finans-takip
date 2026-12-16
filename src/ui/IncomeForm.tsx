import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { isIsoDate } from '../domain/dates';
import { fmtRound, type Cents } from '../domain/money';
import { ctxFor, hourlyToMonthlyCents, referenceMonth } from '../domain/netGross';
import { isEmployeeKind, payLagOf, resolveIncomeFull } from '../domain/changes';
import { IncomeChanges } from './IncomeChanges';
import { todayIso } from '../domain/dates';
import { getParams } from '../domain/params';
import type { IncomeChange, IncomeKind, IncomeSource, KnownDeductions, Owner, WorkPattern } from '../domain/types';
import { t } from '../i18n';
import type { TrKey } from '../i18n/tr';
import { newId } from '../db/id';
import type { Profile } from '../domain/types';
import { AmountFields, breakdownText, type AmountState } from './AmountFields';
import { estimateNetMonthly } from '../domain/netGross';
import { Banner, Button, Chips, Collapsible, DateField, Field, FieldLabel, MoneyField, NumberField, ToggleRow, Txt } from './kit';
import { space } from './theme';

const KINDS: IncomeKind[] = ['employment', 'werkstudent', 'minijob', 'business', 'ug_salary', 'ug_dividend', 'benefit', 'other'];
const DAYS = [0, 1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }));

const defaultAmount = (kind: IncomeKind): AmountState => {
  switch (kind) {
    case 'minijob': return { basis: 'gross', period: 'monthly', amountCents: undefined };
    case 'business': return { basis: 'gross', period: 'monthly', amountCents: undefined };
    case 'ug_dividend': return { basis: 'gross', period: 'yearly', amountCents: undefined };
    case 'benefit': case 'other': return { basis: 'net', period: 'monthly', amountCents: undefined };
    default: return { basis: 'net', period: 'monthly', amountCents: undefined };
  }
};

const startLabel = (kind: IncomeKind) =>
  kind === 'business' ? t('inc.start.business') : kind === 'minijob' ? t('inc.start.minijob')
    : kind === 'ug_salary' ? t('inc.start.ug') : kind === 'benefit' ? t('inc.start.benefit') : t('inc.start.employment');

function initialAmount(i: IncomeSource): AmountState {
  if (i.entry) return { ...i.entry };
  if (i.kind === 'business' && i.business) return { basis: 'gross', period: 'yearly', amountCents: i.business.expectedRevenueYearlyCents };
  if (i.kind === 'ug_dividend') return { basis: 'gross', period: 'yearly', amountCents: i.grossYearlyCents };
  return { basis: 'gross', period: 'monthly', amountCents: i.grossMonthlyCents };
}

export function IncomeForm({ initial, profile, owner: ownerProp, onSave, onCancel }: {
  initial?: IncomeSource; profile: Profile; owner?: Owner; onSave: (i: IncomeSource) => void; onCancel?: () => void;
}) {
  const year = profile.taxYear;
  const { params } = getParams(year);
  const [owner, setOwner] = useState<Owner>(initial?.owner ?? ownerProp ?? 'self');
  const [secondary, setSecondary] = useState(initial?.secondaryJob ?? false);
  const [rvExempt, setRvExempt] = useState(initial?.minijobRvExempt ?? false);
  const [hourly, setHourly] = useState(initial?.hourlyRateCents !== undefined);
  const [rate, setRate] = useState<Cents | undefined>(initial?.hourlyRateCents);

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
  const [payLag, setPayLag] = useState<0 | 1 | undefined>(initial?.payLag);
  const [changes, setChanges] = useState<IncomeChange[]>(initial?.changes ?? []);

  const changeKind = (k: IncomeKind) => { setKind(k); setAmount(defaultAmount(k)); };

  const isEmployee = kind === 'employment' || kind === 'werkstudent' || kind === 'ug_salary';
  const hasPattern = kind === 'employment' || kind === 'werkstudent';
  const known: KnownDeductions | undefined = useMemo(() => {
    if (!isEmployee) return undefined;
    if (kvPv === undefined && rvAv === undefined && tax === undefined) return undefined;
    return { kvPvMonthlyCents: kvPv, rvAvMonthlyCents: rvAv, taxMonthlyCents: tax };
  }, [isEmployee, kvPv, rvAv, tax]);

  const ctx = useMemo(() => ctxFor(profile, params, referenceMonth({ startDate: start, endDate: end || undefined }, year, todayIso().slice(0, 7)),
    { owner, secondaryJob: secondary, deductions: known, ugSalarySocialInsured: ugInsured, minijobRvExempt: rvExempt }),
  [profile, params, start, end, year, owner, secondary, known, ugInsured, rvExempt]);

  const canHourly = kind === 'werkstudent' || kind === 'employment' || kind === 'minijob';
  const useHourly = canHourly && hourly;
  const hourlyGross = useHourly && rate !== undefined && rate > 0 && hours > 0 ? hourlyToMonthlyCents(rate, hours) : undefined;
  const hourlyEst = useMemo(() => (hourlyGross ? estimateNetMonthly(hourlyGross / 100, kind, ctx) : null), [hourlyGross, kind, ctx]);

  const needsDates = kind !== 'ug_dividend';
  const showLag = isEmployeeKind(kind) || kind === 'benefit';
  const lagValue = payLag ?? payLagOf({ kind });
  const startOk = !needsDates || isIsoDate(start);
  const endOk = end === '' || isIsoDate(end);
  const amountOk = useHourly ? hourlyGross !== undefined : amount.amountCents !== undefined && amount.amountCents > 0;
  const valid = amountOk && startOk && endOk && !!profile.state;

  const save = () => {
    if (!valid) return;
    const base: IncomeSource = {
      id: initial?.id ?? newId(), kind, label: label.trim() || t(`inc.kind.${kind}` as TrKey), owner,
      startDate: needsDates ? start : `${year}-01-01`, endDate: needsDates && end !== '' ? end : undefined,
      payLag: showLag && payLag !== undefined ? payLag : undefined,
      changes: changes.length ? changes : undefined,
    };
    if (useHourly) {
      base.hourlyRateCents = rate;
      base.weeklyHours = hours;
    } else if (amount.amountCents !== undefined) {
      base.entry = { basis: amount.basis, period: amount.period, amountCents: amount.amountCents };
    }
    if (kind === 'employment') base.secondaryJob = secondary || undefined;
    if (kind === 'minijob') base.minijobRvExempt = rvExempt || undefined;
    if (kind === 'business' && amount.amountCents !== undefined) {
      const yearly = amount.period === 'monthly' ? amount.amountCents * 12 : amount.amountCents;
      base.business = { type: bizType, expectedRevenueYearlyCents: yearly, hebesatzPct: hebesatz,
        kleinunternehmer: klein, previousYearRevenueCents: prevRev ?? 0 };
      onSave(resolveIncomeFull(base, profile, params, todayIso().slice(0, 7)));
      return;
    }
    if (isEmployee) base.deductions = known;
    if (kind === 'ug_salary') base.ugSalarySocialInsured = ugInsured;
    if (kind === 'werkstudent') base.weeklyHours = hours;
    if (hasPattern) {
      const wp: WorkPattern = { officeDaysPerWeek: office, homeDaysPerWeek: home, commuteKm: km, weeksPerYear: weeks };
      base.workPattern = wp;
    }
    onSave(resolveIncomeFull(base, profile, params, todayIso().slice(0, 7)));
  };

  const revenueLabel = amount.period === 'monthly' ? t('inc.revenue.monthly') : t('inc.revenue.yearly');
  const minijobLimit = fmtRound(Math.round(params.social.minijobLimitMonthly * 100));
  const overMinijob = kind === 'minijob' && amount.amountCents !== undefined &&
    (amount.period === 'monthly' ? amount.amountCents : amount.amountCents / 12) > params.social.minijobLimitMonthly * 100;

  return (
    <View style={{ gap: space.md }}>
      {profile.partner && !initial ? (
        <View style={{ gap: space.sm }}>
          <FieldLabel label={t('inc.owner')} />
          <Chips options={[{ value: 'self' as const, label: t('items.mine') }, { value: 'partner' as const, label: t('items.partner') }]}
            value={owner} onChange={setOwner} />
        </View>
      ) : null}
      {!initial ? (
        <Chips options={KINDS.map((k) => ({ value: k, label: t(`inc.kind.${k}` as TrKey) }))} value={kind} onChange={changeKind} />
      ) : null}
      {kind === 'benefit' ? <Banner tone="info" text={t('inc.benefitInfo')} /> : null}
      {kind === 'other' ? <Banner tone="info" text={t('inc.otherInfo')} /> : null}
      {canHourly ? (
        <View style={{ gap: space.sm }}>
          <FieldLabel label={t('inc.payMode')} info={t('inc.hourlyInfo')} />
          <Chips options={[{ value: 'fixed' as const, label: t('inc.payMode.fixed') }, { value: 'hourly' as const, label: t('inc.payMode.hourly') }]}
            value={hourly ? 'hourly' : 'fixed'} onChange={(v) => setHourly(v === 'hourly')} />
        </View>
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
      ) : useHourly ? (
        <View style={{ gap: space.md }}>
          <MoneyField label={t('inc.hourlyRate')} cents={rate} onChange={setRate} />
          <NumberField label={t('inc.hourlyHours')} value={hours} onChange={setHours} suffix="saat" decimals={1} />
          {hourlyEst ? <Banner tone="info" text={breakdownText(hourlyEst, kind)} /> : null}
        </View>
      ) : kind === 'minijob' ? (
        <View style={{ gap: space.md }}>
          <MoneyField label={t('inc.minijobAmount')} cents={amount.amountCents} onChange={(a) => setAmount({ ...amount, amountCents: a })} />
          {overMinijob ? <Banner text={t('inc.minijobWarn', { limit: minijobLimit })} /> : null}
        </View>
      ) : (
        <AmountFields kind={kind} ctx={ctx} value={amount} onChange={setAmount}
          showBasis={kind !== 'benefit' && kind !== 'other'}
          labelOverride={kind === 'ug_dividend' ? t('inc.dividend.amount') : kind === 'benefit' || kind === 'other' ? t('amt.label.net.monthly') : undefined} />
      )}

      {needsDates ? <DateField label={startLabel(kind)} value={start} onChange={setStart} hint={startOk ? undefined : t('inc.dateBad')} /> : null}
      {showLag ? (
        <View style={{ gap: space.sm }}>
          <FieldLabel label={t('inc.payLag')} info={t('inc.payLagInfo')} />
          <Chips options={[{ value: 1 as const, label: t('inc.payLag.1') }, { value: 0 as const, label: t('inc.payLag.0') }]}
            value={lagValue} onChange={setPayLag} />
        </View>
      ) : null}

      {kind === 'werkstudent' && !useHourly ? (
        <NumberField label={t('inc.hours')} value={hours} onChange={setHours} info={t('inc.hoursInfo')} suffix="saat" decimals={1} />
      ) : null}
      {kind === 'minijob' ? <ToggleRow label={t('inc.minijobRvExempt')} value={rvExempt} onChange={setRvExempt} info={t('inc.minijobRvExemptInfo')} /> : null}
      {kind === 'employment' ? <ToggleRow label={t('inc.secondary')} value={secondary} onChange={setSecondary} info={t('inc.secondaryInfo')} /> : null}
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

      {initial && kind !== 'ug_dividend' ? (
        <IncomeChanges inc={{ ...initial, kind, owner }} profile={profile} value={changes} onChange={setChanges} />
      ) : null}

      <Button title={t('common.save')} onPress={save} disabled={!valid} />
      {onCancel ? <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} /> : null}
    </View>
  );
}
