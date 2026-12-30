import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useDantel } from '@/theme/useDantel';
import { radius, typography } from '@/theme/dantel';

export type ButtonVariant = 'primary' | 'action' | 'secondary' | 'ghost' | 'danger';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  full?: boolean;
  small?: boolean;
};

/**
 * Dantel button. `action` (orange, navy text) is the ONE main action per screen.
 * `primary` = royal blue brand/nav button. Flat, 8px radius, no shadow.
 */
export function Button({ title, onPress, variant = 'primary', disabled, loading, icon, full, small }: Props) {
  const { c, font } = useDantel();
  const bg =
    variant === 'action' ? c.action :
    variant === 'secondary' ? c.primaryContainer :
    variant === 'danger' ? c.error :
    variant === 'ghost' ? 'transparent' :
    c.primary;
  const fg =
    variant === 'action' ? c.onAction :
    variant === 'secondary' ? c.onPrimaryContainer :
    variant === 'danger' ? c.onError :
    variant === 'ghost' ? c.primary :
    c.onPrimary;
  const border = variant === 'ghost' ? { borderWidth: 1, borderColor: c.outlineVariant } : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled || loading ? undefined : onPress}
      android_ripple={{ color: '#00000012' }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.9 : 1, height: small ? 40 : 48 },
        full && styles.full,
        border,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <MaterialCommunityIcons name={icon} size={small ? 16 : 18} color={fg} /> : null}
          <Text style={[styles.label, { color: fg, fontFamily: font.label, fontSize: small ? typography.labelMd.fontSize : typography.labelLg.fontSize }]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.DEFAULT, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  full: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontWeight: '600' },
});
