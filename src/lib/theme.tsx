import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'classic' | 'sumedang3d';

interface ThemeContextValue {
  mode: ThemeMode;
  isSumedang3D: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'classic',
  isSumedang3D: false,
  setMode: () => {},
  toggleMode: () => {},
});

const STORAGE_KEY = 'kec_sumedang_utara_theme';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'sumedang3d' || saved === 'classic') return saved;
    } catch {
      // ignore storage errors
    }
    return 'classic';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (mode === 'sumedang3d') {
      root.classList.add('theme-3d-sumedang');
    } else {
      root.classList.remove('theme-3d-sumedang');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, [mode]);

  const setMode = (next: ThemeMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === 'classic' ? 'sumedang3d' : 'classic'));

  return (
    <ThemeContext.Provider value={{ mode, isSumedang3D: mode === 'sumedang3d', setMode, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  return useContext(ThemeContext);
}
