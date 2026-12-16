import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { fmtRound } from '../../src/domain/money';
import { resolveIncome } from '../../src/domain/netGross';
import { getParams } from '../../src/domain/params';
import type { Bundesland, IncomeSource, Profile } from '../../src/domain/types';
import { t } from '../../src/i18n';
import type { TrKey } from '../../src/i18n/tr';
import { useTaxInput } from '../../src/state/useTaxInput';
import { AmountFields, type AmountState } from '../../src/ui/AmountFields';
import { IncomeForm } from '../../src/ui/IncomeForm';
import { Button, Card, Chips, Collapsible, Field, FieldLabel, NumberField, Row, Screen, ToggleRow, Txt } from '../../src/ui/kit';
import { STATE_OPTIONS } from '../../src/ui/options';
import { space } from '../../src/ui/theme';

type Step = 'welcome' | 's1' | 's2' | 's3' | 's4' | 's6';
const FULL: Step[] = ['welcome', 's1', 's2', 's3', 's4', 's6'];
const EDIT: Step[] = ['s1', 's2', 's3', 's6'];

export default function Onboarding() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const existing = useTaxInput((s) => s.profile);
  const saveProfile = useTaxInput((s) => s.saveProfile);
  const upsertIncome = useTaxInput((s) => s.upsertIncome);

  const steps = editing ? EDIT : FULL;
  const [i, setI] = useState(0);
  const step = steps[i];
  const [accepted, setAccepted] = useState(editing);

  const [taxYear, setTaxYear] = useState(existing?.taxYear ?? 2026);
  const [state, setState] = useState<Bundesland | undefined>(existing?.state);
  const [birthYear, setBirthYear] = useState(existing ? String(existing.birthYear) : '');
  const [church, setChurch] = useState(existing?.churchMember ?? false);
  const [married, setMarried] = useState(existing?.maritalStatus === 'married');
  const [spouseEmployed, setSpouseEmployed] = useState(existing?.spouse?.employed ?? false);
  const [spouseAmount, setSpouseAmount] = useState<AmountState>(
    existing?.spouse?.employed && existing.spouse.grossYearlyCents > 0
      ? { basis: 'gross', period: 'yearly', amountCents: existing.spouse.grossYearlyCents }
      : { basis: 'net', period: 'monthly', amountCents: undefined });
  const [spouseChurch, setSpouseChurch] = useState(existing?.spouse?.churchMember ?? false);
  const [children, setChildren] = useState<number[]>(existing?.children.map((c) => c.birthYear) ?? []);
  const [childYear, setChildYear] = useState('');
  const [enrolled, setEnrolled] = useState(existing?.student.enrolled ?? false);
  const [studyKind, setStudyKind] = useState<'erststudium' | 'zweitstudium'>(
    existing?.student.kind === 'zweitstudium' ? 'zweitstudium' : 'erststudium');
  const [drafts, setDrafts] = useState<IncomeSource[]>([]);
  const [adding, setAdding] = useState(false);
  const [gkv, setGkv] = useState(existing?.healthInsurance !== 'pkv');
  const [zusatz, setZusatz] = useState(existing?.zusatzbeitragPct ?? 2.9);

  const birthOk = /^(19|20)\d{2}$/.test(birthYear);
  const canNext = step === 'welcome' ? accepted : step === 's1' ? state !== undefined && birthOk : true;

  const draftProfile: Profile = useMemo(() => ({
    taxYear, state: (state ?? '') as Bundesland, maritalStatus: married ? 'married' : 'single',
    birthYear: Number(birthYear) || 2000, churchMember: church,
    children: children.map((y) => ({ birthYear: y })),
    healthInsurance: gkv ? 'gkv' : 'pkv', zusatzbeitragPct: zusatz,
    student: { enrolled, kind: enrolled ? studyKind : 'none' },
    employmentStart: existing?.employmentStart,
    homeofficeDays: existing?.homeofficeDays ?? 0, commuteKm: existing?.commuteKm ?? 0, commuteDays: existing?.commuteDays ?? 0,
  }), [taxYear, state, married, birthYear, church, children, gkv, zusatz, enrolled, studyKind, existing]);

  const finish = () => {
    if (!state) return;
    let spouse: Profile['spouse'];
    if (married) {
      let gross = 0;
      if (spouseEmployed && spouseAmount.amountCents) {
        gross = resolveIncome('employment', { ...draftProfile, churchMember: spouseChurch }, getParams(taxYear).params,
          { basis: spouseAmount.basis, period: spouseAmount.period, amountCents: spouseAmount.amountCents }).grossYearlyCents;
      }
      spouse = { churchMember: spouseChurch, employed: spouseEmployed && gross > 0, grossYearlyCents: gross, withheldLohnsteuerCents: 0 };
    }
    saveProfile({ ...draftProfile, spouse });
    for (const d of drafts) upsertIncome(d);
    if (editing) router.back(); else router.replace('/');
  };

  const next = () => (i < steps.length - 1 ? setI(i + 1) : finish());
  const counter = `${t('wiz.step', { n: i + (editing ? 1 : 0), total: steps.length - (editing ? 0 : 1) })}`;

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

      {step === 's1' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s1.title')}</Txt>
          <FieldLabel label={t('wiz.s1.state')} info={t('wiz.s1.stateInfo')} />
          <Chips options={STATE_OPTIONS} value={state} onChange={setState} />
          <Field label={t('wiz.s1.birthYear')} info={t('wiz.s1.birthYearInfo')} value={birthYear} onChangeText={(s) => setBirthYear(s.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad" placeholder="1998" />
          <ToggleRow label={t('wiz.s1.church')} value={church} onChange={setChurch} info={t('wiz.s5.churchInfo')} />
        </View>
      ) : null}

      {step === 's2' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s2.title')}</Txt>
          <FieldLabel label={t('wiz.s2.marital')} info={t('wiz.s2.maritalInfo')} />
          <Chips options={[{ value: 'single', label: t('wiz.s2.single') }, { value: 'married', label: t('wiz.s2.married') }]}
            value={married ? 'married' : 'single'} onChange={(v) => setMarried(v === 'married')} />
          {married ? (
            <Card>
              <ToggleRow label={t('wiz.s2.spouseEmployed')} value={spouseEmployed} onChange={setSpouseEmployed} />
              {spouseEmployed ? (
                <AmountFields kind="employment" profile={{ ...draftProfile, churchMember: spouseChurch }} value={spouseAmount}
                  onChange={setSpouseAmount} labelOverride={undefined} />
              ) : null}
              <ToggleRow label={t('wiz.s2.spouseChurch')} value={spouseChurch} onChange={setSpouseChurch} />
            </Card>
          ) : null}
          <FieldLabel label={t('wiz.s2.children')} info={t('wiz.s2.childInfo')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {children.map((y, idx) => (
              <Button key={`${y}-${idx}`} variant="ghost" title={`${y} ✕`} onPress={() => setChildren(children.filter((_, k) => k !== idx))} />
            ))}
          </View>
          <Field label={t('wiz.s2.childYear')} value={childYear} onChangeText={(s) => setChildYear(s.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad" placeholder="2020" />
          <Button variant="ghost" title={t('common.add')} disabled={!/^(19|20)\d{2}$/.test(childYear)}
            onPress={() => { setChildren([...children, Number(childYear)]); setChildYear(''); }} />
        </View>
      ) : null}

      {step === 's3' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s3.title')}</Txt>
          <ToggleRow label={t('wiz.s3.enrolled')} value={enrolled} onChange={setEnrolled} info={t('wiz.s3.info')} />
          {enrolled ? (
            <View style={{ gap: space.sm }}>
              <FieldLabel label={t('wiz.s3.kind')} info={t('wiz.s3.info')} />
              <Chips options={[{ value: 'erststudium' as const, label: t('wiz.s3.first') }, { value: 'zweitstudium' as const, label: t('wiz.s3.second') }]}
                value={studyKind} onChange={setStudyKind} />
            </View>
          ) : null}
        </View>
      ) : null}

      {step === 's4' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s4.title')}</Txt>
          {drafts.length === 0 && !adding ? <Txt variant="muted">{t('wiz.s4.empty')}</Txt> : null}
          {drafts.map((d) => (
            <Card key={d.id}>
              <Row left={<Txt variant="h2">{d.label}</Txt>}
                right={d.netMonthlyCents ? `${fmtRound(d.netMonthlyCents)}${t('common.perMonth')}` : t(`inc.kind.${d.kind}` as TrKey)} muted />
              <Button variant="ghost" title={t('wiz.s4.remove')} onPress={() => setDrafts(drafts.filter((x) => x.id !== d.id))} />
            </Card>
          ))}
          {adding ? (
            <Card>
              <IncomeForm profile={draftProfile} onSave={(inc) => { setDrafts([...drafts, inc]); setAdding(false); }} onCancel={() => setAdding(false)} />
            </Card>
          ) : (
            <Button variant="ghost" title={t('wiz.s4.add')} onPress={() => setAdding(true)} />
          )}
        </View>
      ) : null}

      {step === 's6' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s6.title')}</Txt>
          <Txt>{t('wiz.s6.body')}</Txt>
          <Card>
            <Row left={t('wiz.s1.state')} right={STATE_OPTIONS.find((o) => o.value === state)?.label ?? '-'} muted />
            <Row left={t('wiz.s2.marital')} right={married ? t('wiz.s2.married') : t('wiz.s2.single')} muted />
            <Row left={t('wiz.s2.children')} right={String(children.length)} muted />
            <Row left={t('wiz.s3.title')} right={enrolled ? (studyKind === 'erststudium' ? t('wiz.s3.first') : t('wiz.s3.second')) : '-'} muted />
            {!editing ? <Row left={t('wiz.s4.title')} right={drafts.length ? drafts.map((d) => d.label).join(', ') : '-'} muted /> : null}
          </Card>
          <Collapsible title={t('wiz.extra.title')}>
            <Txt variant="muted">{t('wiz.extra.hint')}</Txt>
            <FieldLabel label={t('wiz.s1.year')} />
            <Chips options={[{ value: 2025, label: '2025' }, { value: 2026, label: '2026' }]} value={taxYear} onChange={setTaxYear} />
            <FieldLabel label={t('wiz.s5.insurance')} />
            <Chips options={[{ value: 'gkv', label: t('wiz.s5.gkv') }, { value: 'pkv', label: t('wiz.s5.pkv') }]}
              value={gkv ? 'gkv' : 'pkv'} onChange={(v) => setGkv(v === 'gkv')} />
            {gkv ? <NumberField label={t('wiz.s5.zusatz')} value={zusatz} onChange={setZusatz} info={t('wiz.s5.zusatzInfo')} suffix="%" /> : null}
          </Collapsible>
        </View>
      ) : null}

      <View style={{ gap: space.sm, marginTop: space.lg }}>
        <Button
          title={step === 'welcome' ? t('wiz.welcome.start') : i === steps.length - 1 ? t('wiz.s6.finish') : t('common.next')}
          onPress={next} disabled={!canNext || (step === 's4' && adding)}
        />
        {i > 0 ? <Button variant="ghost" title={t('common.back')} onPress={() => setI(i - 1)} /> : null}
      </View>
    </Screen>
  );
}
