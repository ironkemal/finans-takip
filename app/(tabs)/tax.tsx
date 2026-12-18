import { View } from 'react-native';
import { t } from '../../src/i18n';
import type { TrKey } from '../../src/i18n/tr';
import { useTaxData } from '../../src/state/useTaxInput';
import { Banner, Card, Collapsible, Header, InfoButton, MoneyText, Row, Screen, Stat, Txt, useMoney } from '../../src/ui/kit';
import { space, useTheme } from '../../src/ui/theme';

const cents = (eur: number) => Math.round(eur * 100);

function Line({ label, eur, info, strong, negative }: { label: string; eur: number; info?: string; strong?: boolean; negative?: boolean }) {
  const { m } = useMoney();
  return (
    <Row
      left={<View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <Txt style={strong ? { fontWeight: '700' } : undefined}>{label}</Txt>
        {info ? <InfoButton title={label} text={info} /> : null}
      </View>}
      right={<Txt style={{ fontWeight: strong ? '700' : '500', fontVariant: ['tabular-nums'] }}>{(negative && eur > 0 ? '− ' : '') + m(cents(eur))}</Txt>}
    />
  );
}

export default function Tax() {
  const c = useTheme();
  const { m } = useMoney();
  const { result: r, partnerResult: pr, advice } = useTaxData();
  if (!r) return <Screen><Txt>{t('tax.empty')}</Txt></Screen>;
  const refund = r.refund >= 0;

  return (
    <Screen>
      <Header title={t('tax.title')} subtitle={`${t('tax.year', { year: r.year })} · ${t(`tax.scope.${r.scope}` as TrKey)}${r.splitting ? ' · Splitting' : ''}`} />
      {!r.paramsExact ? <Banner text={t('tax.paramsWarn')} /> : null}

      <Card style={{ backgroundColor: c.accentSoft, alignItems: 'flex-start' }}>
        <Txt variant="label">{refund ? t('tax.refund') : t('tax.payment')}</Txt>
        <MoneyText cents={cents(Math.abs(r.refund))} size={38} color={refund ? c.good : c.bad} />
        <Txt variant="muted">{refund ? t('home.refundPositive') : t('home.refundNegative')}</Txt>
      </Card>

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat label={t('tax.total')} value={m(cents(r.totalTax))} />
        <Stat label={t('tax.withheldShort')} value={m(cents(r.withheld.lohnsteuer))} />
        <Stat label={t('tax.marginalShort')} value={`%${(r.marginalRate * 100).toFixed(0)}`} />
      </View>

      <Collapsible title={t('tax.breakdown')}>
      <Card>
        <Line label={t('tax.einkEmployment')} eur={r.einkuenfte.employment} />
        <Line label={t('tax.wk')} eur={r.werbungskosten.used} info={t('tax.wkInfo')} />
        <Line label={t('tax.einkBusiness')} eur={r.einkuenfte.business} />
        {r.verlustausgleich > 0 ? <Line label={t('tax.verlustausgleich')} eur={r.verlustausgleich} info={t('tax.verlustInfo')} negative /> : null}
        <Line label={t('tax.vorsorge')} eur={r.sonderausgaben.vorsorge} negative />
        {r.sonderausgaben.studium > 0 ? <Line label={t('tax.studium')} eur={r.sonderausgaben.studium} negative /> : null}
        <Line label={t('tax.zvE')} eur={r.zvE} strong />
        {r.progression.benefits > 0 ? <Line label={t('tax.progression')} eur={r.progression.benefits} info={t('inc.benefitInfo')} /> : null}
        <Line label={t('tax.est')} eur={r.est} />
        {r.gewerbe.anrechnung > 0 ? <Line label={t('tax.anrechnung')} eur={r.gewerbe.anrechnung} negative /> : null}
        <Line label={t('tax.soli')} eur={r.soli} />
        {r.kirchensteuer > 0 ? <Line label={t('tax.church')} eur={r.kirchensteuer} /> : null}
        {r.abgeltung.tax > 0 ? <Line label={t('tax.abgeltung')} eur={r.abgeltung.tax + r.abgeltung.soli + r.abgeltung.church} /> : null}
        <Line label={t('tax.total')} eur={r.totalTax} strong />
        <Line label={`${t('tax.withheld')}${r.withheld.estimated ? ` (${t('tax.withheldEst')})` : ''}`} eur={r.withheld.lohnsteuer} />
        {r.gewerbe.gewSt > 0 ? <Line label={t('tax.gewSt')} eur={r.gewerbe.gewSt} /> : null}
        <Line label={t('tax.social')} eur={r.social.total} />
      </Card>
      </Collapsible>

      {pr ? (
        <Card>
          <Txt variant="label">{t('tax.partnerSeparate')}</Txt>
          <MoneyText cents={cents(Math.abs(pr.refund))} size={26} color={pr.refund >= 0 ? c.good : c.bad} />
          <Txt variant="muted">{pr.refund >= 0 ? t('tax.refund') : t('tax.payment')} · {t('tax.withheld')} {m(cents(pr.withheld.lohnsteuer))} · {t('tax.total')} {m(cents(pr.totalTax))}</Txt>
        </Card>
      ) : null}

      {advice.length > 0 ? <Txt variant="label">{t('tax.advice')}</Txt> : null}
      {advice.map((a) => (
        <Card key={a.id}>
          <Txt variant="h2">{a.titleTr}</Txt>
          <Txt variant="muted">{a.bodyTr}</Txt>
        </Card>
      ))}

      {r.notes.length > 0 ? (
        <Collapsible title={`${t('tax.notes')} (${r.notes.length})`}>
          {r.notes.map((n) => <Banner key={n} tone="info" text={n} />)}
        </Collapsible>
      ) : null}
      <Txt variant="muted">{t('tax.disclaimer')}</Txt>
    </Screen>
  );
}
