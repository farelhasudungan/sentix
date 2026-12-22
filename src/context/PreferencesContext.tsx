'use client';

import React, { createContext, useContext, useMemo, useCallback, useSyncExternalStore } from 'react';

interface PreferencesState {
  defaultAmount: string;
  exactApproval: boolean;
  showGreeks: boolean;
}

interface PreferencesContextType extends PreferencesState {
  setDefaultAmount: (amount: string) => void;
  setExactApproval: (exact: boolean) => void;
  setShowGreeks: (show: boolean) => void;
}

const STORAGE_KEY = 'sentix_prefs_v2';
const PREFS_EVENT = 'sentix-prefs-change';

const DEFAULTS: PreferencesState = {
  defaultAmount: '25',
  exactApproval: false,
  showGreeks: false,
};

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(PREFS_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(PREFS_EVENT, callback);
  };
}

function getClientRawSnapshot(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return raw;
    const legacyExact = localStorage.getItem('max_exact_approval') === 'true';
    return legacyExact ? JSON.stringify({ ...DEFAULTS, exactApproval: true }) : '';
  } catch {
    return '';
  }
}

function getServerRawSnapshot(): string {
  return '';
}

function parsePrefs(raw: string): PreferencesState {
  if (!raw) return DEFAULTS;
  try {
    const parsed = JSON.parse(raw) as Partial<PreferencesState>;
    return {
      defaultAmount:
        typeof parsed.defaultAmount === 'string' && parsed.defaultAmount
          ? parsed.defaultAmount
          : '25',
      exactApproval: Boolean(parsed.exactApproval),
      showGreeks: Boolean(parsed.showGreeks),
    };
  } catch {
    return DEFAULTS;
  }
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const raw = useSyncExternalStore(subscribe, getClientRawSnapshot, getServerRawSnapshot);
  const prefs = useMemo(() => parsePrefs(raw), [raw]);

  const update = useCallback(
    <K extends keyof PreferencesState>(key: K, value: PreferencesState[K]) => {
      const current = parsePrefs(getClientRawSnapshot());
      const next = { ...current, [key]: value };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        localStorage.setItem('max_exact_approval', String(next.exactApproval));
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event(PREFS_EVENT));
    },
    []
  );

  return (
    <PreferencesContext.Provider
      value={{
        ...prefs,
        setDefaultAmount: (a) => update('defaultAmount', a),
        setExactApproval: (e) => update('exactApproval', e),
        setShowGreeks: (g) => update('showGreeks', g),
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
