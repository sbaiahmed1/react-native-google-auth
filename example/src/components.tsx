import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Palette } from './theme';

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const toneColors = (palette: Palette, tone: Tone) => {
  switch (tone) {
    case 'success':
      return { text: palette.success, background: palette.successSoft };
    case 'warning':
      return { text: palette.warning, background: palette.warningSoft };
    case 'danger':
      return { text: palette.danger, background: palette.dangerSoft };
    case 'accent':
      return { text: palette.accent, background: palette.accentSoft };
    default:
      return { text: palette.textMuted, background: palette.code };
  }
};

export function Card({
  palette,
  title,
  subtitle,
  children,
}: {
  palette: Palette;
  title?: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}
    >
      {title ? (
        <Text style={[styles.cardTitle, { color: palette.text }]}>{title}</Text>
      ) : null}
      {subtitle ? (
        <Text style={[styles.cardSubtitle, { color: palette.textMuted }]}>
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Chip({
  palette,
  label,
  tone = 'neutral',
}: {
  palette: Palette;
  label: string;
  tone?: Tone;
}) {
  const colors = toneColors(palette, tone);
  return (
    <View style={[styles.chip, { backgroundColor: colors.background }]}>
      <View style={[styles.chipDot, { backgroundColor: colors.text }]} />
      <Text style={[styles.chipLabel, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

/** A tappable row: title, description, and a spinner while it runs. */
export function ActionRow({
  palette,
  title,
  description,
  onPress,
  busy,
  disabled,
  tone = 'accent',
  isLast,
}: {
  palette: Palette;
  title: string;
  description?: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  tone?: Tone;
  isLast?: boolean;
}) {
  const color = toneColors(palette, tone).text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !isLast && {
          borderBottomColor: palette.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
        pressed && styles.pressed,
        disabled && !busy && styles.disabled,
      ]}
    >
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color }]}>{title}</Text>
        {description ? (
          <Text style={[styles.rowDescription, { color: palette.textMuted }]}>
            {description}
          </Text>
        ) : null}
      </View>
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={[styles.chevron, { color: palette.textMuted }]}>›</Text>
      )}
    </Pressable>
  );
}

export function Field({
  palette,
  label,
  value,
  mono,
  maxLines,
}: {
  palette: Palette;
  label: string;
  value: string;
  mono?: boolean;
  /** Longest height in lines. Leave it out to show the whole value. */
  maxLines?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
        {label}
      </Text>
      <Text
        selectable
        numberOfLines={maxLines}
        style={[
          styles.fieldValue,
          { color: palette.text },
          mono && styles.mono,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

export function Avatar({
  palette,
  uri,
  name,
}: {
  palette: Palette;
  uri: string | null;
  name: string;
}) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={styles.avatar}
        accessibilityIgnoresInvertColors
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
  return (
    <View
      style={[
        styles.avatar,
        styles.avatarFallback,
        { backgroundColor: palette.accentSoft },
      ]}
    >
      <Text style={[styles.avatarInitials, { color: palette.accent }]}>
        {initials || '?'}
      </Text>
    </View>
  );
}

/** A set of mutually exclusive options, shown as a row of pills. */
export function Segmented<T extends string>({
  palette,
  options,
  value,
  onChange,
}: {
  palette: Palette;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={[styles.segmented, { backgroundColor: palette.code }]}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={option}
            onPress={() => onChange(option)}
            style={[
              styles.segment,
              selected && { backgroundColor: palette.card },
            ]}
          >
            <Text
              style={[
                styles.segmentLabel,
                { color: selected ? palette.text : palette.textMuted },
              ]}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface LogEntry {
  id: number;
  title: string;
  detail: string;
  tone: Tone;
}

export function LogLine({
  palette,
  entry,
}: {
  palette: Palette;
  entry: LogEntry;
}) {
  const colors = toneColors(palette, entry.tone);
  return (
    <View style={styles.logLine}>
      <View style={[styles.logMarker, { backgroundColor: colors.text }]} />
      <View style={styles.rowText}>
        <Text style={[styles.logTitle, { color: palette.text }]}>
          {entry.title}
        </Text>
        <Text
          selectable
          style={[styles.logDetail, styles.mono, { color: palette.textMuted }]}
        >
          {entry.detail}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    marginBottom: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 10,
    gap: 12,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  chevron: {
    fontSize: 22,
    lineHeight: 24,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.4,
  },
  field: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  fieldValue: {
    fontSize: 14,
    marginTop: 3,
  },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 12,
    lineHeight: 17,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '700',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    marginTop: 10,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 8,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  logLine: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  logMarker: {
    width: 3,
    borderRadius: 2,
  },
  logTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  logDetail: {
    marginTop: 2,
  },
});
