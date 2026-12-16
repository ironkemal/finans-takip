import { useMemo } from 'react';
import { View } from 'react-native';
import type { Cents } from '../domain/money';
import { fmtRound } from '../domain/money';
import { resolveIncome } from '../domain/netGross';
import { getParams } from '../domain/params';
import type { IncomeKind, KnownDeductions, Profile } from '../domain/types';
import { t } from '../i18n';
import { Banner, Chips, MoneyField, Txt } from './kit';
import { space } from './theme';

export interface AmountState {
  basis: 'gross' | 'net';
  period: 'monthly' | 'yearly';
  amountCents: Cents | undefined;
}

/**
 * Brüt/net ve aylık/yıllık seçimli tutar girişi. Net girilirse brüt, profile (eyalet, kilise, çocuk…)
 * ve varsa bilinen kesintilere göre otomatik hesaplanır.
 */
export function AmountFields({ kind, profile, value, onChange, known, ugInsured, showBasis = true, showSummary = true, labelOverride }: {
  kind: IncomeKind; profile: Profile; value: AmountState; onChange: (v: AmountState) => void;
  known?: KnownDeductions; ugInsured?: boolean; showBasis?: boolean; showSummary?: boolean; labelOverride?: string;
}) {
  const { params } = getParams(profile.taxYear);
  const resolved = useMemo(() => {
    if (value.amountCents === undefined || value.amountCents <= 0 || !profile.state) return null;
    return resolveIncome(kind, profile, params, { basis: value.basis, period: value.period, amountCents: value.amountCents }, known, ugInsured);
  }, [kind, profile, params, value.basis, value.period, value.amountCents, known, ugInsured]);

  const label = labelOverride ?? t(`amt.label.${value.basis}.${value.period}` as never);
  return (
    <View style={{ gap: space.md }}>
      {showBasis ? (
        <Chips options={[{ value: 'net' as const, label: t('amt.basis.net') }, { value: 'gross' as const, label: t('amt.basis.gross') }]}
          value={value.basis} onChange={(basis) => onChange({ ...value, basis })} />
      ) : null}
      <Chips options={[{ value: 'monthly' as const, label: t('amt.period.monthly') }, { value: 'yearly' as const, label: t('amt.period.yearly') }]}
        value={value.period} onChange={(period) => {
          if (period === value.period) return;
          const a = value.amountCents;
          const converted = a === undefined ? undefined : period === 'yearly' ? a * 12 : Math.round(a / 12);
          onChange({ ...value, period, amountCents: converted });
        }} />
      <MoneyField key={`${value.basis}-${value.period}`} label={label} cents={value.amountCents}
        onChange={(amountCents) => onChange({ ...value, amountCents })} />
      {showSummary && resolved ? (
        <Banner tone="info" text={`${t('amt.summary', { gross: fmtRound(resolved.grossMonthlyCents), net: fmtRound(resolved.netMonthlyCents) })}\n${
          t('amt.summary2', { social: fmtRound(resolved.socialMonthlyCents), tax: fmtRound(resolved.taxMonthlyCents) })}${
          known && Object.values(known).some((v) => v !== undefined) ? '' : `\n${t('amt.estimated')}`}`} />
      ) : null}
      {showBasis && !profile.state ? <Txt variant="muted">{t('amt.needState')}</Txt> : null}
    </View>
  );
}
