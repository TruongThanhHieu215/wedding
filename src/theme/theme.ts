import { createTheme, responsiveFontSizes, type PaletteMode } from '@mui/material';
import { viVN as coreViVN } from '@mui/material/locale';
import type {} from '@mui/x-data-grid/themeAugmentation';
import { viVN as gridViVN } from '@mui/x-data-grid/locales';

export const SIDEBAR_WIDTH = 248;
export const BOTTOM_NAV_HEIGHT = 64;

/** Product name shown on the sign-in page, the sidebar (before a couple name is set) and the tab title. */
export const APP_NAME = 'Wedding';

/** Display face, used only for the couple's name and the product name (typography h1). */
export const SERIF = '"Cormorant Garamond", Georgia, serif';

/**
 * Palette drawn from a Vietnamese wedding: lacquer red (sơn son) for actions,
 * gold leaf for money, cool neutrals so the two accents carry meaning.
 */
const TOKENS = {
  light: { primary: '#a3243b', gold: '#9a6f14', ink: '#1f2333', muted: '#5f6475', bg: '#f3f4f6', paper: '#ffffff', line: '#e3e5ea', groom: '#2f6690' },
  dark: { primary: '#e46c80', gold: '#d9ae55', ink: '#eceef3', muted: '#a3a8b5', bg: '#14161b', paper: '#1c1f27', line: '#2b2f39', groom: '#7fb0d8' },
} as const;

/**
 * One type scale for the whole app, in the range admin products such as GitHub, Stripe
 * and Google use: 14px for UI text and table cells, 16px for reading text, 12px for meta.
 *
 *   h1 56 serif   couple / product name      h4 24   page title
 *   h2 48         countdown                  h5 20   section title
 *   h3 32         key figure                 h6 16   card title
 *   body1 16, body2 14, subtitle1 16/600, subtitle2 14/600, caption 12, button 14
 *
 * responsiveFontSizes scales h1–h6 down on small screens.
 */
const typography = {
  fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
  htmlFontSize: 16,
  fontSize: 14,
  h1: { fontFamily: SERIF, fontWeight: 600, fontSize: '3.5rem', lineHeight: 1.05 },
  h2: { fontWeight: 700, fontSize: '3rem', lineHeight: 1, letterSpacing: '-0.02em' },
  h3: { fontWeight: 700, fontSize: '2rem', lineHeight: 1.15, letterSpacing: '-0.01em' },
  h4: { fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.3 },
  h5: { fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.4 },
  h6: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.5 },
  subtitle1: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.5 },
  subtitle2: { fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.5 },
  body1: { fontSize: '1rem', lineHeight: 1.5 },
  body2: { fontSize: '0.875rem', lineHeight: 1.5 },
  caption: { fontSize: '0.75rem', lineHeight: 1.5 },
  button: { fontSize: '0.875rem', fontWeight: 600, textTransform: 'none' as const, letterSpacing: 0 },
};

export function buildTheme(mode: PaletteMode) {
  const t = TOKENS[mode];
  const light = mode === 'light';
  const theme = createTheme(
    {
      palette: {
        mode,
        primary: { main: t.primary, contrastText: '#fff' },
        secondary: { main: t.gold, contrastText: '#fff' },
        success: { main: light ? '#2f7d56' : '#5fbf8c' },
        warning: { main: light ? '#b7791f' : '#e0a84a' },
        error: { main: light ? '#c4372b' : '#f07a6e' },
        info: { main: t.groom },
        background: { default: t.bg, paper: t.paper },
        divider: t.line,
        text: { primary: t.ink, secondary: t.muted },
      },
      shape: { borderRadius: 10 },
      typography,
      components: {
        MuiCssBaseline: {
          styleOverrides: {
            body: { fontVariantNumeric: 'tabular-nums' },
            '@media (prefers-reduced-motion: reduce)': {
              '*, *::before, *::after': { transitionDuration: '0.01ms !important', animationDuration: '0.01ms !important' },
            },
          },
        },
        MuiCard: {
          defaultProps: { variant: 'outlined' },
          styleOverrides: { root: { borderRadius: 14 } },
        },
        MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
        MuiButton: { defaultProps: { disableElevation: true } },
        MuiButtonBase: {
          styleOverrides: {
            root: ({ theme }) => ({ '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 } }),
          },
        },
        // Tables: 14px cells, header in 14px semibold secondary text (sentence case, no caps).
        MuiTableCell: {
          styleOverrides: {
            head: ({ theme }) => ({ ...theme.typography.subtitle2, color: theme.palette.text.secondary }),
          },
        },
        MuiDataGrid: {
          defaultProps: { density: 'standard', disableRowSelectionOnClick: true, pageSizeOptions: [25, 50, 100] },
          styleOverrides: {
            root: ({ theme }) => ({ border: 0, ...theme.typography.body2, '--DataGrid-containerBackground': theme.palette.background.paper }),
            columnHeaderTitle: ({ theme }) => ({ ...theme.typography.subtitle2, color: theme.palette.text.secondary }),
          },
        },
        MuiTextField: { defaultProps: { size: 'small' } },
        MuiSelect: { defaultProps: { size: 'small' } },
        MuiTab: { styleOverrides: { root: { minHeight: 48 } } },
        MuiBottomNavigationAction: {
          // Keep the selected label the same size so five labels fit on a phone.
          styleOverrides: {
            root: { minWidth: 0, paddingInline: 4 },
            label: ({ theme }) => ({ ...theme.typography.caption, fontWeight: 600, whiteSpace: 'nowrap', '&.Mui-selected': { fontSize: theme.typography.caption.fontSize } }),
          },
        },
      },
    },
    coreViVN,
    gridViVN,
  );
  return responsiveFontSizes(theme, { variants: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] });
}
