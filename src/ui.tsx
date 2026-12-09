import React, { createContext, useContext, useRef, useState } from 'react';
import { useI18n } from './i18n';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  useColorScheme,
  View,
  ViewStyle,
} from 'react-native';

export const brand = { green: '#1C7A3C', greenDark: '#166532', orange: '#FF6A1F' };

export function useColors() {
  const dark = useColorScheme() === 'dark';
  return dark
    ? { bg: '#0C140F', card: '#15211A', ink: '#E9F1EA', mut: '#9DB0A3', line: '#26362C', ok: '#5FD48A', warn: '#FFA05F', bad: '#FF7B7F', ...brand }
    : { bg: '#F4F6F1', card: '#FFFFFF', ink: '#10201A', mut: '#5B6B61', line: '#DFE6DC', ok: '#157A3A', warn: '#B25300', bad: '#C0262D', ...brand };
}
export type Colors = ReturnType<typeof useColors>;

export function Btn({
  title,
  onPress,
  kind = 'primary',
  small,
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'accent' | 'ghost' | 'danger';
  small?: boolean;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.green : kind === 'accent' ? c.orange : 'transparent';
  const fg = kind === 'ghost' ? c.ink : kind === 'danger' ? c.bad : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: 12,
          minHeight: small ? 36 : 46,
          paddingHorizontal: small ? 12 : 18,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: kind === 'ghost' || kind === 'danger' ? 1.5 : 0,
          borderColor: kind === 'danger' ? c.bad : c.line,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16 }}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label?: string }) {
  const c = useColors();
  return (
    <View style={{ marginTop: 10 }}>
      {label ? <Text style={{ color: c.ink, fontWeight: '600', fontSize: 14, marginBottom: 4 }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={c.mut}
        {...p}
        style={[
          { borderWidth: 1.5, borderColor: c.line, borderRadius: 10, paddingHorizontal: 12, minHeight: 46, fontSize: 16, color: c.ink, backgroundColor: c.bg },
          p.style as any,
        ]}
      />
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 14 }, style]}>{children}</View>;
}

export function H1({ children, color }: { children: React.ReactNode; color?: string }) {
  const c = useColors();
  return <Text style={{ fontSize: 30, fontWeight: '800', color: color ?? c.ink, letterSpacing: -0.5 }}>{children}</Text>;
}
export function H2({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return <Text style={{ fontSize: 22, fontWeight: '800', color: c.ink, marginBottom: 6 }}>{children}</Text>;
}
export function P({ children, muted, style }: { children: React.ReactNode; muted?: boolean; style?: any }) {
  const c = useColors();
  return <Text style={[{ fontSize: muted ? 14 : 16, color: muted ? c.mut : c.ink, lineHeight: muted ? 20 : 23 }, style]}>{children}</Text>;
}

export function Chip({ label, tone }: { label: string; tone: 'ok' | 'warn' | 'bad' | 'mut' }) {
  const c = useColors();
  const col = c[tone];
  return (
    <View style={{ borderColor: col, borderWidth: 1.5, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 2 }}>
      <Text style={{ color: col, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </View>
  );
}

export function Avatar({ name, size = 36, light }: { name: string; size?: number; light?: boolean }) {
  const ini = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: light ? '#fff' : brand.green, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: light ? brand.greenDark : '#fff', fontWeight: '800', fontSize: size * 0.4 }}>{ini}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <Row>
      {options.map((o) => (
        <Pressable
          key={o.v}
          accessibilityRole="button"
          accessibilityLabel={o.label}
          accessibilityState={{ selected: value === o.v }}
          onPress={() => onChange(o.v)}
          style={{ paddingHorizontal: 14, minHeight: 38, justifyContent: 'center', borderRadius: 99, borderWidth: 1.5, borderColor: value === o.v ? c.ink : c.line, backgroundColor: value === o.v ? c.ink : c.card }}
        >
          <Text style={{ color: value === o.v ? c.bg : c.ink, fontWeight: '600' }}>{o.label}</Text>
        </Pressable>
      ))}
    </Row>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const c = useColors();
  const { t } = useI18n();
  const b = (txt: string, d: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t(d > 0 ? 'increase' : 'decrease')} (${value})`}
      onPress={() => onChange(Math.max(min, Math.min(max, value + d)))}
      style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: c.ink, fontSize: 18, fontWeight: '700' }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {b('−', -1)}
      <Text style={{ color: c.ink, minWidth: 22, textAlign: 'center', fontWeight: '700', fontSize: 16 }}>{value}</Text>
      {b('+', 1)}
    </View>
  );
}

// Toast simples
const ToastCtx = createContext<(msg: string) => void>(() => {});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState('');
  const [op] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (m: string) => {
    setMsg(m);
    Animated.timing(op, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 250, useNativeDriver: true }).start(), 2600);
  };
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <Animated.View pointerEvents="none" style={[st.toast, { opacity: op }]}>
        <Text style={{ color: '#fff', fontWeight: '600' }}>{msg}</Text>
      </Animated.View>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

const st = StyleSheet.create({
  toast: { position: 'absolute', bottom: 100, alignSelf: 'center', backgroundColor: '#10201A', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, maxWidth: '90%' },
});

export function money(n: number, currency: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'AUD' }).format(n || 0);
  } catch {
    return `${currency} ${(n || 0).toFixed(2)}`;
  }
}
