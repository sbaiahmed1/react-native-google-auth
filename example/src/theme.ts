import { useColorScheme } from 'react-native';

export interface Palette {
  background: string;
  card: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  code: string;
}

const light: Palette = {
  background: '#F3F5F9',
  card: '#FFFFFF',
  border: '#E3E7EE',
  text: '#14181F',
  textMuted: '#5E6878',
  // Chip text sits on the matching soft color: each pair keeps a contrast
  // ratio above 4.5:1
  accent: '#0B57D0',
  accentSoft: '#E8F0FE',
  success: '#137333',
  successSoft: '#E6F4EA',
  warning: '#8F4E00',
  warningSoft: '#FEF7E0',
  danger: '#C5221F',
  dangerSoft: '#FCE8E6',
  code: '#F3F5F9',
};

const dark: Palette = {
  background: '#0E1116',
  card: '#181C23',
  border: '#2A303A',
  text: '#F1F3F6',
  textMuted: '#9AA4B2',
  accent: '#8AB4F8',
  accentSoft: '#1B2A44',
  success: '#81C995',
  successSoft: '#16301F',
  warning: '#FDD663',
  warningSoft: '#3A2F10',
  danger: '#F28B82',
  dangerSoft: '#3B1A18',
  code: '#0E1116',
};

export function usePalette(): { palette: Palette; isDark: boolean } {
  const isDark = useColorScheme() === 'dark';
  return { palette: isDark ? dark : light, isDark };
}
