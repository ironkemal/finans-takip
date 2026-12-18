import { Children, isValidElement, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Alert, Pressable, ScrollView, Switch, Text, TextInput, View,
  type KeyboardTypeOptions, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { t } from '../i18n';
import { dateToIso, formatDateDe, isIsoDate } from '../domain/dates';
import { centsToInput, fmt, fmtRound, formatAmountInput, parseAmountInput, type Cents } from '../domain/money';
import { useTaxInput } from '../state/useTaxInput';
import { elevation, radius, serif, space, useTheme } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const c = useTheme();
  return <Ionicons name={name} size={size} color={color ?? c.ink} />;
}

/** Tutar biçimlendirici: Ayarlar > "Tutarları gizle" açıksa •••• gösterir. */
export function useMoney() {
  const hidden = useTaxInput((s) => s.prefs.hideAmounts);
  const mask = '•••• €';
  return {
    hidden,
    m: (c: Cents) => (hidden ? mask : fmt(c)),
    r: (c: Cents) => (hidden ? mask : fmtRound(c)),
  };
}

export function Screen({ children, scroll = true, bottomPad = space.xxl }: { children: ReactNode; scroll?: boolean; bottomPad?: number }) {
  const c = useTheme();
  const inner = scroll ? (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: bottomPad, gap: space.md }} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, padding: space.lg, gap: space.md }}>{children}</View>
  );
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>{inner}</SafeAreaView>;
}

type Variant = 'title' | 'h2' | 'body' | 'muted' | 'label';
export function Txt({ children, variant = 'body', style, color, numberOfLines }: {
  children: ReactNode; variant?: Variant; style?: StyleProp<TextStyle>; color?: string; numberOfLines?: number;
}) {
  const c = useTheme();
  const base: Record<Variant, TextStyle> = {
    title: { fontFamily: serif, fontSize: 30, fontWeight: '700', color: c.ink, letterSpacing: -0.5 },
    h2: { fontFamily: serif, fontSize: 20, fontWeight: '700', color: c.ink },
    body: { fontSize: 15, lineHeight: 22, color: c.ink },
    muted: { fontSize: 13, lineHeight: 19, color: c.muted },
    label: { fontSize: 12, fontWeight: '700', color: c.muted, textTransform: 'uppercase', letterSpacing: 1 },
  };
  return <Text numberOfLines={numberOfLines} style={[base[variant], color ? { color } : null, style]}>{children}</Text>;
}

export function MoneyText({ cents, size = 28, color, signed = false }: { cents: Cents; size?: number; color?: string; signed?: boolean }) {
  const c = useTheme();
  const { m, hidden } = useMoney();
  const text = (signed && cents > 0 && !hidden ? '+' : '') + m(cents);
  return <Text style={{ fontFamily: serif, fontSize: size, fontWeight: '700', color: color ?? c.ink, fontVariant: ['tabular-nums'] }}>{text}</Text>;
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const s: ViewStyle = { backgroundColor: c.card, borderRadius: radius.lg, padding: space.lg, gap: space.sm, ...elevation(c) };
  if (onPress) return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s, style, pressed && { backgroundColor: c.sunken }]}>{children}</Pressable>;
  return <View style={[s, style]}>{children}</View>;
}

