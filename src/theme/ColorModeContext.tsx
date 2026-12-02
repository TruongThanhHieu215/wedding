import { CssBaseline, ThemeProvider, type PaletteMode } from '@mui/material';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { buildTheme } from './theme';

const KEY = 'wm.colorMode';
const ColorModeContext = createContext({ mode: 'light' as PaletteMode, toggle: () => {} });

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<PaletteMode | null>(() => localStorage.getItem(KEY) as PaletteMode | null);
  // Light unless the person switched to dark themselves; the OS setting is ignored.
  const effective: PaletteMode = mode ?? 'light';
  const theme = useMemo(() => buildTheme(effective), [effective]);

  const value = useMemo(
    () => ({
      mode: effective,
      toggle: () => {
        const next = effective === 'light' ? 'dark' : 'light';
        localStorage.setItem(KEY, next);
        setMode(next);
      },
    }),
    [effective],
  );

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export const useColorMode = () => useContext(ColorModeContext);
