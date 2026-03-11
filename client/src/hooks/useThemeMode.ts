import { useTheme } from 'next-themes';
import type { ThemeMode } from '../types';

export const useThemeMode = (): [ThemeMode, (next: ThemeMode) => void] => {
  const { theme, setTheme } = useTheme();
  const current = (theme as ThemeMode | undefined) ?? 'system';
  return [current, (next: ThemeMode) => setTheme(next)];
};
