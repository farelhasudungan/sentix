'use client';

import React, { useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export interface NeuToggleOption {
  value: string;
  icon?: React.ReactNode;
  label: string;
  showLabel?: boolean;
}

export interface NeuToggleProps {
  options?: [NeuToggleOption, NeuToggleOption];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  size?: 'sm' | 'md';
  className?: string;
  'aria-label'?: string;
}

const DEFAULT_OPTIONS: [NeuToggleOption, NeuToggleOption] = [
  { value: 'light', icon: <Sun className="w-3.5 h-3.5" />, label: 'Light' },
  { value: 'dark', icon: <Moon className="w-3.5 h-3.5" />, label: 'Dark' },
];

export function NeuToggle({
  options = DEFAULT_OPTIONS,
  value,
  defaultValue,
  onChange,
  size = 'sm',
  className = '',
  'aria-label': ariaLabel = 'Toggle',
}: NeuToggleProps) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? options[0].value);
  const current = controlled ? value : internal;
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === current)
  );

  function select(v: string) {
    if (!controlled) setInternal(v);
    onChange?.(v);
  }

  return (
    <div
      className={`neu-toggle ${size === 'md' ? 'neu-toggle--md' : ''} ${className}`.trim()}
      data-index={index}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      <span className="neu-toggle__thumb" aria-hidden="true" />
      {options.map((o) => {
        const active = o.value === current;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.label}
            title={o.label}
            data-active={active}
            className="neu-toggle__opt"
            onClick={() => select(o.value)}
          >
            {o.icon}
            {o.showLabel && <span>{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}

export interface NeuSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  'aria-label'?: string;
}

export function NeuSwitch({
  checked,
  onChange,
  'aria-label': ariaLabel = 'Toggle setting',
}: NeuSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-checked={checked}
      onClick={() => onChange(!checked)}
      className="neu-switch"
    >
      <span className="neu-switch__thumb" aria-hidden="true" />
    </button>
  );
}
