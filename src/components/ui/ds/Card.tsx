import { StyleSheet, View, type ViewProps } from 'react-native';
import { useDantel } from '@/theme/useDantel';
import { radius, spacing } from '@/theme/dantel';

/** Flat tonal card: white surface, 1px hairline border, 8px radius, no shadow. */
export function Card({ style, children, padded = true, ...rest }: ViewProps & { padded?: boolean }) {
  const { c } = useDantel();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        { backgroundColor: c.surfaceContainerLowest, borderColor: c.outlineVariant },
        padded && { padding: spacing.gutterLg },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.DEFAULT, borderWidth: 1 },
});
