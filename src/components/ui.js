import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, TouchableNativeFeedback,
  StyleSheet, Animated, Platform, ActivityIndicator,
} from 'react-native';
import { Colors, Typography, Spacing, Radius, Shadow } from '../utils/theme';

// ── Card ──────────────────────────────────────────────────────────────────────
export function Card({ children, style, elevated = false }) {
  return (
    <View style={[styles.card, elevated && Shadow.md, style]}>
      {children}
    </View>
  );
}

// ── FilledButton ──────────────────────────────────────────────────────────────
export function FilledButton({ label, onPress, disabled, loading, color, style }) {
  const bg = color ?? Colors.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      style={[styles.filledBtn, { backgroundColor: disabled || loading ? Colors.outline : bg }, style]}
      activeOpacity={0.8}
    >
      {loading
        ? <ActivityIndicator color="#fff" size="small" />
        : <Text style={styles.filledBtnLabel}>{label}</Text>}
    </TouchableOpacity>
  );
}

// ── OutlinedButton ────────────────────────────────────────────────────────────
export function OutlinedButton({ label, onPress, disabled, icon, color, style }) {
  const clr = color ?? Colors.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[styles.outlinedBtn, { borderColor: disabled ? Colors.outline : clr }, style]}
      activeOpacity={0.7}
    >
      {icon && <Text style={{ marginRight: 6 }}>{icon}</Text>}
      <Text style={[styles.outlinedBtnLabel, { color: disabled ? Colors.onSurfaceDim : clr }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── TextButton ────────────────────────────────────────────────────────────────
export function TextButton({ label, onPress, color, style }) {
  return (
    <TouchableOpacity onPress={onPress} style={style} activeOpacity={0.7}>
      <Text style={[styles.textBtnLabel, { color: color ?? Colors.primary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── IconButton ────────────────────────────────────────────────────────────────
export function IconButton({ icon, onPress, size = 24, color, style }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.iconBtn, style]} hitSlop={12} activeOpacity={0.7}>
      <Text style={{ fontSize: size, color: color ?? Colors.onSurfaceVar }}>{icon}</Text>
    </TouchableOpacity>
  );
}

// ── Chip ──────────────────────────────────────────────────────────────────────
export function Chip({ label, selected, onPress }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
      activeOpacity={0.75}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── SectionLabel ──────────────────────────────────────────────────────────────
export function SectionLabel({ label, style }) {
  return <Text style={[styles.sectionLabel, style]}>{label.toUpperCase()}</Text>;
}

// ── Divider ───────────────────────────────────────────────────────────────────
export function Divider({ style }) {
  return <View style={[styles.divider, style]} />;
}

// ── EmptyState ────────────────────────────────────────────────────────────────
export function EmptyState({ icon, title, subtitle, action, onAction }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyIcon}>{icon ?? '📚'}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle && <Text style={styles.emptySub}>{subtitle}</Text>}
      {action && (
        <FilledButton label={action} onPress={onAction} style={{ marginTop: Spacing.lg, minWidth: 140 }} />
      )}
    </View>
  );
}

// ── StatBox ───────────────────────────────────────────────────────────────────
export function StatBox({ value, label, color }) {
  return (
    <View style={styles.statBox}>
      <Text style={[styles.statValue, { color: color ?? Colors.primary }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// ── MiniBar ───────────────────────────────────────────────────────────────────
export function MiniBar({ pct, color }) {
  return (
    <View style={styles.miniBarBg}>
      <View style={[styles.miniBarFill, { width: `${pct}%`, backgroundColor: color ?? Colors.primary }]} />
    </View>
  );
}

// ── Toast ─────────────────────────────────────────────────────────────────────
export function Toast({ message, visible }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.delay(1800),
        Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, message]);
  return (
    <Animated.View style={[styles.toast, { opacity }]} pointerEvents="none">
      <Text style={styles.toastText}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  filledBtn: {
    borderRadius: Radius.full,
    paddingVertical: 13,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  filledBtnLabel: { ...Typography.labelLarge, color: Colors.onPrimary, fontSize: 15 },
  outlinedBtn: {
    borderRadius: Radius.full,
    paddingVertical: 11,
    paddingHorizontal: Spacing.xl,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: 44,
  },
  outlinedBtnLabel: { ...Typography.labelLarge, fontSize: 14 },
  textBtnLabel: { ...Typography.labelLarge, fontSize: 14 },
  iconBtn: { padding: 4 },
  chip: {
    borderRadius: Radius.full,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.outline,
    backgroundColor: Colors.surface,
    margin: 3,
  },
  chipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipLabel: { ...Typography.labelLarge, fontSize: 13, color: Colors.onSurfaceVar },
  chipLabelSelected: { color: Colors.onPrimary },
  sectionLabel: {
    ...Typography.labelSmall,
    color: Colors.onSurfaceDim,
    marginBottom: Spacing.sm,
    letterSpacing: 0.8,
  },
  divider: { height: 1, backgroundColor: Colors.outlineVar, marginVertical: Spacing.md },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xxl },
  emptyIcon: { fontSize: 44, marginBottom: Spacing.md },
  emptyTitle: { ...Typography.headlineSmall, marginBottom: Spacing.sm, textAlign: 'center' },
  emptySub: { ...Typography.bodyMedium, textAlign: 'center', lineHeight: 20 },
  statBox: {
    flex: 1,
    backgroundColor: Colors.surfaceVar,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    margin: 4,
  },
  statValue: { ...Typography.displayMedium, fontSize: 26, marginBottom: 2 },
  statLabel: { ...Typography.labelSmall, textAlign: 'center' },
  miniBarBg: { height: 4, backgroundColor: Colors.outlineVar, borderRadius: 2, overflow: 'hidden' },
  miniBarFill: { height: 4, borderRadius: 2 },
  toast: {
    position: 'absolute',
    bottom: 90,
    left: 24,
    right: 24,
    backgroundColor: Colors.onSurface,
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 999,
    ...Shadow.lg,
  },
  toastText: { ...Typography.bodyMedium, color: Colors.surface },
});
