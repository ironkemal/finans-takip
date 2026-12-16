import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { Cents } from '../../src/domain/money';
import type { Bundesland, IncomeSource, Profile } from '../../src/domain/types';
import { t } from '../../src/i18n';
import { useTaxInput } from '../../src/state/useTaxInput';
import { IncomeForm } from '../../src/ui/IncomeForm';
import { Button, Card, Chips, Field, FieldLabel, MoneyField, NumberField, Row, Screen, ToggleRow, Txt } from '../../src/ui/kit';
import { STATE_OPTIONS } from '../../src/ui/options';
import { space } from '../../src/ui/theme';
import { fmt } from '../../src/domain/money';

type Step = 'welcome' | 's1' | 's2' | 's3' | 's4' | 's5' | 's6';
const FULL: Step[] = ['welcome', 's1', 's2', 's3', 's4', 's5', 's6'];
const EDIT: Step[] = ['s1', 's2', 's3', 's5', 's6'];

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
  const [birthYear, setBirthYear] = useState(existing?.birthYear ?? 2000);
  const [married, setMarried] = useState(existing?.maritalStatus === 'married');
  const [spouseEmployed, setSpouseEmployed] = useState(existing?.spouse?.employed ?? false);
  const [spouseGross, setSpouseGross] = useState<Cents | undefined>(existing?.spouse?.grossYearlyCents ?? 0);
  const [spouseWithheld, setSpouseWithheld] = useState<Cents | undefined>(existing?.spouse?.withheldLohnsteuerCents ?? 0);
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
  const [church, setChurch] = useState(existing?.churchMember ?? false);
  const [homeoffice, setHomeoffice] = useState(existing?.homeofficeDays ?? 0);
  const [commuteKm, setCommuteKm] = useState(existing?.commuteKm ?? 0);
  const [commuteDays, setCommuteDays] = useState(existing?.commuteDays ?? 0);

  const canNext = step === 'welcome' ? accepted : step === 's1' ? state !== undefined : true;

  const finish = () => {
    if (!state) return;
    const profile: Profile = {
      taxYear, state, maritalStatus: married ? 'married' : 'single', birthYear, churchMember: church,
      spouse: married ? { churchMember: spouseChurch, employed: spouseEmployed,
        grossYearlyCents: spouseEmployed ? spouseGross ?? 0 : 0, withheldLohnsteuerCents: spouseEmployed ? spouseWithheld ?? 0 : 0 } : undefined,
      children: children.map((y) => ({ birthYear: y })),
      healthInsurance: gkv ? 'gkv' : 'pkv', zusatzbeitragPct: zusatz,
      student: { enrolled, kind: enrolled ? studyKind : 'none' },
      employmentStart: existing?.employmentStart,
      homeofficeDays: homeoffice, commuteKm, commuteDays,
    };
    saveProfile(profile);
    for (const d of drafts) upsertIncome(d);
    if (editing) router.back(); else router.replace('/');
  };

  const next = () => (i < steps.length - 1 ? setI(i + 1) : finish());

  return (
    <Screen>
      {step !== 'welcome' ? <Txt variant="label">{t('wiz.step', { n: i + (editing ? 1 : 0), total: steps.length - (editing ? 0 : 1) })}</Txt> : null}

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
          <FieldLabel label={t('wiz.s1.year')} />
          <Chips options={[{ value: 2025, label: '2025' }, { value: 2026, label: '2026' }]} value={taxYear} onChange={setTaxYear} />
          <FieldLabel label={t('wiz.s1.state')} info={t('wiz.s1.stateInfo')} />
          <Chips options={STATE_OPTIONS} value={state} onChange={setState} />
          <NumberField label={t('wiz.s1.birthYear')} value={birthYear} onChange={setBirthYear} info={t('wiz.s1.birthYearInfo')} />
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
                <View style={{ gap: space.md }}>
                  <MoneyField label={t('wiz.s2.spouseGross')} cents={spouseGross} onChange={setSpouseGross} />
                  <MoneyField label={t('wiz.s2.spouseWithheld')} cents={spouseWithheld} onChange={setSpouseWithheld} />
                </View>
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
          <Field label={t('wiz.s2.childYear')} value={childYear} onChangeText={setChildYear} keyboardType="number-pad" />
          <Button variant="ghost" title={t('common.add')} disabled={!/^\d{4}$/.test(childYear)}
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
              <Row left={<Txt variant="h2">{d.label}</Txt>} right={t(`inc.kind.${d.kind}` as never)} muted />
            </Card>
          ))}
          {adding ? (
            <Card>
              <IncomeForm taxYear={taxYear} onSave={(inc) => { setDrafts([...drafts, inc]); setAdding(false); }} onCancel={() => setAdding(false)} />
            </Card>
          ) : (
            <Button variant="ghost" title={t('wiz.s4.add')} onPress={() => setAdding(true)} />
          )}
        </View>
      ) : null}

      {step === 's5' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s5.title')}</Txt>
          <FieldLabel label={t('wiz.s5.insurance')} />
          <Chips options={[{ value: 'gkv', label: t('wiz.s5.gkv') }, { value: 'pkv', label: t('wiz.s5.pkv') }]}
            value={gkv ? 'gkv' : 'pkv'} onChange={(v) => setGkv(v === 'gkv')} />
          {gkv ? <NumberField label={t('wiz.s5.zusatz')} value={zusatz} onChange={setZusatz} info={t('wiz.s5.zusatzInfo')} /> : null}
          <ToggleRow label={t('wiz.s5.church')} value={church} onChange={setChurch} info={t('wiz.s5.churchInfo')} />
          <NumberField label={t('wiz.s5.homeoffice')} value={homeoffice} onChange={setHomeoffice} info={t('wiz.s5.homeofficeInfo')} />
          <NumberField label={t('wiz.s5.commuteKm')} value={commuteKm} onChange={setCommuteKm} />
          <NumberField label={t('wiz.s5.commuteDays')} value={commuteDays} onChange={setCommuteDays} />
        </View>
      ) : null}

      {step === 's6' ? (
        <View style={{ gap: space.md }}>
          <Txt variant="title">{t('wiz.s6.title')}</Txt>
          <Txt>{t('wiz.s6.body')}</Txt>
          <Card>
            <Row left={t('wiz.s1.year')} right={String(taxYear)} muted />
            <Row left={t('wiz.s1.state')} right={STATE_OPTIONS.find((o) => o.value === state)?.label ?? '-'} muted />
            <Row left={t('wiz.s2.marital')} right={married ? t('wiz.s2.married') : t('wiz.s2.single')} muted />
            <Row left={t('wiz.s2.children')} right={String(children.length)} muted />
            <Row left={t('wiz.s3.title')} right={enrolled ? (studyKind === 'erststudium' ? t('wiz.s3.first') : t('wiz.s3.second')) : '-'} muted />
            {!editing ? <Row left={t('wiz.s4.title')} right={drafts.length ? drafts.map((d) => d.label).join(', ') : '-'} muted /> : null}
            <Row left={t('wiz.s5.insurance')} right={gkv ? `GKV ${zusatz}%` : 'PKV'} muted />
            {commuteKm > 0 ? <Row left={t('wiz.s5.commuteKm')} right={`${commuteKm} km`} muted /> : null}
            {spouseEmployed && married ? <Row left={t('wiz.s2.spouseGross')} right={fmt(spouseGross ?? 0)} muted /> : null}
          </Card>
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
