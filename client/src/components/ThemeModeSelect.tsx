import { RiArrowDownSLine } from '@remixicon/react';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import type { ThemeMode } from '../types';

export const ThemeModeSelect = () => {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const value = mounted ? ((theme as ThemeMode | undefined) ?? 'system') : 'system';

  return (
    <div className="relative">
      <label className="sr-only" htmlFor="theme-mode-select">
        Theme mode
      </label>
      <select
        id="theme-mode-select"
        className="h-10 min-w-[130px] appearance-none rounded-md border border-input bg-background py-2 pl-3 pr-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={value}
        onChange={(event) => setTheme(event.currentTarget.value)}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
      <RiArrowDownSLine className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
};
