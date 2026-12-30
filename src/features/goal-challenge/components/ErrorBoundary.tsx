import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { gcLayout, gcRadius, gcType, space } from '../theme';

let crashlytics: any = null;
if (Platform.OS !== 'web') {
  try {
    crashlytics = require('@react-native-firebase/crashlytics').default;
  } catch {}
}

function report(error: unknown, info?: React.ErrorInfo) {
  try {
    if (crashlytics) {
      crashlytics().recordError(
        error instanceof Error ? error : new Error(String(error)),
        info?.componentStack ?? undefined
      );
    }
  } catch {}
}

function BoundaryFallback({ compact, onReset }: { compact: boolean; onReset: () => void }) {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <View style={[styles.fallback, { backgroundColor: theme.surface }]}>
      <MaterialCommunityIcons name="alert-octagon-outline" size={compact ? 32 : 44} color={theme.error} />
      <Text style={[styles.title, { color: theme.onSurface }]}>{t('gc_boundary_title')}</Text>
      <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>{t('gc_boundary_body')}</Text>
      <TouchableOpacity
        style={[styles.button, { backgroundColor: theme.primary }]}
        onPress={onReset}
        accessibilityRole="button"
        accessibilityLabel={t('gc_retry')}
      >
        <Text style={[styles.buttonLabel, { color: theme.onPrimary }]}>{t('gc_retry')}</Text>
      </TouchableOpacity>
    </View>
  );
}

interface BoundaryProps {
  children: React.ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

export class RootErrorBoundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    report(error, info);
  }

  reset = () => this.setState({ hasError: false });

  render() {
    if (this.state.hasError) return <BoundaryFallback compact={false} onReset={this.reset} />;
    return this.props.children;
  }
}

export class ScreenErrorBoundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    report(error, info);
  }

  reset = () => this.setState({ hasError: false });

  render() {
    if (this.state.hasError) return <BoundaryFallback compact onReset={this.reset} />;
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  fallback: {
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
    marginTop: space(2),
  },
  buttonLabel: {
    ...gcType.label,
    fontSize: 15,
  },
});
