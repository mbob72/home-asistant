import type { PropsWithChildren, ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export const palette = {
  ink: '#10231E',
  muted: '#62736D',
  canvas: '#F3F5EF',
  surface: '#FFFFFF',
  line: '#DDE4DC',
  forest: '#1E5B49',
  mint: '#DCECE2',
  lime: '#D8F08A',
  amber: '#E9A23B',
  amberSoft: '#FFF0D8',
  red: '#CC544D',
  redSoft: '#FBE6E3',
  blue: '#4D75B8',
  blueSoft: '#E6ECF8',
  graphite: '#293A35',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export function Screen({ children }: PropsWithChildren) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.screenContent}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function Hero({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {action ? (
        onAction ? (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onAction}>
            <Text style={styles.sectionAction}>{action}</Text>
          </Pressable>
        ) : (
          <Text style={styles.sectionAction}>{action}</Text>
        )
      ) : null}
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <Card style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricDetail}>{detail}</Text>
    </Card>
  );
}

type PillTone = 'normal' | 'warning' | 'major' | 'critical' | 'offline' | 'info';

const pillTone: Record<PillTone, { backgroundColor: string; color: string }> = {
  normal: { backgroundColor: palette.mint, color: palette.forest },
  warning: { backgroundColor: palette.amberSoft, color: '#8B5B13' },
  major: { backgroundColor: '#F6E2CB', color: '#944D1B' },
  critical: { backgroundColor: palette.redSoft, color: '#9A302B' },
  offline: { backgroundColor: '#E6E9E7', color: '#4E5C57' },
  info: { backgroundColor: palette.blueSoft, color: '#35558A' },
};

export function StatusPill({ label, tone }: { label: string; tone: PillTone }) {
  return (
    <View style={[styles.pill, { backgroundColor: pillTone[tone].backgroundColor }]}>
      <View style={[styles.dot, { backgroundColor: pillTone[tone].color }]} />
      <Text style={[styles.pillText, { color: pillTone[tone].color }]}>{label}</Text>
    </View>
  );
}

export function ActionButton({
  label,
  icon,
  variant = 'primary',
  ...props
}: PressableProps & {
  label: string;
  icon?: ReactNode;
  variant?: 'primary' | 'secondary' | 'quiet';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'quiet' && styles.buttonQuiet,
        pressed && styles.buttonPressed,
      ]}
      {...props}
    >
      {icon}
      <Text
        style={[
          styles.buttonText,
          variant === 'primary' ? styles.buttonTextPrimary : styles.buttonTextSecondary,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function DataStateBanner({
  kind,
  title,
  detail,
}: {
  kind: 'loading' | 'empty' | 'error' | 'stale' | 'offline';
  title: string;
  detail?: string;
}) {
  const tone =
    kind === 'error' ? 'critical' : kind === 'offline' || kind === 'stale' ? 'warning' : 'info';
  return (
    <View
      accessibilityLiveRegion={kind === 'error' ? 'assertive' : 'polite'}
      style={[styles.stateBanner, styles[`state_${tone}`]]}
    >
      <Text style={styles.stateTitle}>{title}</Text>
      {detail ? <Text style={styles.stateDetail}>{detail}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.canvas },
  screenContent: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: 120,
    gap: space.lg,
  },
  hero: { gap: space.xs, paddingTop: space.sm },
  eyebrow: {
    color: palette.forest,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: palette.ink, fontSize: 34, fontWeight: '800', letterSpacing: -1.1 },
  subtitle: { color: palette.muted, fontSize: 15, lineHeight: 22, maxWidth: 520 },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: space.sm,
  },
  sectionTitle: { color: palette.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  sectionAction: { color: palette.forest, fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: palette.surface,
    borderRadius: 22,
    padding: space.lg,
    borderWidth: 1,
    borderColor: palette.line,
  },
  metric: { flex: 1, minWidth: 150, gap: 3 },
  metricLabel: {
    color: palette.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  metricValue: { color: palette.ink, fontSize: 26, fontWeight: '800' },
  metricDetail: { color: palette.muted, fontSize: 12 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: 12, fontWeight: '800' },
  button: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonPrimary: { backgroundColor: palette.forest },
  buttonSecondary: { backgroundColor: palette.mint },
  buttonQuiet: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.line },
  buttonPressed: { opacity: 0.72 },
  buttonText: { fontSize: 14, fontWeight: '800' },
  buttonTextPrimary: { color: '#FFFFFF' },
  buttonTextSecondary: { color: palette.forest },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: palette.line,
    marginVertical: space.sm,
  },
  stateBanner: { borderRadius: 16, borderWidth: 1, padding: space.md, gap: 3 },
  state_info: { backgroundColor: palette.blueSoft, borderColor: '#C8D5EF' },
  state_warning: { backgroundColor: palette.amberSoft, borderColor: '#F0D39E' },
  state_critical: { backgroundColor: palette.redSoft, borderColor: '#EABFBA' },
  stateTitle: { color: palette.ink, fontWeight: '800', fontSize: 13 },
  stateDetail: { color: palette.muted, fontSize: 12, lineHeight: 17 },
});
