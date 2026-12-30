import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { gcLayout, gcRadius, space } from '../theme';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  accessibilityLabel,
}: PrimaryButtonProps) {
  const theme = useTheme();
  const blocked = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: blocked ? theme.surfaceContainerHigh : theme.primary },
      ]}
      onPress={onPress}
      disabled={blocked}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy: loading }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {loading ? (
        <ActivityIndicator color={theme.onPrimary} />
      ) : (
        <Text style={[styles.label, { color: blocked ? theme.onSurfaceVariant : theme.onPrimary }]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space(4),
  },
  label: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
  },
});
