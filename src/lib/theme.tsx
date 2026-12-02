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
  /** Tall condensed font for big titles and numbers. */
  display: string;
  light: string;
}

export const DEFAULT_ACCENT = '#d7f36b';
/** The old default; people who never changed it get the new lime. */
const OLD_DEFAULT = '#e0522f';

export const ACCENTS = [
  { name: 'Lime', value: '#d7f36b' },
  { name: 'Lavender', value: '#c9bff7' },
  { name: 'Peach', value: '#ffbe98' },
  { name: 'Sky', value: '#a9d8ff' },
  { name: 'Mint', value: '#a6ebc9' },
  { name: 'Berry', value: '#d63a6a' },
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
  /** Accent that is readable as text or an icon on the page and cards. */
  accInk: string;
  /** Second accent (lavender in the default look). */
  acc2: string;
  onAcc2: string;
  /** The one dark card per screen, and the tab bar. */
  night: string;
  onNight: string;
  nightMute: string;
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

/** Relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Dark or white text, whichever reads better on this colour. */
export function textOn(hex: string): string {
  return luminance(hex) > 0.35 ? '#1c1c1c' : '#ffffff';
}

export function isHex(s: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());
}

export const FONT: Fonts = {
  light: 'Poppins_300Light',
  regular: 'Poppins_400Regular',
  semibold: 'Poppins_500Medium',
  bold: 'Poppins_600SemiBold',
  heavy: 'Poppins_600SemiBold',
  black: 'Poppins_700Bold',
  display: 'Oswald_600SemiBold',
};

const PIXEL_FONT: Fonts = {
  regular: 'PixelifySans_400Regular',
  semibold: 'PixelifySans_500Medium',
  bold: 'PixelifySans_600SemiBold',
  heavy: 'PixelifySans_700Bold',
  black: 'PixelifySans_700Bold',
  display: 'PixelifySans_700Bold',
  light: 'PixelifySans_400Regular',
};

const DINER_FONT: Fonts = {
  light: 'Nunito_500Medium',
  regular: 'Nunito_500Medium',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Righteous_400Regular',
  black: 'Righteous_400Regular',
  display: 'Righteous_400Regular',
};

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
      accInk: acc,
      acc2: dark ? '#6f8f4a' : '#c7d89a',
      onAcc2: dark ? '#fff6e0' : '#3a2814',
      night: dark ? '#0f0c08' : '#3a2814',
      onNight: '#f1e3c2',
      nightMute: '#b4a27c',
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
      accInk: dark ? '#ff6b73' : acc,
      acc2: '#f6c344',
      onAcc2: '#24201d',
      night: dark ? '#0a1612' : '#24201d',
      onNight: '#f4efe6',
      nightMute: '#9fbfb2',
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
  const picked = isHex(accent) && accent.toLowerCase() !== OLD_DEFAULT ? accent : DEFAULT_ACCENT;
  const acc = picked;
  const bg = dark ? '#121212' : '#ececec';
  const card = dark ? '#1f1f1f' : '#ffffff';
  const light = luminance(acc) > 0.35;
  return {
    dark,
    bg,
    surf: dark ? '#2a2a2a' : '#ececec',
    card,
    ink: dark ? '#f2f2f2' : '#1c1c1c',
    mute: dark ? '#a8a8a8' : '#5c5c5c',
    line: dark ? '#2e2e2e' : '#e4e4e4',
    acc,
    accDark: light ? mix(acc, '#000000', 0.62) : mix(acc, '#000000', 0.3),
    accSoft: mix(acc, card, dark ? 0.78 : 0.55),
    onAcc: textOn(acc),
    accInk: dark ? (luminance(acc) < 0.12 ? mix(acc, '#ffffff', 0.35) : acc) : light ? mix(acc, '#000000', 0.62) : acc,
    acc2: '#c9bff7',
    onAcc2: '#1c1c1c',
    night: dark ? '#2d2d2d' : '#1c1c1c',
    onNight: '#ffffff',
    nightMute: '#b5b5b5',
    good: dark ? '#5fd38a' : '#1f8a4c',
    gold: dark ? '#f2c14e' : '#9a6a12',
    goldSoft: dark ? '#3a3220' : '#fbefcf',
    xp: dark ? '#ff9f43' : '#c25e0c',
    style: 'classic',
    font: FONT,
    r: (n) => n,
    title: (sec) => DEFAULT_TITLES[sec],
  };
}

const ThemeCtx = createContext<Theme>(makeTheme(false, DEFAULT_ACCENT));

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
