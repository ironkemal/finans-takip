import { useState, type ReactNode } from 'react';
import {
  Alert, Pressable, ScrollView, Switch, Text, TextInput, View,
  type KeyboardTypeOptions, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { t } from '../i18n';
import { dateToIso, formatDateDe, isIsoDate } from '../domain/dates';
import { centsToInput, fmt, formatAmountInput, parseAmountInput, type Cents } from '../domain/money';
import { radius, serif, space, useTheme } from './theme';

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
export function Txt({ children, variant = 'body', style, color }: {
  children: ReactNode; variant?: Variant; style?: StyleProp<TextStyle>; color?: string;
}) {
  const c = useTheme();
  const base: Record<Variant, TextStyle> = {
    title: { fontFamily: serif, fontSize: 30, fontWeight: '700', color: c.ink, letterSpacing: -0.5 },
    h2: { fontFamily: serif, fontSize: 20, fontWeight: '700', color: c.ink },
    body: { fontSize: 15, lineHeight: 22, color: c.ink },
    muted: { fontSize: 13, lineHeight: 19, color: c.muted },
    label: { fontSize: 12, fontWeight: '700', color: c.muted, textTransform: 'uppercase', letterSpacing: 1 },
  };
  return <Text style={[base[variant], color ? { color } : null, style]}>{children}</Text>;
}

export function MoneyText({ cents, size = 28, color, signed = false }: { cents: Cents; size?: number; color?: string; signed?: boolean }) {
  const c = useTheme();
  const text = (signed && cents > 0 ? '+' : '') + fmt(cents);
  return <Text style={{ fontFamily: serif, fontSize: size, fontWeight: '700', color: color ?? c.ink, fontVariant: ['tabular-nums'] }}>{text}</Text>;
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const s: ViewStyle = { backgroundColor: c.card, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: c.line, gap: space.sm };
  if (onPress) return <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.85 }, style]}>{children}</Pressable>;
  return <View style={[s, style]}>{children}</View>;
}

export function Button({ title, onPress, variant = 'primary', disabled }: {
  title: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger'; disabled?: boolean;
}) {
  const c = useTheme();
  const bg = variant === 'primary' ? c.accent : 'transparent';
  const fg = variant === 'primary' ? c.onAccent : variant === 'danger' ? c.bad : c.accent;
  return (
    <Pressable
      accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => ({
        backgroundColor: bg, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: space.lg, alignItems: 'center',
        borderWidth: variant === 'primary' ? 0 : 1, borderColor: variant === 'danger' ? c.bad : c.line,
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{title}</Text>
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
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Text style={{ color: c.accent, fontWeight: '700', fontSize: 15 }}>{open ? '▾' : '▸'} {title}</Text>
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
