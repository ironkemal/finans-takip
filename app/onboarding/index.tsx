import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { newId } from '../../src/db/id';
import { formatDateDe, isIsoDate, todayIso } from '../../src/domain/dates';
import { fmt, fmtRound, type Cents } from '../../src/domain/money';
import { getParams } from '../../src/domain/params';
import { EXPENSE_PRESETS } from '../../src/domain/presets';
import { intervalMonths } from '../../src/domain/contracts';
import { ownInsuranceMonthlyCents, personOf } from '../../src/domain/person';
import type { Bundesland, IncomeSource, InsuranceType, Owner, Partner, Profile } from '../../src/domain/types';
import { t } from '../../src/i18n';
import type { TrKey } from '../../src/i18n/tr';
import { useTaxInput } from '../../src/state/useTaxInput';
import { IncomeForm } from '../../src/ui/IncomeForm';
import {
  Banner, Button, Card, Chips, Collapsible, DateField, Field, FieldLabel, MoneyField, NumberField, Row, Screen, ToggleRow, Txt,
} from '../../src/ui/kit';
import { STATE_OPTIONS } from '../../src/ui/options';
import { space } from '../../src/ui/theme';

type Step = 'welcome' | 'me' | 'family' | 'incomes' | 'fixed' | 'summary';
const FULL: Step[] = ['welcome', 'me', 'family', 'incomes', 'fixed', 'summary'];
const EDIT: Step[] = ['me', 'family', 'summary'];

const INS: InsuranceType[] = ['gkv', 'student', 'family', 'pkv', 'voluntary'];
const insOptions = () => INS.map((v) => ({ value: v, label: t(`wiz2.ins.${v}` as TrKey) }));
const yearOk = (s: string) => /^(19|20)\d{2}$/.test(s);

const PRESETS = EXPENSE_PRESETS.filter((p) => ['home', 'telecom', 'mobility', 'study', 'insurance', 'subs'].includes(p.group));

/** Bir kişinin sigorta seçimi + (sabit primli tiplerde) aylık tutar. */
function InsuranceBlock({ label, type, setType, monthly, setMonthly, zusatz, setZusatz, computed, since, setSince }: {
  label: string; type: InsuranceType; setType: (v: InsuranceType) => void; monthly: Cents | undefined;
  setMonthly: (c: Cents | undefined) => void; zusatz: number; setZusatz: (n: number) => void; computed: Cents;
  since: string; setSince: (ym: string) => void;
}) {
  const fixedPremium = type === 'student' || type === 'pkv' || type === 'voluntary';
  return (
    <View style={{ gap: space.md }}>
      <FieldLabel label={label} info={t('wiz2.ins.info')} />
      <Chips options={insOptions()} value={type} onChange={setType} />
      {type === 'gkv' || type === 'student' ? (
        <NumberField label={t('wiz.s5.zusatz')} value={zusatz} onChange={setZusatz} hint={t('wiz2.ins.zusatzHint')} suffix="%" decimals={2} />
      ) : null}
      {fixedPremium ? (
        <MoneyField key={`${type}-${computed}`} label={t('wiz2.ins.monthly')} cents={monthly}
          placeholder={computed > 0 ? fmtRound(computed).replace(' €', '') : undefined}
          hint={type === 'student' ? t('wiz2.ins.monthlyHint', { amount: fmt(computed) }) : undefined}
          onChange={setMonthly} />
      ) : null}
      {fixedPremium ? (
        <DateField label={t('wiz2.ins.since')} info={t('wiz2.ins.sinceInfo')} value={since ? `${since}-01` : ''} optional
          onChange={(d) => setSince(d.slice(0, 7))} />
      ) : null}
    </View>
  );
}

