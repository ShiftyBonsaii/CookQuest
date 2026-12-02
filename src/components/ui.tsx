import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import React from 'react';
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

export function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  return <Ionicons name={name} size={size} color={color ?? t.ink} />;
}

type TxtVariant = 'body' | 'small' | 'label' | 'title' | 'h1' | 'h2' | 'mute';

export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: TxtVariant }) {
  const t = useTheme();
  const base: Record<TxtVariant, TextStyle> = {
    body: { fontFamily: t.font.regular, fontSize: 16, color: t.ink, lineHeight: 22 },
    small: { fontFamily: t.font.semibold, fontSize: 13, color: t.mute, lineHeight: 18 },
    mute: { fontFamily: t.font.regular, fontSize: 15, color: t.mute, lineHeight: 21 },
    label: { fontFamily: t.font.bold, fontSize: 15, color: t.ink },
    title: { fontFamily: t.font.heavy, fontSize: 20, color: t.ink },
    h2: { fontFamily: t.font.heavy, fontSize: 22, color: t.ink },
    h1: { fontFamily: t.font.black, fontSize: 32, color: t.ink, lineHeight: 38 },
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
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: t.bg }}>
      {/* Pushes the screen up when the on-screen keyboard opens, so inputs stay visible. */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        style={{ flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }}
      >
        {scroll ? (
          <ScrollView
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

/** Chunky game-style button with a darker "3D" bottom edge. */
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
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const t = useTheme();
  const colors = {
    primary: { bg: t.acc, edge: t.accDark, fg: t.onAcc, border: t.acc },
    secondary: { bg: t.card, edge: t.line, fg: t.ink, border: t.line },
    ghost: { bg: 'transparent', edge: 'transparent', fg: t.acc, border: 'transparent' },
    danger: { bg: t.card, edge: t.line, fg: '#d33', border: t.line },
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
          borderWidth: kind === 'secondary' || kind === 'danger' ? 2 : 0,
          borderBottomWidth: kind === 'ghost' ? 0 : pressed ? 2 : 5,
          borderBottomColor: colors.edge,
          marginTop: pressed && kind !== 'ghost' ? 3 : 0,
          borderRadius: t.r(16),
          paddingVertical: small ? 9 : 15,
          paddingHorizontal: small ? 14 : 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: off ? 0.55 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={colors.fg} /> : icon ? <Icon name={icon} size={small ? 18 : 20} color={colors.fg} /> : null}
      <Text
        style={{
          color: colors.fg,
          fontFamily: t.font.black,
          fontSize: small ? 14 : 16,
          letterSpacing: kind === 'ghost' ? 0 : 0.6,
          textTransform: kind === 'ghost' ? 'none' : 'uppercase',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, style }: { name: IconName; onPress: () => void; label: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        { width: 42, height: 42, borderRadius: 21, backgroundColor: t.surf, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Icon name={name} size={22} />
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
    borderRadius: t.r(18),
    borderWidth: 2,
    borderColor: t.line,
    borderBottomWidth: 5,
    padding: 14,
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
        paddingHorizontal: small ? 10 : 15,
        paddingVertical: small ? 4 : 8,
        borderRadius: t.r(999),
        backgroundColor: active ? t.acc : small ? t.accSoft : t.card,
        borderWidth: small ? 0 : 2,
        borderColor: active ? t.acc : t.line,
        borderBottomWidth: small ? 0 : 4,
        borderBottomColor: active ? t.accDark : t.line,
      }}
    >
      <Text style={{ fontFamily: t.font.heavy, fontSize: small ? 13 : 15, color: active ? t.onAcc : small ? t.accDark : t.ink }}>{label}</Text>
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
        borderColor: checked ? t.good : t.line,
        backgroundColor: checked ? t.good : t.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {checked ? <Ionicons name="checkmark" size={size - 8} color="#fff" /> : null}
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: t.r(16), borderWidth: 2, borderColor: t.line, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: t.r(12),
              alignItems: 'center',
              backgroundColor: on ? t.acc : 'transparent',
              borderBottomWidth: on ? 4 : 0,
              borderBottomColor: t.accDark,
            }}
          >
            <Text style={{ fontFamily: t.font.heavy, fontSize: 15, color: on ? t.onAcc : t.mute }}>{o.label}</Text>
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
          backgroundColor: t.surf,
          color: t.ink,
          borderRadius: t.r(14),
          borderWidth: 2,
          borderColor: t.line,
          paddingHorizontal: 14,
          paddingVertical: 12,
          fontFamily: t.font.semibold,
          fontSize: 16,
          textAlignVertical: multiline ? 'top' : 'center',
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
        onChange(Math.max(min, Math.min(max, value + delta)));
      }}
      style={{ width: 36, height: 36, borderRadius: t.r(18), backgroundColor: t.surf, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {btn('remove', -1)}
      <Text style={{ fontFamily: t.font.black, fontSize: 18, color: t.ink, minWidth: 22, textAlign: 'center' }}>{value}</Text>
      {btn('add', 1)}
    </View>
  );
}

export function TopBar({ title, onBack, right }: { title?: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 10 }}>
      {onBack ? <IconButton name="chevron-back" label="Back" onPress={onBack} /> : null}
      {title ? (
        <Txt variant="title" style={{ flex: 1, fontSize: 18 }} numberOfLines={1}>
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
    <View style={{ height, borderRadius: height, backgroundColor: t.dark ? '#2c2b29' : '#e6e4e1', overflow: 'hidden' }}>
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
        borderRadius: t.r(14),
        padding: 12,
        gap: 8,
        marginBottom: 12,
      }}
    >
      <Txt style={{ color: kind === 'error' ? (t.dark ? '#ffb4b4' : '#a32020') : t.ink, fontFamily: t.font.semibold }}>{text}</Txt>
      {action}
    </View>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});

/** A big tappable choice with a title and a line of explanation. */
export function Option({ title, text, on, onPress }: { title: string; text?: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderWidth: 2,
        borderColor: on ? t.acc : t.line,
        backgroundColor: on ? t.accSoft : t.card,
        borderRadius: t.r(16),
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
      {on ? <Icon name="checkmark-circle" size={22} color={t.acc} /> : null}
    </Pressable>
  );
}
