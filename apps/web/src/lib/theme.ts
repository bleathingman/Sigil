export const THEME_COOKIE = 'sigil-theme';
export type Theme = 'dark' | 'light';

export function parseTheme(value: string | undefined): Theme {
  return value === 'light' ? 'light' : 'dark';
}
