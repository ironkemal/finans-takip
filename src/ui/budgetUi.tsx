import { Pressable, View } from 'react-native';
import type { BudgetLine } from '../domain/budget';
import { addMonths, ymMonth, ymYear } from '../domain/months';
import { t } from '../i18n';
import { MONTHS_TR } from '../i18n/months';
import type { TrKey } from '../i18n/tr';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FieldLabel, Row, Txt, useMoney } from './kit';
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
  const { m } = useMoney();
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
      right={<Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{sign}{m(l.cents)}</Txt>}
    />
  );
  const wrap = { paddingVertical: 8, paddingHorizontal: 4, borderRadius: 8 };
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [wrap, pressed && { backgroundColor: c.sunken }]}>{body}</Pressable>
  ) : <View style={wrap}>{body}</View>;
}

/** ‹ Ay Yıl › geçişi; ok düğmeleri 40 dp. `label` verilirse ay yerine o yazılır (ör. yıl). */
export function MonthSwitch({ value, onPrev, onNext, label }: { value: string; onPrev: () => void; onNext: () => void; label?: string }) {
  const c = useTheme();
  const arrow = (name: 'chevron-back' | 'chevron-forward', onPress: () => void, a11y: string) => (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.sunken : 'transparent' })}>
      <Ionicons name={name} size={20} color={c.ink} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1 }}>
      {arrow('chevron-back', onPrev, t('ui.prev'))}
      <Txt style={{ fontWeight: '700', fontSize: 16 }}>{label ?? monthLabel(value)}</Txt>
      {arrow('chevron-forward', onNext, t('ui.next'))}
    </View>
  );
}

/** Ay seçici (‹ Eylül 2026 ›), değer "YYYY-MM". */
export function MonthField({ label, value, onChange, min }: { label: string; value: string; onChange: (ym: string) => void; min?: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <FieldLabel label={label} />
      <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: space.xs, paddingVertical: 2, backgroundColor: c.card }}>
        <MonthSwitch value={value} onPrev={() => { const p = addMonths(value, -1); if (!min || p >= min) onChange(p); }}
          onNext={() => onChange(addMonths(value, 1))} />
      </View>
    </View>
  );
}
