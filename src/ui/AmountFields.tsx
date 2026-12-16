import { useMemo } from 'react';
import { View } from 'react-native';
import type { Cents } from '../domain/money';
import { fmtRound } from '../domain/money';
import { resolveIncome, type IncomeCtx, type NetEstimate } from '../domain/netGross';
import type { IncomeKind } from '../domain/types';
import { t } from '../i18n';
import { Banner, Chips, MoneyField } from './kit';
import { space } from './theme';

export interface AmountState {
  basis: 'gross' | 'net';
  period: 'monthly' | 'yearly';
  amountCents: Cents | undefined;
}

const e2c = (x: number) => Math.round(x * 100);

/** "Brüt 1.200 € → RV −79 € → net 1.121 €" satırı. */
export function breakdownText(e: NetEstimate, kind: IncomeKind): string {
  const lines: string[] = [];
  if (e.rv > 0) lines.push(t('inc.bd.rv', { v: fmtRound(e2c(e.rv)) }));
  if (e.kv + e.pv > 0) lines.push(t('inc.bd.kvpv', { v: fmtRound(e2c(e.kv + e.pv)) }));
  if (e.av > 0) lines.push(t('inc.bd.av', { v: fmtRound(e2c(e.av)) }));
  if (e.tax > 0) lines.push(t('inc.bd.tax', { v: fmtRound(e2c(e.tax)) }));
  let s = t('inc.breakdown', { gross: fmtRound(e2c(e.gross)), lines: lines.join(' · ') || '−0 €', net: fmtRound(e2c(e.net)) });
  if (e.taxClass) s += ` (${t('inc.bd.class', { c: ['I', 'II', 'III', 'IV', 'V', 'VI'][e.taxClass - 1] })})`;
  if (kind === 'werkstudent') s += `\n${t('inc.bd.wsNote')}`;
  return s;
}

/** Brüt/net ve aylık/yıllık seçimli tutar girişi + canlı brüt→net kırılımı. */
export function AmountFields({ kind, ctx, value, onChange, showBasis = true, labelOverride }: {
  kind: IncomeKind; ctx: IncomeCtx; value: AmountState; onChange: (v: AmountState) => void;
  showBasis?: boolean; labelOverride?: string;
}) {
  const resolved = useMemo(() => {
    if (value.amountCents === undefined || value.amountCents <= 0) return null;
    return resolveIncome(kind, ctx, { basis: value.basis, period: value.period, amountCents: value.amountCents });
  }, [kind, ctx, value.basis, value.period, value.amountCents]);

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
          onChange({ ...value, period, amountCents: a === undefined ? undefined : period === 'yearly' ? a * 12 : Math.round(a / 12) });
        }} />
      <MoneyField key={`${value.basis}-${value.period}`} label={label} cents={value.amountCents}
        onChange={(amountCents) => onChange({ ...value, amountCents })} />
      {resolved && kind !== 'ug_dividend' ? <Banner tone="info" text={breakdownText(resolved.breakdown, kind)} /> : null}
      {resolved && kind === 'ug_dividend' ? (
        <Banner tone="info" text={t('amt.summary', { gross: fmtRound(resolved.grossMonthlyCents), net: fmtRound(resolved.netMonthlyCents) })} />
      ) : null}
    </View>
  );
}
