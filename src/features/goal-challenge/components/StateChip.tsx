import { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { gcLayout, gcRadius, gcType, space } from '../theme';

interface StateChipProps {
  label: string;
  count: number;
  active?: boolean;
  onPress?: () => void;
}

function StateChipComponent({ label, count, active = false, onPress }: StateChipProps) {
  const theme = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.8}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.primaryContainer : theme.surfaceContainerLow,
          borderColor: active ? theme.primary : theme.outlineVariant,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}: ${count}`}
    >
      <Text
        style={[styles.label, { color: active ? theme.onPrimaryContainer : theme.onSurfaceVariant }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Text
        style={[styles.count, { color: active ? theme.onPrimaryContainer : theme.onSurface }]}
        numberOfLines={1}
      >
        {count}
      </Text>
    </TouchableOpacity>
  );
}

export const StateChip = memo(StateChipComponent);

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: gcLayout.minTouch,
    paddingHorizontal: space(3),
    borderRadius: gcRadius.full,
    borderWidth: 1,
  },
  label: {
    ...gcType.label,
    flexShrink: 1,
  },
  count: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
  },
});
