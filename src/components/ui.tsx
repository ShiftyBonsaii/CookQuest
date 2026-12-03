import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useScrollToTop } from 'expo-router';
import React, { useRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useTheme } from '../lib/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

let hapticsOn = true;
/** Turned on or off from Settings (stored per device). */
export function setHaptics(on: boolean) {
  hapticsOn = on;
}
export function hapticsEnabled() {
  return hapticsOn && Platform.OS !== 'web';
}

export function tap() {
  if (hapticsEnabled()) Haptics.selectionAsync().catch(() => {});
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  return <Ionicons name={name} size={size} color={color ?? t.ink} />;
}

/** The Cookaroo: CookQuest's own coin. A gold disc with a bold C. */
export function Coin({ size = 18 }: { size?: number }) {
  const t = useTheme();
  const ring = Math.max(1.5, size * 0.09);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#f5c542',
        borderWidth: ring,
        borderColor: '#1c1c1c',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: ring * 0.6,
          right: ring * 0.6,
          top: ring * 0.6,
          bottom: ring * 0.6,
          borderRadius: size,
          borderWidth: Math.max(0.75, size * 0.035),
          borderColor: 'rgba(28,28,28,0.35)',
        }}
      />
      <Text style={{ fontFamily: t.font.display, fontSize: size * 0.56, lineHeight: size * 0.66, color: '#1c1c1c', includeFontPadding: false, marginTop: -size * 0.02 }}>C</Text>
    </View>
  );
}

type TxtVariant = 'body' | 'small' | 'label' | 'title' | 'h1' | 'h2' | 'mute' | 'display';

export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: TxtVariant }) {
  const t = useTheme();
  const base: Record<TxtVariant, TextStyle> = {
    body: { fontFamily: t.font.regular, fontSize: 15, color: t.ink, lineHeight: 22 },
    small: { fontFamily: t.font.regular, fontSize: 13, color: t.mute, lineHeight: 18 },
    mute: { fontFamily: t.font.regular, fontSize: 15, color: t.mute, lineHeight: 21 },
    label: { fontFamily: t.font.semibold, fontSize: 15, color: t.ink },
    title: { fontFamily: t.font.display, fontSize: 24, color: t.ink, lineHeight: 30 },
    h2: { fontFamily: t.font.bold, fontSize: 18, color: t.ink },
    h1: { fontFamily: t.font.display, fontSize: 36, color: t.ink, lineHeight: 42, textTransform: 'uppercase' },
    display: { fontFamily: t.font.display, fontSize: 44, color: t.ink, lineHeight: 50 },
  };
  return <Text {...rest} style={[base[variant], style]} />;
}

export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  style,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  footer?: React.ReactNode;
}) {
  const t = useTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Tapping the tab you're already on scrolls back to the top.
  useScrollToTop(scrollRef as Parameters<typeof useScrollToTop>[0]);
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: t.bg }}>
      {/* Pushes the screen up when the on-screen keyboard opens, so inputs stay visible. */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        style={{ flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }}
      >
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[{ padding: 18, paddingBottom: 40 }, style]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, style]}>{children}</View>
        )}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Rounded pill button. */
export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  loading,
  style,
  small,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
  icon?: IconName | 'coin';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const t = useTheme();
  const colors = {
    primary: { bg: t.acc, fg: t.onAcc, border: t.acc },
    secondary: { bg: t.card, fg: t.ink, border: t.line },
    ghost: { bg: 'transparent', fg: t.accInk, border: 'transparent' },
    danger: { bg: t.card, fg: t.dark ? '#ff8a8a' : '#c02626', border: t.line },
    dark: { bg: t.night, fg: t.onNight, border: t.night },
  }[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: kind === 'secondary' || kind === 'danger' ? 1.5 : 0,
          borderRadius: t.r(999),
          minHeight: small ? 40 : 52,
          paddingVertical: small ? 8 : 13,
          paddingHorizontal: small ? 16 : 22,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: off ? 0.5 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={colors.fg} /> : icon === 'coin' ? <Coin size={small ? 17 : 19} /> : icon ? <Icon name={icon} size={small ? 17 : 19} color={colors.fg} /> : null}
      <Text style={{ color: colors.fg, fontFamily: t.font.semibold, fontSize: small ? 14 : 15 }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, style, color }: { name: IconName; onPress: () => void; label: string; style?: StyleProp<ViewStyle>; color?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => [
        { width: 44, height: 44, borderRadius: t.r(22), backgroundColor: t.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Icon name={name} size={21} color={color} />
    </Pressable>
  );
}

export function Card({
  children,
  style,
  onPress,
  pointerEvents,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: PressableProps['onPress'];
  pointerEvents?: 'auto' | 'none';
}) {
  const t = useTheme();
  const s: ViewStyle = {
    backgroundColor: t.card,
    borderRadius: t.r(24),
    borderWidth: t.style === 'classic' ? 0 : 2,
    borderColor: t.line,
    padding: 16,
  };
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s, { opacity: pressed ? 0.85 : 1 }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[s, style, pointerEvents ? { pointerEvents } : null]}>{children}</View>;
}

