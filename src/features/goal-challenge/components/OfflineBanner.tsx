import { StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { minutesSince } from '../utils/format';
import { gcLayout, gcRadius, gcType, space } from '../theme';

interface OfflineBannerProps {
  lastUpdatedAt: number | null;
}

export function OfflineBanner({ lastUpdatedAt }: OfflineBannerProps) {
  const theme = useTheme();
  const { t } = useLanguage();
  const minutes = minutesSince(lastUpdatedAt ? new Date(lastUpdatedAt).toISOString() : null, Date.now());

  const updatedLabel =
    minutes === null
      ? t('gc_offline')
      : minutes === 0
        ? t('gc_updated_just_now')
        : t('gc_updated_minutes').replace('{count}', String(minutes));

  return (
    <View
      style={[styles.banner, { backgroundColor: theme.tertiaryContainer }]}
      accessibilityRole="alert"
      accessibilityLabel={`${t('gc_offline')}. ${updatedLabel}`}
    >
      <Text style={[styles.text, { color: theme.onTertiaryContainer }]} numberOfLines={1}>
        {t('gc_offline')} · {updatedLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: space(9),
    paddingHorizontal: gcLayout.gutter,
    paddingVertical: space(2),
    borderRadius: gcRadius.sm,
    marginHorizontal: gcLayout.gutter,
    marginBottom: space(2),
    justifyContent: 'center',
  },
  text: {
    ...gcType.label,
  },
});
