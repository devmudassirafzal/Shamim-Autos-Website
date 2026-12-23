'use client';

import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { isLightTheme, onThemeChange, toggleTheme } from '@/lib/preferences';

export function ThemeToggle() {
  const light = useSyncExternalStore(onThemeChange, isLightTheme, () => false);
  const Icon = light ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex min-h-11 items-center gap-2 text-muted transition-colors type-small hover:text-neon"
    >
      <Icon className="size-4" aria-hidden />
      {light ? 'Dark theme' : 'Light theme'}
    </button>
  );
}
