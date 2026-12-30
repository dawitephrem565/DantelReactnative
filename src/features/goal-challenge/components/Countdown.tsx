import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { useCountdown } from '../hooks/use-goal-data';
import { pad2 } from '../utils/countdown';
import { fill } from '../utils/text';
import { gcType, space } from '../theme';

interface CountdownProps {
  endsAt: string | null | undefined;
}

function CountdownComponent({ endsAt }: CountdownProps) {
  const theme = useTheme();
  const { t } = useLanguage();
  const remaining = useCountdown(endsAt);

  if (remaining.finished) {
    return (
      <View style={styles.container}>
        <Text style={[styles.caption, { color: theme.onSurfaceVariant }]}>{t('gc_cycle_ended')}</Text>
      </View>
    );
  }

  const days = remaining.days;
  const timeText =
    days > 0
      ? `${days}${t('gc_unit_d')} ${remaining.hours}${t('gc_unit_h')} ${pad2(remaining.minutes)}${t('gc_unit_m')}`
      : `${remaining.hours}${t('gc_unit_h')} ${pad2(remaining.minutes)}${t('gc_unit_m')} ${pad2(remaining.seconds)}${t('gc_unit_s')}`;

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={fill(t('gc_time_left_a11y'), {
        days,
        hours: remaining.hours,
        minutes: remaining.minutes,
      })}
    >
      <Text style={[styles.caption, { color: theme.onSurfaceVariant }]}>{t('gc_time_left')}</Text>
      <Text style={[styles.value, { color: theme.onSurface }]} numberOfLines={1}>
        {timeText}
      </Text>
    </View>
  );
}

export const Countdown = memo(CountdownComponent);

const styles = StyleSheet.create({
  container: {
    gap: space(1),
  },
  caption: {
    ...gcType.label,
  },
  value: {
    fontFamily: 'Inter_700Bold',
    fontSize: 22,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
});
