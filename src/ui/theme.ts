import { Platform, useColorScheme } from 'react-native';

export interface Palette {
  bg: string; card: string; ink: string; muted: string; line: string;
  accent: string; accentSoft: string; onAccent: string; warn: string; bad: string; good: string;
}

const light: Palette = {
  bg: '#F6F1E7', card: '#FFFDF8', ink: '#1B2B24', muted: '#66756C', line: '#E3DCCB',
  accent: '#1F6B4F', accentSoft: '#DCEBE2', onAccent: '#FFFFFF', warn: '#A8530A', bad: '#A33A2B', good: '#1F6B4F',
};
const dark: Palette = {
  bg: '#101713', card: '#18221D', ink: '#EAF1EC', muted: '#8FA398', line: '#27352E',
  accent: '#5FC49A', accentSoft: '#1E3A2E', onAccent: '#0B1410', warn: '#E0993F', bad: '#E48B7A', good: '#5FC49A',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20 } as const;
/** Rakamlar ve başlıklar için serif; gövde sistem fontu. */
export const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}