export function Button({ title, onPress, variant = 'primary', disabled, icon, compact }: {
  title: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; icon?: IconName; compact?: boolean;
}) {
  const c = useTheme();
  const bg = variant === 'primary' ? c.accent : 'transparent';
  const fg = variant === 'primary' ? c.onAccent : variant === 'danger' ? c.bad : c.accent;
  return (
    <Pressable
      accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => ({
        backgroundColor: bg, borderRadius: radius.md, paddingVertical: compact ? 10 : 14, paddingHorizontal: space.lg,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 44,
        borderWidth: variant === 'primary' ? 0 : 1, borderColor: variant === 'danger' ? c.bad : c.line,
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: compact ? 15 : 16, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
}

export function Chips<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T | undefined; onChange: (v: T) => void;
}) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={String(o.value)} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1,
              borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : c.card }}>
            <Text style={{ color: on ? c.accent : c.ink, fontWeight: on ? '700' : '500', fontSize: 14 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function InfoButton({ title, text }: { title: string; text: string }) {
  const c = useTheme();
  return (
    <Pressable onPress={() => Alert.alert(title, text)} hitSlop={10} accessibilityLabel={title}
      style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: c.muted, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700' }}>i</Text>
    </Pressable>
  );
}

export function FieldLabel({ label, info }: { label: string; info?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Txt variant="label">{label}</Txt>
      {info ? <InfoButton title={label} text={info} /> : null}
    </View>
  );
}

export function Field({ label, value, onChangeText, keyboardType, placeholder, info, hint, autoFocus, suffix }: {
  label: string; value: string; onChangeText: (s: string) => void; keyboardType?: KeyboardTypeOptions;
  placeholder?: string; info?: string; hint?: string; autoFocus?: boolean; suffix?: string;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <FieldLabel label={label} info={info} />
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderWidth: 1, borderColor: c.line,
        borderRadius: radius.md, paddingHorizontal: space.md }}>
        <TextInput
          value={value} onChangeText={onChangeText} keyboardType={keyboardType} placeholder={placeholder} autoFocus={autoFocus}
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          style={{ flex: 1, paddingVertical: 12, fontSize: 16, color: c.ink }}
        />
        {suffix ? <Text style={{ color: c.muted, fontSize: 16, marginLeft: space.sm }}>{suffix}</Text> : null}
      </View>
      {hint ? <Txt variant="muted">{hint}</Txt> : null}
    </View>
  );
}

/** Para alanı: yazarken 1.234,56 biçimine çevirir; € eki gösterir. */
export function MoneyField({ label, cents, onChange, info, hint, placeholder, autoFocus, suffix = '€' }: {
  label: string; cents: Cents | undefined; onChange: (c: Cents | undefined) => void; info?: string; hint?: string;
  placeholder?: string; autoFocus?: boolean; suffix?: string;
}) {
  const [text, setText] = useState(centsToInput(cents));
  return (
    <Field label={label} info={info} hint={hint} placeholder={placeholder ?? '0,00'} keyboardType="decimal-pad" value={text}
      autoFocus={autoFocus} suffix={suffix}
      onChangeText={(raw) => { const f = formatAmountInput(raw); setText(f); onChange(parseAmountInput(f)); }} />
  );
}

/** Sayı alanı (gün, km, yüzde): virgüllü ondalık destekler. */
export function NumberField({ label, value, onChange, info, hint, suffix, decimals = 1 }: {
  label: string; value: number; onChange: (n: number) => void; info?: string; hint?: string; suffix?: string; decimals?: number;
}) {
  const [text, setText] = useState(value === 0 ? '' : centsToInput(Math.round(value * 100)));
  return (
    <Field label={label} info={info} hint={hint} suffix={suffix} placeholder="0" keyboardType="decimal-pad" value={text}
      onChangeText={(raw) => { const f = formatAmountInput(raw, decimals); setText(f); onChange((parseAmountInput(f) ?? 0) / 100); }} />
  );
}

/** Android tarih seçici; değer ISO ("2026-12-16"), boş = seçilmedi. */
export function DateField({ label, value, onChange, optional, info, hint }: {
  label: string; value: string; onChange: (iso: string) => void; optional?: boolean; info?: string; hint?: string;
}) {
  const c = useTheme();
  const open = () => {
    const initial = isIsoDate(value) ? new Date(`${value}T12:00:00`) : new Date();
    DateTimePickerAndroid.open({
      value: initial, mode: 'date',
      onChange: (e, d) => { if (e.type === 'set' && d) onChange(dateToIso(d)); },
    });
  };
  return (
    <View style={{ gap: 6 }}>
      <FieldLabel label={label} info={info} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Pressable onPress={open} accessibilityRole="button" style={{ flex: 1, backgroundColor: c.card, borderWidth: 1, borderColor: c.line,
          borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12 }}>
          <Text style={{ fontSize: 16, color: value ? c.ink : c.muted }}>{value ? formatDateDe(value) : t('date.pick')}</Text>
        </Pressable>
        {optional && value ? (
          <Pressable onPress={() => onChange('')} accessibilityLabel={t('date.clear')} style={{ justifyContent: 'center', paddingHorizontal: space.md }}>
            <Text style={{ color: c.muted, fontSize: 18 }}>✕</Text>
          </Pressable>
        ) : null}
      </View>
      {hint ? <Txt variant="muted">{hint}</Txt> : null}
    </View>
  );
}

