// Shared Clean Transit building blocks used by every tab.
import React, { useId } from 'react';
import { Image, ImageSourcePropType, Pressable, PressableProps, StyleProp, StyleSheet, Text, View, ViewStyle, Platform } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CitySkylineSvg } from './CitySkylineSvg';
import { Float } from './Motion';
import { color, MIN_TOUCH, radius, shadow, space, type } from '../theme/tokens';

// 3D illustrations (Icons8 · 3D Fluency), one family across the app.
export const ART = {
  bus: require('../../assets/illustrations/bus.png'),
  pin: require('../../assets/illustrations/pin.png'),
  calendar: require('../../assets/illustrations/calendar.png'),
  ticket: require('../../assets/illustrations/ticket.png'),
  alarm: require('../../assets/illustrations/alarm.png'),
};

const webPointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;

type TapProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; pressedStyle?: StyleProp<ViewStyle> };

export function Tap({ style, pressedStyle, children, ...rest }: TapProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [webPointer, style, pressed && (pressedStyle || styles.pressed)]}
    >
      {children as React.ReactNode}
    </Pressable>
  );
}

export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function IconButton({
  icon,
  onPress,
  label,
  style,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label} style={[styles.iconButton, style]}>
      {icon}
    </Tap>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={label}
      style={[styles.button, styles[`button_${variant}`], style]}
      pressedStyle={variant === 'primary' ? styles.primaryPressed : styles.pressed}
    >
      {icon}
      <Text style={[styles.buttonText, variant === 'primary' && { color: color.textOnPrimary }]} numberOfLines={1}>
        {label}
      </Text>
    </Tap>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Tap onPress={onAction} hitSlop={8} style={styles.sectionAction} accessibilityLabel={actionLabel}>
          <Text style={styles.sectionActionText}>{actionLabel}</Text>
        </Tap>
      ) : null}
    </View>
  );
}

const TONES = {
  info: { bg: color.primarySoft, fg: color.primary },
  success: { bg: color.successSoft, fg: color.success },
  warning: { bg: color.warningSoft, fg: color.warning },
  danger: { bg: color.dangerSoft, fg: color.danger },
};

export function Callout({
  tone = 'info',
  icon,
  title,
  body,
  actionLabel,
  onAction,
  style,
}: {
  tone?: keyof typeof TONES;
  icon?: React.ReactNode;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const t = TONES[tone];
  return (
    <View style={[styles.callout, { backgroundColor: t.bg }, style]}>
      {icon ? <View style={styles.calloutIcon}>{icon}</View> : null}
      <View style={{ flex: 1 }}>
        <Text style={[styles.calloutTitle, { color: t.fg }]}>{title}</Text>
        {body ? <Text style={styles.calloutBody}>{body}</Text> : null}
        {actionLabel && onAction ? (
          <Tap onPress={onAction} style={styles.calloutAction} accessibilityLabel={actionLabel}>
            <Text style={[styles.calloutActionText, { color: t.fg }]}>{actionLabel}</Text>
          </Tap>
        ) : null}
      </View>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Tap
      onPress={onPress}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Tap>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card style={styles.empty}>
      {icon ? <View style={styles.emptyIcon}>{icon}</View> : null}
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {action}
    </Card>
  );
}

export const styles = StyleSheet.create({
  pageHeader: {
    overflow: 'hidden',
    backgroundColor: color.primary,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.xl,
    paddingBottom: space.xl,
  },
  pageHeaderSkyline: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  pageHeaderArt: { position: 'absolute', right: space.lg, width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
  pageHeaderGlow: { position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255,255,255,0.14)' },
  pageHeaderImg: { width: 76, height: 76, transform: [{ rotate: '-8deg' }] },
  pageHeaderTitle: { ...type.title, color: color.textOnPrimary },
  pageHeaderSub: { ...type.caption, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  pressed: { opacity: 0.6 },
  primaryPressed: { backgroundColor: color.primaryPressed },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
    ...shadow,
  },
  iconButton: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  button: {
    minHeight: 48,
    borderRadius: radius.sm + 2,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  button_primary: { backgroundColor: color.primary },
  button_secondary: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.borderStrong },
  button_ghost: { backgroundColor: 'transparent' },
  buttonText: { ...type.bodyMedium, color: color.text },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.xxl,
    marginBottom: space.sm,
    minHeight: 32,
  },
  sectionTitle: { ...type.bodyStrong, color: color.text },
  sectionAction: { minHeight: 32, justifyContent: 'center', paddingHorizontal: space.xs },
  sectionActionText: { ...type.bodyMedium, color: color.primary },
  callout: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.md,
    marginBottom: space.md,
  },
  calloutIcon: { paddingTop: 2 },
  calloutTitle: { ...type.bodyMedium },
  calloutBody: { ...type.caption, color: color.textSecondary, marginTop: 2 },
  calloutAction: { marginTop: space.sm, alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  calloutActionText: { ...type.captionStrong },
  chip: {
    minHeight: 40,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: color.text, borderColor: color.text },
  chipText: { ...type.caption, color: color.textSecondary },
  chipTextSelected: { ...type.captionStrong, color: color.textOnPrimary },
  empty: { alignItems: 'center', padding: space.xxl, gap: space.sm },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  emptyTitle: { ...type.bodyStrong, color: color.text, textAlign: 'center' },
  emptyBody: { ...type.body, color: color.textSecondary, textAlign: 'center' },
});

/** Fills its parent with a two-stop linear gradient (top→bottom, or left→right when horizontal). */
export function Gradient({
  from,
  to,
  fromOpacity = 1,
  toOpacity = 1,
  horizontal,
  style,
}: {
  from: string;
  to: string;
  fromOpacity?: number;
  toOpacity?: number;
  horizontal?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const id = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2={horizontal ? '1' : '0'} y2={horizontal ? '0' : '1'}>
            <Stop offset="0" stopColor={from} stopOpacity={fromOpacity} />
            <Stop offset="1" stopColor={to} stopOpacity={toOpacity} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Brand-coloured page header with a skyline; children (search, tabs) sit inside it. */
export function PageHeader({
  title,
  subtitle,
  children,
  style,
  art,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  art?: ImageSourcePropType;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.pageHeader, { paddingTop: insets.top + space.xl }, style]}>
      <Gradient from={color.primary} to={color.primaryDeep} />
      <CitySkylineSvg color="#FFFFFF" opacity={0.1} height={70} style={styles.pageHeaderSkyline} />
      {art ? (
        <View style={[styles.pageHeaderArt, { top: insets.top + space.sm }]} pointerEvents="none">
          <View style={styles.pageHeaderGlow} />
          <Float>
            <Image source={art} style={styles.pageHeaderImg} accessibilityIgnoresInvertColors />
          </Float>
        </View>
      ) : null}
      <Text style={[styles.pageHeaderTitle, art ? { marginRight: 96 } : null]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={[styles.pageHeaderSub, art ? { marginRight: 96 } : null]}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}
