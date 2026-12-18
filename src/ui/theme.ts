import { Platform, useColorScheme, type ViewStyle } from 'react-native';
import { useTaxInput } from '../state/useTaxInput';

export interface Palette {
  dark: boolean;
  bg: string; card: string; sunken: string; ink: string; muted: string; line: string;
  accent: string; accentSoft: string; onAccent: string; warn: string; warnSoft: string; bad: string; badSoft: string; good: string;
  /** Grafiklerde sabit gider ve vergi payı için nötr tonlar. */
  fixed: string; reserve: string;
}

const light: Palette = {
  dark: false,
  bg: '#F4EFE5', card: '#FFFDF8', sunken: '#ECE6D9', ink: '#1B2B24', muted: '#5F6E65', line: '#E0D8C6',
  accent: '#1F6B4F', accentSoft: '#DCEBE2', onAccent: '#FFFFFF',
  warn: '#A8530A', warnSoft: '#F6E5D2', bad: '#A33A2B', badSoft: '#F5DED9', good: '#1F6B4F',
  fixed: '#7C8A82', reserve: '#B49A6A',
};
const dark: Palette = {
  dark: true,
  bg: '#0E1512', card: '#17211C', sunken: '#111A16', ink: '#EAF1EC', muted: '#93A69B', line: '#26342D',
  accent: '#5FC49A', accentSoft: '#1D3A2D', onAccent: '#0B1410',
  warn: '#E0993F', warnSoft: '#3A2A17', bad: '#E48B7A', badSoft: '#3D211C', good: '#5FC49A',
  fixed: '#6F8278', reserve: '#A68F62',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20 } as const;
/** Rakamlar ve başlıklar için serif; gövde sistem fontu. */
export const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

/** Ayarlar > Görünüm: Sistem / Açık / Koyu. */
export function useTheme(): Palette {
  const system = useColorScheme();
  const pref = useTaxInput((s) => s.prefs.theme);
  const mode = pref === 'system' ? system : pref;
  return mode === 'dark' ? dark : light;
}

/** Kartın yükseltisi: açıkta yumuşak gölge, koyuda kenar çizgisi (gölge koyuda görünmez). */
export function elevation(c: Palette): ViewStyle {
  return c.dark
    ? { borderWidth: 1, borderColor: c.line }
    : { borderWidth: 1, borderColor: 'transparent', boxShadow: '0 1px 2px rgba(27,43,36,0.06), 0 4px 12px rgba(27,43,36,0.05)' };
}
