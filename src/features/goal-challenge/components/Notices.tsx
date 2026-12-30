import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { gcLayout, gcRadius, gcType, space } from '../theme';

interface KilledNoticeProps {
  updateRequired?: boolean;
  onRetry?: () => void;
}

export function KilledNotice({ updateRequired = false, onRetry }: KilledNoticeProps) {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}>
      <MaterialCommunityIcons
        name={updateRequired ? 'cellphone-arrow-down' : 'timer-sand'}
        size={44}
        color={theme.outline}
      />
      <Text style={[styles.title, { color: theme.onSurface }]}>
        {t(updateRequired ? 'gc_update_app' : 'gc_unavailable_title')}
      </Text>
      <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>
        {t(updateRequired ? 'gc_update_body' : 'gc_unavailable_body')}
      </Text>
      {onRetry && !updateRequired ? (
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.primary }]}
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel={t('gc_retry')}
        >
          <Text style={[styles.buttonLabel, { color: theme.onPrimary }]}>{t('gc_retry')}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function PreviewNotice() {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <View
      style={[styles.preview, { backgroundColor: theme.tertiaryContainer }]}
      accessibilityRole="alert"
    >
      <Text style={[styles.previewText, { color: theme.onTertiaryContainer }]} numberOfLines={1}>
        {t('gc_preview_notice')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space(8),
    gap: space(3),
  },
  title: {
    ...gcType.title,
    textAlign: 'center',
  },
  body: {
    ...gcType.body,
    textAlign: 'center',
  },
  button: {
    minHeight: gcLayout.minTouch,
    paddingHorizontal: space(6),
    borderRadius: gcRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    ...gcType.label,
    fontSize: 15,
  },
  preview: {
    marginHorizontal: gcLayout.gutter,
    marginBottom: space(2),
    paddingHorizontal: space(3),
    paddingVertical: space(2),
    borderRadius: gcRadius.sm,
  },
  previewText: {
    ...gcType.label,
    fontSize: 11,
  },
});
