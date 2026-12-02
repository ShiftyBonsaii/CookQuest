import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import type { TKey } from './i18n';
import { useStore } from './store';

import type { Section, ShopState, StyleId } from './types';
export type { Section, StyleId };

export interface Fonts {
  regular: string;
  semibold: string;
  bold: string;
  heavy: string;
  black: string;
}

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
  style: StyleId;
  font: Fonts;
  /** Corner radius for this style (pixel style is square). */
  r: (n: number) => number;
  /** Section headings, renamed by some styles. */
  title: (section: Section) => TKey;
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

export const FONT: Fonts = {
  regular: 'Nunito_500Medium',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
};

const PIXEL_FONT: Fonts = {
  regular: 'PixelifySans_400Regular',
  semibold: 'PixelifySans_500Medium',
  bold: 'PixelifySans_600SemiBold',
  heavy: 'PixelifySans_700Bold',
  black: 'PixelifySans_700Bold',
};

const DINER_FONT: Fonts = { ...FONT, heavy: 'Righteous_400Regular', black: 'Righteous_400Regular' };

const DEFAULT_TITLES: Record<Section, TKey> = {
  recipes: 'recipes.title',
  stash: 'stash.title',
  stats: 'stats.title',
  me: 'tab.me',
};
const PIXEL_TITLES: Record<Section, TKey> = {
  recipes: 'pixel.recipes',
  stash: 'pixel.stash',
  stats: 'pixel.stats',
  me: 'pixel.me',
};

export function makeTheme(dark: boolean, accent: string, style: StyleId = 'classic'): Theme {
  if (style === 'pixel') {
    const acc = dark ? '#d9763a' : '#9c3b1b';
    const bg = dark ? '#1d1912' : '#efe0b9';
    return {
      dark,
      bg,
      surf: dark ? '#2a241a' : '#e4d09f',
      card: dark ? '#241f16' : '#f8ecca',
      ink: dark ? '#f1e3c2' : '#3a2814',
      mute: dark ? '#b4a27c' : '#7a6240',
      line: dark ? '#4a3e2a' : '#b8995e',
      acc,
      accDark: mix(acc, '#000000', 0.35),
      accSoft: mix(acc, bg, 0.78),
      onAcc: '#fff6e0',
      good: '#4d8a2f',
      gold: dark ? '#f2c14e' : '#a8740f',
      goldSoft: dark ? '#3a3220' : '#f3dc9a',
      xp: dark ? '#f2c14e' : '#b8620f',
      style,
      font: PIXEL_FONT,
      r: (n) => (n >= 999 ? 2 : Math.min(n, 2)),
      title: (sec) => PIXEL_TITLES[sec],
    };
  }
  if (style === 'diner') {
    const acc = '#d8323c';
    const bg = dark ? '#10201b' : '#d5efe5';
    return {
      dark,
      bg,
      surf: dark ? '#1a2e27' : '#bfe5d6',
      card: dark ? '#16261f' : '#fdf6ec',
      ink: dark ? '#f4efe6' : '#24201d',
      mute: dark ? '#9fbfb2' : '#5c6e66',
      line: dark ? '#2e4a3f' : '#9fd4c0',
      acc,
      accDark: mix(acc, '#000000', 0.3),
      accSoft: mix(acc, dark ? '#16261f' : '#fdf6ec', 0.82),
      onAcc: '#ffffff',
      good: '#1f9e6a',
      gold: dark ? '#f2c14e' : '#b7791f',
      goldSoft: dark ? '#3a3220' : '#fbeec4',
      xp: '#d8323c',
      style,
      font: DINER_FONT,
      r: (n) => (n >= 999 ? n : n + 4),
      title: (sec) => DEFAULT_TITLES[sec],
    };
  }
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
    style: 'classic',
    font: FONT,
    r: (n) => n,
    title: (sec) => DEFAULT_TITLES[sec],
  };
}

const ThemeCtx = createContext<Theme>(makeTheme(false, '#e0522f'));

/** The style in use for a section (or the whole app when no section). */
export function styleFor(shop: Pick<ShopState, 'appStyle' | 'sectionStyles'> | undefined, section?: Section): StyleId {
  return (section && shop?.sectionStyles?.[section]) || shop?.appStyle || 'classic';
}

export function ThemeProvider({ children, section }: { children: React.ReactNode; section?: Section }) {
  const system = useColorScheme();
  const { prefs, profile } = useStore();
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && system === 'dark');
  const style = styleFor(profile.shop, section);
  const theme = useMemo(() => makeTheme(dark, prefs.accent, style), [dark, prefs.accent, style]);
  return <ThemeCtx.Provider value={theme}>{children}</ThemeCtx.Provider>;
}

/** Wrap a screen so it uses the style picked for its section. */
export function withSection<P extends object>(section: Section, Screen: React.ComponentType<P>) {
  function Sectioned(props: P) {
    return (
      <ThemeProvider section={section}>
        <Screen {...props} />
      </ThemeProvider>
    );
  }
  Sectioned.displayName = `Section(${section})`;
  return Sectioned;
}

export function useTheme(): Theme {
  return useContext(ThemeCtx);
}
