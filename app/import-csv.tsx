import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { newId } from '../src/db/id';
import { lastDayOf, resolveIncomeFull } from '../src/domain/changes';
import { actualMonths, detectHealthContribution, detectIncomes, paysOwnInsurance, type IncomeCandidate } from '../src/domain/csv/income';
import { planImport } from '../src/domain/csv/plan';
import { candidateToExpense, defaultSelected, detectRecurring, type RecurringCandidate } from '../src/domain/csv/recurring';
import { decodeCsvBytes, parseSparkasseRows, suggestAccountHolder, type BankRow } from '../src/domain/csv/sparkasse';
import { formatDateDe, todayIso } from '../src/domain/dates';
import { fmt } from '../src/domain/money';
import { getParams } from '../src/domain/params';
import type { IncomeKind, IncomeSource, MonthActual, RecurringExpense } from '../src/domain/types';
import { t } from '../src/i18n';
import type { TrKey } from '../src/i18n/tr';
import { useTaxInput } from '../src/state/useTaxInput';
import { monthLabel } from '../src/ui/budgetUi';
import { Banner, Button, Card, Chips, Field, Row, Screen, ToggleRow, Txt } from '../src/ui/kit';
import { categoryLabel } from '../src/ui/options';
import { space, useTheme } from '../src/ui/theme';

const SALARY_KINDS: IncomeKind[] = ['minijob', 'werkstudent', 'employment'];
/** Uygulamanın kendi eklediği sigorta satırına bağlanan ödemeler (harcamada ikinci kez sayılmaz). */
const OWN_INSURANCE = 'auto:ins:self';

/**
 * Sparkasse CSV: maaş/BAföG gelirlerini ay ay, düzenli ödemeleri zam geçmişiyle, kalan satırları kategorili
 * harcama olarak alır. Kendi hesapların arası transferler ve iadeler sayılmaz.
 */