/** İsteğe bağlı bölüm: varsayılan kapalı. */
export function Collapsible({ title, children, startOpen = false }: { title: string; children: ReactNode; startOpen?: boolean }) {
  const c = useTheme();
  const [open, setOpen] = useState(startOpen);
  return (
    <View style={{ gap: space.md }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 }}>
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={16} color={c.accent} />
        <Text style={{ color: c.accent, fontWeight: '700', fontSize: 15 }}>{title}</Text>
      </Pressable>
      {open ? <View style={{ gap: space.md }}>{children}</View> : null}
    </View>
  );
}

export function ToggleRow({ label, value, onChange, info }: { label: string; value: boolean; onChange: (v: boolean) => void; info?: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Txt style={{ flexShrink: 1 }}>{label}</Txt>
        {info ? <InfoButton title={label} text={info} /> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.accent, false: c.line }} />
    </View>
  );
}

export function Row({ left, right, muted }: { left: ReactNode; right: ReactNode; muted?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md }}>
      <View style={{ flexShrink: 1 }}>{typeof left === 'string' ? <Txt variant={muted ? 'muted' : 'body'}>{left}</Txt> : left}</View>
      {typeof right === 'string' ? <Txt variant={muted ? 'muted' : 'body'} style={{ fontWeight: '600' }}>{right}</Txt> : right}
    </View>
  );
}

export function Banner({ text, tone = 'warn' }: { text: string; tone?: 'warn' | 'info' }) {
  const c = useTheme();
  const col = tone === 'warn' ? c.warn : c.accent;
  return (
    <View style={{ borderLeftWidth: 4, borderLeftColor: col, backgroundColor: c.card, padding: space.md, borderRadius: radius.sm }}>
      <Txt variant="muted" color={c.ink}>{text}</Txt>
    </View>
  );
}

/** Yuvarlak ikon düğmesi (44 dp dokunma alanı). */
export function IconButton({ name, onPress, label, color, tone = 'plain' }: {
  name: IconName; onPress: () => void; label: string; color?: string; tone?: 'plain' | 'soft';
}) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
        backgroundColor: pressed ? c.sunken : tone === 'soft' ? c.card : 'transparent', ...(tone === 'soft' ? elevation(c) : null) })}>
      <Ionicons name={name} size={21} color={color ?? c.ink} />
    </Pressable>
  );
}

/** Ekran başlığı: büyük başlık, isteğe bağlı alt yazı ve sağda eylemler. */
export function Header({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xs }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="title">{title}</Txt>
        {subtitle ? <Txt variant="muted">{subtitle}</Txt> : null}
      </View>
      {right ? <View style={{ flexDirection: 'row', gap: space.xs }}>{right}</View> : null}
    </View>
  );
}

/** Bölümler arası geçiş (sekme benzeri): tek seçim, eşit genişlik. */
export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const c = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.sunken, borderRadius: 12, padding: 3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 38, borderRadius: 9,
              backgroundColor: on ? c.card : 'transparent', ...(on ? elevation(c) : null) }}>
            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: on ? '700' : '500', color: on ? c.ink : c.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** İlerleme çubuğu; değer sınırı aşınca kırmızıya döner. */
export function Progress({ value, max, color, over }: { value: number; max: number; color?: string; over?: string }) {
  const c = useTheme();
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const exceeded = max > 0 && value > max;
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height: 8, borderRadius: 4, backgroundColor: c.dark ? c.line : c.sunken, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: 4, backgroundColor: exceeded ? (over ?? c.bad) : (color ?? c.accent) }} />
    </View>
  );
}

/** Yatay yığılmış çubuk: gelirin nereye gittiği. */
export function StackBar({ parts, height = 10 }: { parts: { value: number; color: string }[]; height?: number }) {
  const c = useTheme();
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  return (
    <View style={{ flexDirection: 'row', height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: c.dark ? c.line : c.sunken, gap: 2 }}>
      {total > 0 ? parts.filter((p) => p.value > 0).map((p, i) => (
        <View key={i} style={{ flex: p.value / total, backgroundColor: p.color }} />
      )) : null}
    </View>
  );
}