export function Chip({ label, active, onPress, small }: { label: string; active?: boolean; onPress?: () => void; small?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress?.();
      }}
      disabled={!onPress}
      style={{
        paddingHorizontal: small ? 10 : 18,
        paddingVertical: small ? 3 : 0,
        minHeight: small ? undefined : 40,
        justifyContent: 'center',
        borderRadius: t.r(999),
        backgroundColor: active ? (t.dark ? t.ink : t.night) : small ? t.accSoft : t.card,
      }}
    >
      <Text style={{ fontFamily: active ? t.font.semibold : t.font.regular, fontSize: small ? 12 : 14, color: active ? (t.dark ? t.bg : t.onNight) : small ? t.accDark : t.ink }}>{label}</Text>
    </Pressable>
  );
}

export function Checkbox({ checked, onChange, size = 26 }: { checked: boolean; onChange: () => void; size?: number }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      hitSlop={10}
      onPress={() => {
        tap();
        onChange();
      }}
      style={{
        width: size,
        height: size,
        borderRadius: t.r(8),
        borderWidth: 2,
        borderColor: checked ? t.night : t.dark ? '#555555' : '#c8c8c8',
        backgroundColor: checked ? t.night : t.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {checked ? <Ionicons name="checkmark" size={size - 8} color={t.acc} /> : null}
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: t.r(999), padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={{
              flex: 1,
              minHeight: 38,
              justifyContent: 'center',
              borderRadius: t.r(999),
              alignItems: 'center',
              backgroundColor: on ? (t.dark ? t.ink : t.night) : 'transparent',
            }}
          >
            <Text style={{ fontFamily: on ? t.font.semibold : t.font.regular, fontSize: 14, color: on ? (t.dark ? t.bg : t.onNight) : t.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Input({ style, multiline, ...rest }: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput
      placeholderTextColor={t.mute}
      multiline={multiline}
      {...rest}
      style={[
        {
          backgroundColor: t.card,
          color: t.ink,
          borderRadius: t.r(multiline ? 20 : 26),
          borderWidth: 1.5,
          borderColor: t.line,
          paddingHorizontal: 18,
          paddingVertical: 13,
          fontFamily: t.font.regular,
          fontSize: 15,
          textAlignVertical: multiline ? 'top' : 'center',
          minWidth: 0,
        },
        style,
      ]}
    />
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6, marginBottom: 14 }}>
      <Txt variant="label">{label}</Txt>
      {children}
      {hint ? <Txt variant="small">{hint}</Txt> : null}
    </View>
  );
}

export function Stepper({ value, onChange, min = 1, max = 99 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const t = useTheme();
  const btn = (icon: IconName, delta: number) => (
    <Pressable
      accessibilityLabel={delta > 0 ? 'More' : 'Fewer'}
      onPress={() => {
        tap();
        // From an in-between amount (e.g. 4.5), go to the next whole number.
        const next = Number.isInteger(value) ? value + delta : delta > 0 ? Math.ceil(value) : Math.floor(value);
        onChange(Math.max(min, Math.min(max, next)));
      }}
      style={{ width: 40, height: 40, borderRadius: t.r(20), backgroundColor: t.surf, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {btn('remove', -1)}
      <Text style={{ fontFamily: t.font.display, fontSize: 20, color: t.ink, minWidth: 22, textAlign: 'center' }}>{Math.round(value * 10) / 10}</Text>
      {btn('add', 1)}
    </View>
  );
}

export function TopBar({ title, onBack, right }: { title?: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 10 }}>
      {onBack ? <IconButton name="chevron-back" label="Back" onPress={onBack} /> : null}
      {title ? (
        <Txt variant="title" style={{ flex: 1, fontSize: 22, textTransform: 'uppercase' }} numberOfLines={1}>
          {title}
        </Txt>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {right}
    </View>
  );
}

export function ProgressBar({ value, color, height = 10 }: { value: number; color?: string; height?: number }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: height, backgroundColor: t.dark ? '#333333' : '#e4e4e4', overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', borderRadius: height, backgroundColor: color ?? t.acc }} />
    </View>
  );
}

export function Banner({ text, kind = 'info', action }: { text: string; kind?: 'info' | 'error'; action?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        backgroundColor: kind === 'error' ? (t.dark ? '#3a1d1d' : '#fdecec') : t.accSoft,
        borderRadius: t.r(20),
        padding: 14,
        gap: 8,
        marginBottom: 12,
      }}
    >
      <Txt style={{ color: kind === 'error' ? (t.dark ? '#ffb4b4' : '#a32020') : t.dark ? t.ink : '#1c1c1c', fontFamily: t.font.semibold }}>{text}</Txt>
      {action}
    </View>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});

/** A big tappable choice with a title and a line of explanation. */
export function Option({ title, text, on, onPress, surface }: { title: string; text?: string; on: boolean; onPress: () => void; surface?: boolean }) {
  const t = useTheme();
  const bg = surface ? t.surf : t.card;
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderWidth: 2,
        borderColor: on ? t.ink : bg,
        backgroundColor: bg,
        borderRadius: t.r(20),
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="label">{title}</Txt>
        {text ? <Txt variant="small">{text}</Txt> : null}
      </View>
      {on ? <Icon name="checkmark-circle" size={22} color={t.ink} /> : null}
    </Pressable>
  );
}
