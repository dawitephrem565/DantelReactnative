import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { fill } from '../utils/text';
import { gcMint, gcType, softTint, space } from '../theme';

interface ProgressBarProps {
  counted: number;
  target: number;
  live?: boolean;
  lastUpdatedAt?: number | null;
}

export function ProgressBar({ counted, target, live = false, lastUpdatedAt = null }: ProgressBarProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useLanguage();
  const mint = softTint(gcMint, scheme);
  const safeTarget = target > 0 ? target : 0;
  const ratio = safeTarget > 0 ? Math.min(1, counted / safeTarget) : 0;
  const percent = safeTarget > 0 ? Math.min(100, (counted / safeTarget) * 100) : 0;
  const percentLabel = Number.isInteger(percent) ? String(percent) : percent.toFixed(1);
  const remaining = Math.max(0, safeTarget - counted);

  const minutes = lastUpdatedAt
    ? Math.max(0, Math.floor((Date.now() - lastUpdatedAt) / 60000))
    : null;
  const statusLabel = live
    ? t('gc_live_progress')
    : minutes === null || minutes < 1
      ? t('gc_updated_just_now')
      : fill(t('gc_updated_minutes'), { count: minutes });

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: theme.onSurface }]} numberOfLines={1}>
          {fill(t('gc_progress_of'), { counted, target: safeTarget })}
        </Text>
        {remaining > 0 ? (
          <View style={[styles.remainingPill, { backgroundColor: mint.background }]}>
            <Text style={[styles.remainingText, { color: mint.text }]} numberOfLines={1}>
              {fill(t('gc_orders_left'), { count: remaining })}
            </Text>
          </View>
        ) : null}
      </View>

      <View
        style={[styles.track, { backgroundColor: theme.surfaceContainerHigh }]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: safeTarget, now: counted }}
      >
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: theme.accent }]} />
      </View>

      <View style={styles.labelRow}>
        <Text style={[styles.percent, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
          {fill(t('gc_percent_achieved'), { percent: percentLabel })}
        </Text>
        <View style={styles.statusRow}>
          <MaterialCommunityIcons
            name={live ? 'broadcast' : 'clock-outline'}
            size={13}
            color={theme.onSurfaceVariant}
          />
          <Text style={[styles.status, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            {statusLabel}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: space(2),
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space(2),
  },
  label: {
    ...gcType.title,
    fontSize: 15,
    flexShrink: 1,
  },
  percent: {
    ...gcType.label,
    fontSize: 11,
    flexShrink: 1,
  },
  remainingPill: {
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: 999,
    flexShrink: 0,
  },
  remainingText: {
    ...gcType.label,
    fontSize: 11,
  },
  track: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 5,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    flexShrink: 1,
  },
  status: {
    ...gcType.label,
    fontSize: 11,
    flexShrink: 1,
  },
});