export default function ImportCsv() {
  const [rows, setRows] = useState<BankRow[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const pick = async () => {
    setMessage(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled) return;
      const buf = await new File(res.assets[0].uri).arrayBuffer();
      const parsed = parseSparkasseRows(decodeCsvBytes(new Uint8Array(buf)));
      if (parsed.unknownHeaders) { setRows(null); setMessage(t('imp.unknown')); return; }
      setRows(parsed.rows);
    } catch {
      setRows(null);
      setMessage(t('imp.error'));
    }
  };

  return (
    <Screen>
      <Txt variant="title">{t('imp.title')}</Txt>
      <Txt variant="muted">{t('imp.help')}</Txt>
      <Banner tone="info" text={t('imp.pdfNote')} />
      <View style={{ gap: space.md }}>
        <Button title={t('imp.pick')} onPress={pick} />
        {message ? <Banner tone="info" text={message} /> : null}
        {rows && rows.length > 0 ? <ImportReview key={`${rows.length}:${rows[0].hash}`} rows={rows} onDone={(m) => { setRows(null); setMessage(m); }} /> : null}
        <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}

interface IncomeChoice { on: boolean; kind: IncomeKind; target: string }

export function ImportReview({ rows, onDone }: { rows: BankRow[]; onDone: (message: string) => void }) {
  const c = useTheme();
  const profile = useTaxInput((s) => s.profile);
  const incomes = useTaxInput((s) => s.incomes);
  const recurring = useTaxInput((s) => s.recurring);
  const saveProfile = useTaxInput((s) => s.saveProfile);
  const upsertIncome = useTaxInput((s) => s.upsertIncome);
  const upsertRecurring = useTaxInput((s) => s.upsertRecurring);
  const setActuals = useTaxInput((s) => s.setActuals);
  const syncImported = useTaxInput((s) => s.syncImported);

  const [holder, setHolder] = useState(() => profile?.accountHolder ?? suggestAccountHolder(rows) ?? '');
  const recCands = useMemo(() => detectRecurring(rows, recurring), [rows, recurring]);
  const kv = useMemo(() => detectHealthContribution(rows), [rows]);
  const incCands = useMemo(() => detectIncomes(rows, {
    holder, enrolled: profile?.student.enrolled, existing: incomes,
    minijobLimitCents: getParams(profile?.taxYear ?? Number(todayIso().slice(0, 4))).params.social.minijobLimitMonthly * 100,
  }), [rows, holder, profile, incomes]);

  const [recOff, setRecOff] = useState<Record<string, boolean>>({});
  const [incSel, setIncSel] = useState<Record<string, Partial<IncomeChoice>>>({});
  const [kvOn, setKvOn] = useState(true);
  const [alsoTx, setAlsoTx] = useState(true);

  const recOn = (x: RecurringCandidate) => recOff[x.key] ?? defaultSelected(x);
  const choice = (x: IncomeCandidate): IncomeChoice => ({ on: x.source !== 'person', kind: x.kind, target: x.existingId ?? 'new', ...incSel[x.key] });
  const patch = (k: string, p: Partial<IncomeChoice>) => setIncSel({ ...incSel, [k]: { ...incSel[k], ...p } });
  const kvApplied = !!kv && kvOn && !!profile;

  const { plan, newExpenses } = useMemo(() => {
    const links = new Map<string, string>();
    const added: RecurringExpense[] = [];
    for (const x of recCands) {
      const id = recOn(x) ? `new:${x.key}` : x.existingId;
      if (recOn(x)) added.push(candidateToExpense(x, id as string));
      if (id) for (const h of x.rowHashes) links.set(h, id);
    }
    if (kvApplied && kv) for (const h of kv.rowHashes) links.set(h, OWN_INSURANCE);
    return { newExpenses: added, plan: planImport(rows, { holder, incomes: incCands.filter((x) => choice(x).on), recurring: [...recurring, ...added], links }) };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, recCands, recOff, recurring, kvApplied, kv, holder, incCands, incSel]);

  const confirm = () => {
    if (profile) {
      const next = { ...profile, accountHolder: holder.trim() || undefined };
      if (kvApplied && kv) {
        if (!paysOwnInsurance(next.healthInsurance)) next.healthInsurance = next.student.enrolled ? 'student' : 'voluntary';
        next.insuranceMonthlyCents = kv.monthlyCents;
        next.insuranceSince = kv.since;
      }
      saveProfile(next);
    }
    let incAdded = 0;
    const actuals: MonthActual[] = [];
    for (const x of incCands) {
      const ch = choice(x);
      if (!ch.on) continue;
      let id = ch.target;
      if (id === 'new' || !incomes.some((i) => i.id === id)) {
        id = newId();
        const inc: IncomeSource = {
          id, kind: ch.kind, label: x.label, owner: 'self', startDate: x.startDate, endDate: x.endMonth ? lastDayOf(x.endMonth) : undefined,
          payLag: x.payLag, entry: { basis: 'net', period: 'monthly', amountCents: x.typicalCents },
        };
        upsertIncome(profile ? resolveIncomeFull(inc, profile, getParams(profile.taxYear).params, todayIso().slice(0, 7)) : inc);
        incAdded++;
      }
      for (const m of actualMonths(x)) actuals.push({ incomeId: id, month: m.month, netCents: m.netCents });
    }
    setActuals(actuals);
    const ids = new Map<string, string>();
    for (const e of newExpenses) {
      const id = newId();
      ids.set(e.id, id);
      upsertRecurring({ ...e, id });
    }
    const txs = plan.transactions.map((x) => ({ ...x, matchedRecurringId: ids.get(x.matchedRecurringId ?? '') ?? x.matchedRecurringId }));
    const r = alsoTx ? syncImported(txs, plan.drop) : { inserted: 0, updated: 0 };
    onDone(t('imp.doneAll', { inc: incAdded, rec: newExpenses.length, ...r }));
  };

  const recFlags = (x: RecurringCandidate) => [
    x.existingId ? t('imp.rec.exists') : null, x.ended ? t('imp.rec.ended') : null, x.lowConfidence ? t('imp.rec.low') : null,
    x.person ? t('imp.rec.person') : null, x.variable ? t('imp.rec.variable') : null, x.biweekly ? t('imp.rec.biweekly') : null,
    x.changes.length ? t('imp.rec.raise', { old: fmt(x.changes.length > 1 ? x.changes[x.changes.length - 2].amountCents : x.baseAmountCents) }) : null,
  ].filter(Boolean).join(' · ');
  const dates = rows.map((r) => r.date).sort();
  const targets = [{ value: 'new', label: t('imp.incNew') }, ...incomes.filter((i) => (i.owner ?? 'self') === 'self').map((i) => ({ value: i.id, label: i.label }))];

  return (
    <View style={{ gap: space.md }}>
      <Txt variant="muted">{t('imp.period', { from: formatDateDe(dates[0]), to: formatDateDe(dates[dates.length - 1]), count: rows.length })}</Txt>
      <Field label={t('imp.holder')} value={holder} onChangeText={setHolder} hint={t('imp.holderInfo')} />

      {incCands.length > 0 ? (
        <>
          <Txt variant="label">{t('imp.incTitle')}</Txt>
          <Txt variant="muted">{t('imp.incBody')}</Txt>
          {incCands.map((x) => {
            const ch = choice(x);
            return (
              <Card key={x.key}>
                <ToggleRow label={x.label} value={ch.on} onChange={(on) => patch(x.key, { on })} />
                <Txt variant="muted">{t('imp.incLine', { n: x.months.length, amount: fmt(x.typicalCents) })}
                  {x.endMonth ? ` · ${t('imp.incEnded', { date: formatDateDe(x.lastPaid) })}` : ''}</Txt>
                {x.source === 'person' ? <Txt variant="muted" color={c.warn}>{t('imp.incPerson')}</Txt> : null}
                {ch.on && targets.length > 1 ? <Chips options={targets} value={ch.target} onChange={(target) => patch(x.key, { target })} /> : null}
                {ch.on && ch.target === 'new' && x.source === 'salary' ? (
                  <Chips options={SALARY_KINDS.map((k) => ({ value: k, label: t(`inc.kind.${k}` as TrKey) }))} value={ch.kind}
                    onChange={(kind) => patch(x.key, { kind })} />
                ) : null}
              </Card>
            );
          })}
        </>
      ) : null}

      {kv && profile ? (
        <>
          <Txt variant="label">{t('imp.kvTitle')}</Txt>
          <Card>
            <Txt variant="muted">{t('imp.kvBody', { payer: kv.payer, amount: fmt(kv.monthlyCents), since: monthLabel(kv.since) })}</Txt>
            <ToggleRow label={t('imp.kvApply')} value={kvOn} onChange={setKvOn} />
          </Card>
        </>
      ) : null}

      <Txt variant="label">{t('imp.recTitle')}</Txt>
      <Txt variant="muted">{recCands.length ? t('imp.recBody') : t('imp.recNone')}</Txt>
      {recCands.map((x) => (
        <Card key={x.key}>
          <ToggleRow label={x.label} value={recOn(x)} onChange={(v) => setRecOff({ ...recOff, [x.key]: v })} />
          <Txt variant="muted">{t('imp.recLine', { amount: fmt(x.amountCents), interval: t(`exp.interval.${x.interval}` as TrKey), count: x.count })}</Txt>
          {recFlags(x) ? <Txt variant="muted" color={x.person || x.lowConfidence ? c.warn : undefined}>{recFlags(x)}</Txt> : null}
        </Card>
      ))}

      <ToggleRow label={t('imp.alsoTx')} value={alsoTx} onChange={setAlsoTx} />
      {alsoTx ? (
        <Card>
          <Txt variant="label">{t('imp.sumTitle')}</Txt>
          {plan.klarnaCents ? <Row left={t('imp.sumKlarna')} right={fmt(plan.klarnaCents)} /> : null}
          {plan.byCategory.map((x) => <Row key={x.category} left={categoryLabel(x.category)} right={fmt(x.cents)} />)}
          {plan.ownOutCents ? <Row muted left={t('imp.sumOwn')} right={fmt(plan.ownOutCents)} /> : null}
          {plan.ownInCents ? <Row muted left={t('imp.sumOwnIn')} right={fmt(plan.ownInCents)} /> : null}
          {plan.peopleInCents ? <Row muted left={t('imp.sumPeopleIn')} right={fmt(plan.peopleInCents)} /> : null}
          {plan.reversedCents ? <Row muted left={t('imp.sumReversed')} right={fmt(plan.reversedCents)} /> : null}
          {plan.klarnaCents ? <Txt variant="muted">{t('imp.klarnaHint')}</Txt> : null}
        </Card>
      ) : null}
      <Button title={t('imp.confirmAll')} onPress={confirm} />
    </View>
  );
}