/** Renk noktası + etiket + değer (grafik açıklaması). */
export function Legend({ items }: { items: { color: string; label: string; value?: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: 6 }}>
      {items.map((i) => (
        <View key={i.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i.color }} />
          <Txt variant="muted">{i.label}{i.value ? ' ' : ''}{i.value ? <Txt variant="muted" style={{ fontWeight: '700' }}>{i.value}</Txt> : null}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Liste satırı: sol başlık + alt satır, sağda tutar, dokunulabilirse ok. */
export function ListRow({ title, subtitle, right, onPress, leading, rightColor }: {
  title: string; subtitle?: ReactNode; right?: string; onPress?: () => void; leading?: ReactNode; rightColor?: string;
}) {
  const c = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44, paddingVertical: 6 }}>
      {leading}
      <View style={{ flex: 1, gap: 1 }}>
        <Txt numberOfLines={2} style={{ fontWeight: '600' }}>{title}</Txt>
        {subtitle ? (typeof subtitle === 'string' ? <Txt variant="muted" numberOfLines={2}>{subtitle}</Txt> : subtitle) : null}
      </View>
      {right ? <Txt style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }} color={rightColor}>{right}</Txt> : null}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={c.muted} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ borderRadius: radius.sm, backgroundColor: pressed ? c.sunken : 'transparent' })}>
      {body}
    </Pressable>
  ) : body;
}

/** Satırları ince çizgiyle ayırır (kart içinde liste). */
export function Divided({ children }: { children: ReactNode }) {
  const c = useTheme();
  const kids = Children.toArray(children).filter(isValidElement);
  return (
    <View>
      {kids.map((k, i) => (
        <View key={k.key ?? i} style={i > 0 ? { borderTopWidth: 1, borderTopColor: c.line } : undefined}>{k}</View>
      ))}
    </View>
  );
}

/**
 * Başlığına dokununca açılıp kapanan kart: başlık + toplam her zaman görünür, ayrıntı isteğe bağlı.
 * Kapalıyken satır sayısını gösterir ki içerik olduğu belli olsun.
 */
export function SectionCard({ title, total, totalColor, count, children, startOpen = true, info, footer }: {
  title: string; total?: string; totalColor?: string; count?: number; children?: ReactNode; startOpen?: boolean; info?: string; footer?: ReactNode;
}) {
  const c = useTheme();
  const [open, setOpen] = useState(startOpen);
  const hasBody = Children.toArray(children).length > 0;
  return (
    <Card>
      <Pressable onPress={hasBody ? () => setOpen(!open) : undefined} disabled={!hasBody} accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Txt variant="h2" style={{ flexShrink: 1 }}>{title}</Txt>
          {info ? <InfoButton title={title} text={info} /> : null}
          {!open && count ? <View style={{ backgroundColor: c.sunken, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
            <Txt variant="muted" style={{ fontSize: 12 }}>{count}</Txt></View> : null}
        </View>
        {total ? <Txt variant="h2" color={totalColor} style={{ fontVariant: ['tabular-nums'] }}>{total}</Txt> : null}
        {hasBody ? <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} /> : null}
      </Pressable>
      {open && hasBody ? <View style={{ gap: 2 }}>{children}</View> : null}
      {footer}
    </Card>
  );
}

/** Küçük istatistik kutusu (etiket + değer). */
export function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.card, borderRadius: radius.md, padding: space.md, gap: 2, ...elevation(c) }}>
      <Txt variant="muted" style={{ fontSize: 12 }} numberOfLines={1}>{label}</Txt>
      <Text style={{ fontFamily: serif, fontSize: 18, fontWeight: '700', color: color ?? c.ink, fontVariant: ['tabular-nums'] }} numberOfLines={1}
        adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

/** Ayarlar satırı: ikon + başlık + açıklama + sağda kontrol. */
export function SettingRow({ icon, title, body, right, onPress }: {
  icon: IconName; title: string; body?: string; right?: ReactNode; onPress?: () => void;
}) {
  const c = useTheme();
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingVertical: 6 }}>
      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={18} color={c.accent} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Txt style={{ fontWeight: '600' }}>{title}</Txt>
        {body ? <Txt variant="muted">{body}</Txt> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={16} color={c.muted} /> : null)}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ borderRadius: radius.sm, backgroundColor: pressed ? c.sunken : 'transparent' })}>{inner}</Pressable> : inner;
}
