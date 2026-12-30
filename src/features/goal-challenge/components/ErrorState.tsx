import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { gcLayout, gcRadius, gcType, space } from '../theme';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <View style={styles.container}>
      <MaterialCommunityIcons name="alert-circle-outline" size={40} color={theme.error} />
      <Text style={[styles.title, { color: theme.onSurface }]}>{title ?? t('gc_error_title')}</Text>
      <Text style={[styles.message, { color: theme.onSurfaceVariant }]}>
        {message ?? t('gc_error_body')}
      </Text>
      {onRetry ? (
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

interface EmptyStateProps {
  title?: string;
  message?: string;
}

export function EmptyState({ title, message }: EmptyStateProps) {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <View style={styles.container}>
      <MaterialCommunityIcons name="inbox-outline" size={40} color={theme.outline} />
      <Text style={[styles.title, { color: theme.onSurface }]}>{title ?? t('gc_empty_title')}</Text>
      {message ? (
        <Text style={[styles.message, { color: theme.onSurfaceVariant }]}>{message}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space(8),
    paddingHorizontal: gcLayout.gutter,
    gap: space(2),
  },
  title: {
    ...gcType.title,
    textAlign: 'center',
  },
  message: {
    ...gcType.body,
    textAlign: 'center',
  },
  button: {
    marginTop: space(2),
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
});