export default function Onboarding() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const existing = useTaxInput((s) => s.profile);
  const saveProfile = useTaxInput((s) => s.saveProfile);
  const upsertIncome = useTaxInput((s) => s.upsertIncome);
  const upsertRecurring = useTaxInput((s) => s.upsertRecurring);

  const steps = editing ? EDIT : FULL;
  const [i, setI] = useState(0);
  const step = steps[i];
  const [accepted, setAccepted] = useState(editing);

  // ---- Sen
  const [taxYear, setTaxYear] = useState(existing?.taxYear ?? new Date().getFullYear());
  const [state, setState] = useState<Bundesland | undefined>(existing?.state);
  const [birthYear, setBirthYear] = useState(existing ? String(existing.birthYear) : '');
  const [church, setChurch] = useState(existing?.churchMember ?? false);
  const [enrolled, setEnrolled] = useState(existing?.student.enrolled ?? false);
  const [studyKind, setStudyKind] = useState<'erststudium' | 'zweitstudium'>(existing?.student.kind === 'zweitstudium' ? 'zweitstudium' : 'erststudium');
  const [studyUntil, setStudyUntil] = useState(existing?.student.until ?? '');
  const [ins, setIns] = useState<InsuranceType>(existing?.healthInsurance ?? 'gkv');
  const [insMonthly, setInsMonthly] = useState<Cents | undefined>(existing?.insuranceMonthlyCents);
  const [insSince, setInsSince] = useState(existing?.insuranceSince ?? '');
  const [zusatz, setZusatz] = useState(existing?.zusatzbeitragPct ?? 2.9);

  // ---- Partner / aile
  const ep = existing?.partner;
  const [hasPartner, setHasPartner] = useState(!!ep);
  const [married, setMarried] = useState(!!ep?.marriageDate);
  const [marriageDate, setMarriageDate] = useState(ep?.marriageDate ?? '');
  const [shared, setShared] = useState(ep?.sharedBudget ?? true);
  const [pBirth, setPBirth] = useState(ep ? String(ep.birthYear) : '');
  const [pChurch, setPChurch] = useState(ep?.churchMember ?? false);
  const [pIns, setPIns] = useState<InsuranceType>(ep?.healthInsurance ?? 'gkv');
  const [pInsMonthly, setPInsMonthly] = useState<Cents | undefined>(ep?.insuranceMonthlyCents);
  const [pInsSince, setPInsSince] = useState(ep?.insuranceSince ?? '');
  const [pZusatz, setPZusatz] = useState(ep?.zusatzbeitragPct ?? 2.9);
  const [classCombo, setClassCombo] = useState<'44' | '35' | '53'>(
    existing?.taxClassMarried === 3 ? '35' : existing?.taxClassMarried === 5 ? '53' : '44');
  const [separation, setSeparation] = useState(ep?.separationDate ?? '');
  const [death, setDeath] = useState(ep?.deathDate ?? '');
  const [children, setChildren] = useState<{ birthYear: number; birthMonth?: number }[]>(existing?.children ?? []);
  const [childDate, setChildDate] = useState('');
  const [alone, setAlone] = useState(existing?.taxClassSingle === 2);

  // ---- Gelir ve sabit giderler (yalnız ilk kurulumda)
  const [drafts, setDrafts] = useState<IncomeSource[]>([]);
  const [adding, setAdding] = useState<Owner | null>(null);
  const [presetAmounts, setPresetAmounts] = useState<Record<string, Cents | undefined>>({});

  const partner: Partner | undefined = hasPartner ? {
    birthYear: Number(pBirth) || Number(birthYear) || 2000, churchMember: pChurch, healthInsurance: pIns,
    zusatzbeitragPct: pZusatz, insuranceMonthlyCents: pIns === 'gkv' || pIns === 'family' ? undefined : pInsMonthly,
    insuranceSince: pIns === 'gkv' || pIns === 'family' ? undefined : pInsSince || undefined,
    student: ep?.student ?? { enrolled: false, kind: 'none' },
    marriageDate: married && isIsoDate(marriageDate) ? marriageDate : undefined,
    separationDate: married && isIsoDate(separation) ? separation : undefined,
    deathDate: married && isIsoDate(death) ? death : undefined,
    sharedBudget: shared,
    taxClassMarried: classCombo === '35' ? 5 : classCombo === '53' ? 3 : 4,
  } : undefined;

  const draftProfile: Profile = useMemo(() => ({
    taxYear, state: (state ?? 'NW') as Bundesland,
    maritalStatus: partner?.marriageDate ? 'married' : 'single',
    birthYear: Number(birthYear) || 2000, churchMember: church, partner, children,
    healthInsurance: ins, zusatzbeitragPct: zusatz,
    insuranceMonthlyCents: ins === 'gkv' || ins === 'family' ? undefined : insMonthly,
    insuranceSince: ins === 'gkv' || ins === 'family' ? undefined : insSince || undefined,
    accountHolder: existing?.accountHolder,
    student: { enrolled, kind: enrolled ? studyKind : 'none', until: enrolled && isIsoDate(studyUntil) ? studyUntil : undefined },
    taxClassSingle: alone && children.length > 0 ? 2 : undefined,
    taxClassMarried: classCombo === '35' ? 3 : classCombo === '53' ? 5 : 4,
    homeofficeDays: existing?.homeofficeDays ?? 0, commuteKm: existing?.commuteKm ?? 0, commuteDays: existing?.commuteDays ?? 0,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [taxYear, state, birthYear, church, JSON.stringify(partner), children, ins, zusatz, insMonthly, insSince, enrolled, studyKind, studyUntil, alone, classCombo, existing]);

  const { params } = getParams(taxYear);
  const myComputed = ownInsuranceMonthlyCents({ ...personOf(draftProfile), insuranceMonthlyCents: undefined }, taxYear, params);
  const pComputed = hasPartner ? ownInsuranceMonthlyCents({ ...personOf(draftProfile, 'partner'), insuranceMonthlyCents: undefined }, taxYear, params) : 0;

  const canNext = step === 'welcome' ? accepted
    : step === 'me' ? state !== undefined && yearOk(birthYear)
      : step === 'family' ? !hasPartner || (yearOk(pBirth) && (!married || isIsoDate(marriageDate)))
        : step === 'incomes' ? adding === null : true;

  const finish = () => {
    if (!state) return;
    const prof = { ...draftProfile };
    // Öğrenci sigortası tutarı girilmediyse hesaplanan kaydedilir (kullanıcı ekranda görür, düzeltebilir).
    if (prof.healthInsurance === 'student' && prof.insuranceMonthlyCents === undefined) prof.insuranceMonthlyCents = myComputed;
    if (prof.partner?.healthInsurance === 'student' && prof.partner.insuranceMonthlyCents === undefined) {
      prof.partner = { ...prof.partner, insuranceMonthlyCents: pComputed };
    }
    saveProfile(prof);
    for (const d of drafts) upsertIncome(d);
    if (!editing) {
      for (const p of PRESETS) {
        const c = presetAmounts[p.key];
        if (!c || c <= 0) continue;
        upsertRecurring({ id: newId(), label: t(`preset.${p.key}` as TrKey), amountCents: c, interval: p.interval,
          startDate: todayIso().slice(0, 8) + '01', category: p.category, assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse',
          presetKey: p.key });
      }
    }
    if (editing) router.back(); else router.replace('/');
  };

  const next = () => (i < steps.length - 1 ? setI(i + 1) : finish());
  const counter = t('wiz.step', { n: i + (editing ? 1 : 0), total: steps.length - (editing ? 0 : 1) });
  const addChild = () => {
    if (!isIsoDate(childDate)) return;
    setChildren([...children, { birthYear: Number(childDate.slice(0, 4)), birthMonth: Number(childDate.slice(5, 7)) }]);
    setChildDate('');
  };

  return (
    <Screen>
      {step !== 'welcome' ? <Txt variant="label">{counter}</Txt> : null}

      {step === 'welcome' ? (
        <View style={{ gap: space.lg, paddingTop: space.xl }}>
          <Txt variant="title">{t('wiz.welcome.title')}</Txt>
          <Txt>{t('wiz.welcome.body')}</Txt>
          <ToggleRow label={t('wiz.welcome.accept')} value={accepted} onChange={setAccepted} />
        </View>
      ) : null}

      {step === 'me' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz2.s1.title')}</Txt>
          <FieldLabel label={t('wiz.s1.state')} info={t('wiz.s1.stateInfo')} />
          <Chips options={STATE_OPTIONS} value={state} onChange={setState} />
          <Field label={t('wiz.s1.birthYear')} info={t('wiz.s1.birthYearInfo')} value={birthYear}
            onChangeText={(s) => setBirthYear(s.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" placeholder="1998" />
          <ToggleRow label={t('wiz.s1.church')} value={church} onChange={setChurch} info={t('wiz.s5.churchInfo')} />
          <ToggleRow label={t('wiz.s3.enrolled')} value={enrolled} onChange={setEnrolled} info={t('wiz.s3.info')} />
          {enrolled ? (
            <Card>
              <FieldLabel label={t('wiz.s3.kind')} info={t('wiz.s3.info')} />
              <Chips options={[{ value: 'erststudium' as const, label: t('wiz.s3.first') }, { value: 'zweitstudium' as const, label: t('wiz.s3.second') }]}
                value={studyKind} onChange={setStudyKind} />
              <DateField label={t('wiz2.study.until')} info={t('wiz2.study.untilInfo')} value={studyUntil} onChange={setStudyUntil} optional />
            </Card>
          ) : null}
          <InsuranceBlock label={t('wiz2.ins.title')} type={ins} setType={setIns} monthly={insMonthly} setMonthly={setInsMonthly}
            zusatz={zusatz} setZusatz={setZusatz} computed={myComputed} since={insSince} setSince={setInsSince} />
        </View>
      ) : null}

      {step === 'family' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz2.fam.title')}</Txt>
          <ToggleRow label={t('wiz2.fam.partner')} value={hasPartner} onChange={setHasPartner} info={t('wiz2.fam.partnerInfo')} />
          {hasPartner ? (
            <Card>
              <Chips options={[{ value: 'no', label: t('wiz2.fam.notMarried') }, { value: 'yes', label: t('wiz.s2.married') }]}
                value={married ? 'yes' : 'no'} onChange={(v) => setMarried(v === 'yes')} />
              {married ? (
                <DateField label={t('wiz2.fam.marriage')} info={t('wiz2.fam.marriageInfo')} value={marriageDate} onChange={setMarriageDate} />
              ) : (
                <View style={{ gap: space.sm }}>
                  <Txt variant="muted">{t('wiz2.fam.marriageInfo')}</Txt>
                  <DateField label={t('wiz2.fam.marriage')} value={marriageDate} optional
                    onChange={(d) => { setMarriageDate(d); if (d) setMarried(true); }} />
                </View>
              )}
              {married && isIsoDate(marriageDate) && Number(marriageDate.slice(0, 4)) > taxYear ? (
                <Banner tone="info" text={t('tax.marriedNext', { year: marriageDate.slice(0, 4) })} />
              ) : null}
              <ToggleRow label={t('wiz2.fam.shared')} value={shared} onChange={setShared} />
              <Field label={t('wiz2.fam.pBirth')} value={pBirth} onChangeText={(s) => setPBirth(s.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad" placeholder="1998" />
              <ToggleRow label={t('wiz2.fam.pChurch')} value={pChurch} onChange={setPChurch} />
              <InsuranceBlock label={t('wiz2.fam.pIns')} type={pIns} setType={setPIns} monthly={pInsMonthly} setMonthly={setPInsMonthly}
                zusatz={pZusatz} setZusatz={setPZusatz} computed={pComputed} since={pInsSince} setSince={setPInsSince} />
              {married ? (
                <View style={{ gap: space.sm }}>
                  <FieldLabel label={t('wiz2.fam.classTitle')} info={t('wiz2.fam.classInfo')} />
                  <Chips options={(['44', '35', '53'] as const).map((v) => ({ value: v, label: t(`wiz2.fam.class.${v}` as TrKey) }))}
                    value={classCombo} onChange={setClassCombo} />
                  <Collapsible title={t('wiz2.fam.events')}>
                    <DateField label={t('wiz2.fam.separation')} value={separation} onChange={setSeparation} optional />
                    <DateField label={t('wiz2.fam.death')} value={death} onChange={setDeath} optional />
                  </Collapsible>
                </View>
              ) : null}
            </Card>
          ) : null}

          <FieldLabel label={t('wiz.s2.children')} info={t('wiz.s2.childInfo')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {children.map((c, idx) => (
              <Button key={`${c.birthYear}-${idx}`} variant="ghost" title={`${c.birthMonth ? `${String(c.birthMonth).padStart(2, '0')}.` : ''}${c.birthYear} ✕`}
                onPress={() => setChildren(children.filter((_, k) => k !== idx))} />
            ))}
          </View>
          <DateField label={t('wiz2.fam.childBirth')} value={childDate} onChange={setChildDate} optional />
          <Button variant="ghost" title={t('wiz2.fam.childAdd')} disabled={!isIsoDate(childDate)} onPress={addChild} />
          {!hasPartner && children.length > 0 ? (
            <ToggleRow label={t('wiz2.fam.alleinerziehend')} value={alone} onChange={setAlone} />
          ) : null}
        </View>
      ) : null}

      {step === 'incomes' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz2.inc.title')}</Txt>
          <Txt variant="muted">{t('wiz2.inc.body')}</Txt>
          {drafts.map((d) => (
            <Card key={d.id}>
              <Row left={<Txt variant="h2">{d.label}</Txt>}
                right={d.netMonthlyCents ? `${fmtRound(d.netMonthlyCents)}${t('common.perMonth')}` : t(`inc.kind.${d.kind}` as TrKey)} muted />
              {d.owner === 'partner' ? <Txt variant="muted">{t('items.partner')}</Txt> : null}
              <Button variant="ghost" title={t('wiz.s4.remove')} onPress={() => setDrafts(drafts.filter((x) => x.id !== d.id))} />
            </Card>
          ))}
          {adding ? (
            <Card>
              <IncomeForm profile={draftProfile} owner={adding}
                onSave={(inc) => { setDrafts([...drafts, inc]); setAdding(null); }} onCancel={() => setAdding(null)} />
            </Card>
          ) : (
            <View style={{ gap: space.sm }}>
              <Button variant="ghost" title={t('wiz2.inc.addMine')} onPress={() => setAdding('self')} />
              {hasPartner ? <Button variant="ghost" title={t('wiz2.inc.addPartner')} onPress={() => setAdding('partner')} /> : null}
            </View>
          )}
        </View>
      ) : null}

      {step === 'fixed' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz2.fix.title')}</Txt>
          <Txt variant="muted">{t('wiz2.fix.body')}</Txt>
          {PRESETS.map((p) => (
            <MoneyField key={p.key} label={`${t(`preset.${p.key}` as TrKey)}${p.interval !== 'monthly' ? ` (${t(`exp.interval.${p.interval}` as TrKey).toLowerCase()})` : ''}`}
              cents={presetAmounts[p.key]} placeholder={p.cents ? fmt(p.cents).replace(' €', '') : undefined}
              hint={p.key === 'rundfunk' ? t('preset.rundfunkHint') : undefined} onChange={(c) => setPresetAmounts({ ...presetAmounts, [p.key]: c })} />
          ))}
        </View>
      ) : null}

      {step === 'summary' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s6.title')}</Txt>
          <Txt>{t('wiz.s6.body')}</Txt>
          <Card>
            <Row left={t('wiz.s1.state')} right={STATE_OPTIONS.find((o) => o.value === state)?.label ?? '-'} muted />
            <Row left={t('wiz2.ins.title')} right={t(`wiz2.ins.${ins}` as TrKey)} muted />
            <Row left={t('wiz2.sum.partner')} right={!hasPartner ? '-' : partner?.marriageDate
              ? t('wiz2.sum.married', { date: formatDateDe(partner.marriageDate) }) : t('wiz2.fam.notMarried')} muted />
            <Row left={t('wiz.s2.children')} right={String(children.length)} muted />
            <Row left={t('wiz.s3.title')} right={enrolled ? (studyKind === 'erststudium' ? t('wiz.s3.first') : t('wiz.s3.second')) : '-'} muted />
            {!editing ? <Row left={t('wiz2.inc.title')} right={drafts.length ? drafts.map((d) => d.label).join(', ') : '-'} muted /> : null}
            {!editing ? <Row left={t('wiz2.sum.fixed')} right={fmt(PRESETS.reduce((a, p) => a + (presetAmounts[p.key] ?? 0) / Math.max(1, intervalMonths(p.interval)), 0)) + t('common.perMonth')} muted /> : null}
          </Card>
          <Collapsible title={t('wiz.extra.title')}>
            <Txt variant="muted">{t('wiz.extra.hint')}</Txt>
            <FieldLabel label={t('wiz.s1.year')} />
            <Chips options={[2025, 2026, 2027].map((y) => ({ value: y, label: String(y) }))} value={taxYear} onChange={setTaxYear} />
          </Collapsible>
        </View>
      ) : null}

      <View style={{ gap: space.sm, marginTop: space.lg }}>
        <Button
          title={step === 'welcome' ? t('wiz.welcome.start') : i === steps.length - 1 ? t('wiz.s6.finish') : t('common.next')}
          onPress={next} disabled={!canNext}
        />
        {step === 'welcome' ? <Button variant="ghost" title={t('wiz.welcome.existing')} onPress={() => router.push('/account')} /> : null}
        {i > 0 ? <Button variant="ghost" title={t('common.back')} onPress={() => setI(i - 1)} /> : null}
      </View>
    </Screen>
  );
}
