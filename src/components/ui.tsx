import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { type ReactNode, type Ref, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewInstance, type ScrollViewProps,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tap } from '@/components/tap';

import { useTheme } from '@/hooks/use-theme';

type SymbolName = Exclude<SymbolViewProps['name'], string>;
/** System icon: SF Symbols on iOS, Material Symbols elsewhere. */
export function Icon({ ios, md, size = 22, color }: { ios: SymbolName['ios']; md: SymbolName['android']; size?: number; color: string }) {
  return <SymbolView name={{ ios, android: md, web: md }} size={size} tintColor={color} />;
}

/** Long explanations stay folded until asked for. */
export function Details({ title, children }: { title: string; children: ReactNode }) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Tap onPress={() => setOpen(!open)} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon ios="info.circle" md="info" size={18} color={c.accent} />
        <Text style={{ color: c.accent, fontSize: 14, fontWeight: '600' }}>{title}</Text>
      </Tap>
      {open && children}
    </View>
  );
}

export function Screen({ children, ...p }: ScrollViewProps & { children: ReactNode; ref?: Ref<ScrollViewInstance> }) {
  const c = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 16 }}
      {...p}>
      {children}
    </ScrollView>
  );
}

/** Tab root screen: native tabs have no header, so draw an iOS-style large title. */
export function TabScreen({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const top = useSafeAreaInsets().top;
  return (
    <Screen contentContainerStyle={{ padding: 16, paddingTop: top + 12, paddingBottom: 48, gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt v="large" accessibilityRole="header" style={{ fontSize: 34 }}>{title}</Txt>
        {right}
      </View>
      {children}
    </Screen>
  );
}

type TxtVariant = 'body' | 'title' | 'large' | 'secondary' | 'small' | 'section';
export function Txt({ v = 'body', style, ...p }: TextProps & { v?: TxtVariant }) {
  const c = useTheme();
  const base = {
    body: { fontSize: 17, color: c.text },
    title: { fontSize: 20, fontWeight: '600' as const, color: c.text },
    large: { fontSize: 28, fontWeight: '700' as const, color: c.text },
    secondary: { fontSize: 15, color: c.textSecondary },
    small: { fontSize: 13, color: c.textSecondary },
    section: { fontSize: 13, color: c.textSecondary, textTransform: 'uppercase' as const, letterSpacing: 0.4, marginLeft: 4 },
  }[v];
  return <Text style={[base, style]} {...p} />;
}

export function Card({ children, style, delay = 0 }: { children: ReactNode; style?: ViewStyle; delay?: number }) {
  const c = useTheme();
  return (
    <Animated.View entering={FadeInDown.duration(280).delay(delay)} style={[{ backgroundColor: c.card, borderRadius: 18, overflow: 'hidden' }, style]}>
      {children}
    </Animated.View>
  );
}

/** List row inside a Card. */
export function Row({
  title,
  subtitle,
  right,
  icon,
  onPress,
  onLongPress,
  last,
  danger,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  icon?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  last?: boolean;
  danger?: boolean;
}) {
  const c = useTheme();
  return (
    <Tap
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      style={{ minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {icon}
      <View style={{ flex: 1 }}>
        <Txt style={danger ? { color: c.danger } : undefined}>{title}</Txt>
        {subtitle ? <Txt v="small" style={{ marginTop: 2 }}>{subtitle}</Txt> : null}
      </View>
      {right ?? (onPress ? <Txt v="secondary">›</Txt> : null)}
      {!last && <View style={{ position: 'absolute', left: icon ? 62 : 16, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: c.separator }} />}
    </Tap>
  );
}

export function Button({
  title,
  kind = 'filled',
  style,
  ...p
}: Omit<PressableProps, 'style'> & { title: string; kind?: 'filled' | 'tinted' | 'plain' | 'danger'; style?: ViewStyle }) {
  const c = useTheme();
  const bg = { filled: c.accent, tinted: c.accentSoft, plain: 'transparent', danger: 'transparent' }[kind];
  const fg = { filled: c.onAccent, tinted: c.accent, plain: c.accent, danger: c.danger }[kind];
  return (
    <Tap
      accessibilityRole="button"
      strong={kind === 'filled'}
      style={[{ minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: bg }, style]}
      {...p}>
      <Text style={{ color: fg, fontSize: 17, fontWeight: '700' }}>{title}</Text>
    </Tap>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Tap
      onPress={onPress}
      accessibilityState={{ selected: !!on }}
      style={{ paddingHorizontal: 14, height: 36, borderRadius: 18, justifyContent: 'center', backgroundColor: on ? c.accent : c.fill }}>
      <Text style={{ color: on ? c.onAccent : c.text, fontSize: 15, fontWeight: on ? '600' : '400' }}>{label}</Text>
    </Tap>
  );
}

/** iOS number pads have no return key: this label adds a bar above them that closes the keyboard. */
export const TICK = '✓ Listo';

export function Input({ style, ...p }: TextInputProps) {
  const c = useTheme();
  return (
    <TextInput
      placeholderTextColor={c.textSecondary}
      inputAccessoryViewButtonLabel={TICK}
      style={[{ backgroundColor: c.fill, color: c.text, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 17 }, style]}
      {...p}
    />
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <Txt v="secondary" style={{ textAlign: 'center', paddingVertical: 24, paddingHorizontal: 16 }}>{children}</Txt>;
}

/** "42,5" / "42.5" → 42.5; empty → undefined. */
export function parseNum(t: string): number | undefined {
  const n = parseFloat(t.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}
export const numText = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','));
