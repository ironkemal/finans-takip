import { Pressable, View } from 'react-native';
import type { BudgetLine } from '../domain/budget';
import { fmt } from '../domain/money';
import { addMonths, ymMonth, ymYear } from '../domain/months';
import { t } from '../i18n';
import { MONTHS_TR } from '../i18n/months';
import type { TrKey } from '../i18n/tr';
import { FieldLabel, Row, Txt } from './kit';
import { space, useTheme } from './theme';

export const monthLabel = (ym: string) => `${MONTHS_TR[ymMonth(ym) - 1]} ${ymYear(ym)}`;
export const monthShort = (ym: string) => MONTHS_TR[ymMonth(ym) - 1].slice(0, 3);

/** Otomatik satır etiketlerini çevirir (ins:student → "Öğrenci sağlık sigortası"). */
export function lineLabel(l: BudgetLine): string {
  if (l.label.startsWith('ins:')) {
    return t(`ins.${l.label.slice(4)}` as TrKey) + (l.owner === 'partner' ? t('ins.partnerSuffix') : '');
  }
  if (l.label === 'reserve') return t('home.reserveSection');
  return l.label;
}

export function lineTag(l: BudgetLine): string | null {
  if (l.tag === 'actual') return t('home.actualTag');
  if (l.tag === 'auto') return t('home.autoTag');
  if (l.tag === 'scenario') return t('home.scenarioTag');
  if (l.spread) return t('home.spreadTag');
  return null;
}

export function LineRow({ l, onPress, sign = '' }: { l: BudgetLine; onPress?: () => void; sign?: string }) {
  const c = useTheme();
  const tag = lineTag(l);
  const body = (
    <Row
      left={<View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 }}>
        <View style={{ flexShrink: 1 }}>
          <Txt>{lineLabel(l)}</Txt>
          {l.workMonth ? <Txt variant="muted">{t('home.workMonth', { month: monthLabel(l.workMonth) })}</Txt> : null}
        </View>
        {tag ? <Txt variant="muted" color={l.tag === 'scenario' ? c.warn : l.tag === 'actual' ? c.good : undefined}>· {tag}</Txt> : null}
      </View>}
      right={<Txt style={{ fontWeight: '600' }}>{sign}{fmt(l.cents)}</Txt>}
    />
  );
  return onPress ? <Pressable onPress={onPress} hitSlop={4}>{body}</Pressable> : body;
}

export function MonthSwitch({ value, onPrev, onNext }: { value: string; onPrev: () => void; onNext: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1 }}>
      <Pressable onPress={onPrev} hitSlop={14} accessibilityLabel="önceki ay"><Txt variant="h2">‹</Txt></Pressable>
      <Txt variant="label">{monthLabel(value)}</Txt>
      <Pressable onPress={onNext} hitSlop={14} accessibilityLabel="sonraki ay"><Txt variant="h2">›</Txt></Pressable>
    </View>
  );
}

/** Ay seçici (‹ Eylül 2026 ›), değer "YYYY-MM". */
export function MonthField({ label, value, onChange, min }: { label: string; value: string; onChange: (ym: string) => void; min?: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <FieldLabel label={label} />
      <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingHorizontal: space.md, paddingVertical: 10, backgroundColor: c.card }}>
        <MonthSwitch value={value} onPrev={() => { const p = addMonths(value, -1); if (!min || p >= min) onChange(p); }}
          onNext={() => onChange(addMonths(value, 1))} />
      </View>
    </View>
  );
}
