import { StyleSheet, Text, View } from 'react-native';
import { useDantel } from '@/theme/useDantel';
import { radius, typography } from '@/theme/dantel';

export type BadgeTone = 'earn' | 'waiting' | 'error' | 'neutral' | 'brand';

/** Small status chip. `earn` = green (money/delivered), `waiting` = amber, `error` = red. */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { c, font } = useDantel();
  const map: Record<BadgeTone, { bg: string; fg: string }> = {
    earn: { bg: c.secondaryContainer, fg: c.onSecondaryContainer },
    waiting: { bg: c.tertiaryContainer, fg: c.onTertiaryContainer },
    error: { bg: c.errorContainer, fg: c.onErrorContainer },
    brand: { bg: c.primaryContainer, fg: c.onPrimaryContainer },
    neutral: { bg: c.surfaceContainerHigh, fg: c.onSurfaceVariant },
  };
  const { bg, fg } = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg, fontFamily: font.label }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  text: { fontSize: typography.labelSm.fontSize, fontWeight: '600' },
});
