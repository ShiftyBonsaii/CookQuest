import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useStore } from './store';

export const ACCENTS = [
  { name: 'Tomato', value: '#e0522f' },
  { name: 'Berry', value: '#d63a6a' },
  { name: 'Basil', value: '#2f9e5b' },
  { name: 'Ocean', value: '#2c7be0' },
  { name: 'Grape', value: '#7a4ee0' },
  { name: 'Mustard', value: '#d99a1e' },
];

export interface Theme {
  dark: boolean;
  bg: string;
  surf: string;
  card: string;
  ink: string;
  mute: string;
  line: string;
  acc: string;
  accDark: string;
  accSoft: string;
  onAcc: string;
  good: string;
  gold: string;
  goldSoft: string;
  xp: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: number[]): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex(x.map((v, i) => v + (y[i] - v) * t));
}

export function isHex(s: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());
}

export function makeTheme(dark: boolean, accent: string): Theme {
  const acc = isHex(accent) ? accent : '#e0522f';
  const bg = dark ? '#121211' : '#ffffff';
  return {
    dark,
    bg,
    surf: dark ? '#1f1e1c' : '#f3f2f0',
    card: dark ? '#1a1a19' : '#ffffff',
    ink: dark ? '#f3f1ee' : '#1b1a19',
    mute: dark ? '#a3a09a' : '#6b6864',
    line: dark ? '#353330' : '#e3e0dc',
    acc,
    accDark: mix(acc, '#000000', 0.35),
    accSoft: mix(acc, bg, dark ? 0.8 : 0.86),
    onAcc: '#ffffff',
    good: '#2fae5b',
    gold: dark ? '#f2c14e' : '#b7791f',
    goldSoft: dark ? '#3a3220' : '#fdf3d7',
    xp: dark ? '#ff9f43' : '#e0781f',
  };
}

const ThemeCtx = createContext<Theme>(makeTheme(false, '#e0522f'));

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const { prefs } = useStore();
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && system === 'dark');
  const theme = useMemo(() => makeTheme(dark, prefs.accent), [dark, prefs.accent]);
  return <ThemeCtx.Provider value={theme}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeCtx);
}

export const FONT = {
  regular: 'Nunito_500Medium',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
};
