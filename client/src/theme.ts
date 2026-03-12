import type { ThemeMode } from './types';

export const readThemePreference = (): ThemeMode => {
  const raw = window.localStorage.getItem('purposeai-theme');
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
};

export const applyTheme = (mode: ThemeMode): void => {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effective = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
  document.documentElement.classList.toggle('dark', effective === 'dark');
  document.documentElement.style.colorScheme = effective;
};
