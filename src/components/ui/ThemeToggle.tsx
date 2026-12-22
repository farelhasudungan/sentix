'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { NeuToggle } from '@/components/ui/NeuToggle';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
}

export function ThemeToggle({ variant = 'icon' }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const showLabels = variant === 'segmented';

  return (
    <NeuToggle
      aria-label="Color theme"
      size={showLabels ? 'md' : 'sm'}
      value={theme}
      onChange={(val) => setTheme(val === 'dark' ? 'dark' : 'light')}
      options={[
        {
          value: 'light',
          icon: <Sun className="w-3.5 h-3.5" />,
          label: 'Light',
          showLabel: showLabels,
        },
        {
          value: 'dark',
          icon: <Moon className="w-3.5 h-3.5" />,
          label: 'Dark',
          showLabel: showLabels,
        },
      ]}
    />
  );
}
