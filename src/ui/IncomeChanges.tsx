import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { effectiveIncome, insertChange, resolveIncomeFull } from '../domain/changes';
import { todayIso } from '../domain/dates';
import { incomeInMonth } from '../domain/incomeMonth';
import { fmt, type Cents } from '../domain/money';
import { addMonths } from '../domain/months';
import { getParams } from '../domain/params';
import type { IncomeChange, IncomeSource, Profile } from '../domain/types';
import { t } from '../i18n';
import { MonthField, monthLabel } from './budgetUi';
import { Banner, Button, Chips, Collapsible, FieldLabel, InfoButton, MoneyField, NumberField, Row, Txt } from './kit';
import { space, useTheme } from './theme';

export function changeText(ch: IncomeChange): string {
  const parts: string[] = [];
  if (ch.entry) {
    parts.push(`${fmt(ch.entry.amountCents)}${ch.entry.period === 'monthly' ? t('common.perMonth') : t('common.perYear')} ${
      ch.entry.basis === 'gross' ? t('amt.basis.gross').toLowerCase() : 'net'}`);
  }
  if (ch.hourlyRateCents !== undefined) parts.push(`${fmt(ch.hourlyRateCents)}/saat`);
  if (ch.weeklyHours !== undefined) parts.push(t('chg.hours', { h: ch.weeklyHours }));
  return parts.join(' · ');
}

/** Kayıtlı bir gelirin zam/değişiklik listesi ve yeni değişiklik ekleme. */
export function IncomeChanges({ inc, profile, value, onChange }: {
  inc: IncomeSource; profile: Profile; value: IncomeChange[]; onChange: (v: IncomeChange[]) => void;
}) {
  const c = useTheme();
  const today = todayIso().slice(0, 7);
  const [from, setFrom] = useState(addMonths(today, 1));
  const cur = effectiveIncome({ ...inc, changes: value }, from);
  const hourly = cur.hourlyRateCents !== undefined;
  const isBiz = inc.kind === 'business';
  const [basis, setBasis] = useState<'gross' | 'net'>(cur.entry?.basis ?? 'gross');
  const [amount, setAmount] = useState<Cents | undefined>();
  const [rate, setRate] = useState<Cents | undefined>(cur.hourlyRateCents);
  const [hours, setHours] = useState<number>(cur.weeklyHours ?? 20);

  const draft: IncomeChange | null = hourly
    ? (rate && rate > 0 ? { from, hourlyRateCents: rate, weeklyHours: hours } : null)
    : (amount && amount > 0 ? { from, entry: { basis: isBiz ? 'gross' : basis, period: 'monthly', amountCents: amount } } : null);

  const preview = useMemo(() => {
    if (!draft) return null;
    const p = getParams(Number(from.slice(0, 4))).params;
    const withNew = resolveIncomeFull({ ...inc, changes: insertChange(value, draft) }, profile, getParams(profile.taxYear).params);
    const before = incomeInMonth({ ...inc, changes: value }, from, profile, p);
    const after = incomeInMonth(withNew, from, profile, p);
    return after ? { after: after.netCents, before: before?.netCents } : null;
  }, [draft, from, inc, value, profile]);

  const add = () => {
    if (!draft) return;
    onChange(insertChange(value, draft));
    setAmount(undefined);
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Txt variant="label">{t('chg.title')}</Txt>
        <InfoButton title={t('chg.title')} text={t('chg.info')} />
      </View>
      {value.length === 0 ? <Txt variant="muted">{t('chg.none')}</Txt> : null}
      {value.map((ch) => (
        <Row key={ch.from} left={t('chg.row', { from: monthLabel(ch.from), amount: changeText(ch) })}
          right={<Pressable onPress={() => onChange(value.filter((x) => x.from !== ch.from))} hitSlop={10}
            accessibilityLabel={t('common.delete')}><Txt color={c.bad}>✕</Txt></Pressable>} />
      ))}
      <Collapsible title={t('chg.add')}>
        <MonthField label={t('chg.from')} value={from} onChange={setFrom} />
        {hourly ? (
          <View style={{ gap: space.md }}>
            <MoneyField label={t('plan.newRate')} cents={rate} onChange={setRate} />
            <NumberField label={t('plan.newHours')} value={hours} onChange={setHours} suffix="saat" decimals={1} />
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            {!isBiz ? (
              <>
                <FieldLabel label={t('plan.basis')} />
                <Chips options={[{ value: 'gross' as const, label: t('amt.basis.gross') }, { value: 'net' as const, label: t('amt.basis.net') }]}
                  value={basis} onChange={setBasis} />
              </>
            ) : null}
            <MoneyField key={`chg-${value.length}`} label={isBiz ? t('inc.revenue.monthly') : basis === 'gross' ? t('plan.newGross') : t('plan.newNet')}
              cents={amount} onChange={setAmount} />
          </View>
        )}
        {preview ? <Banner tone="info" text={t('plan.preview', { month: monthLabel(from), amount: fmt(preview.after),
          now: preview.before !== undefined ? fmt(preview.before) : '—' })} /> : null}
        <Button variant="ghost" title={t('common.add')} onPress={add} disabled={!draft} />
      </Collapsible>
    </View>
  );
}
