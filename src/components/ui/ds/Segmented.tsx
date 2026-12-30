import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDantel } from '@/theme/useDantel';
import { radius, typography } from '@/theme/dantel';

type Props = {
  options: { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
};

/** 3-part segmented control (e.g. Earn | Shop | Sell). Active = royal blue. 100ms state change. */
export function Segmented({ options, value, onChange }: Props) {
  const { c, font } = useDantel();
  return (
    <View style={[styles.wrap, { backgroundColor: c.surfaceContainerHigh }]}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={[styles.item, active && { backgroundColor: c.primary }]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { fontFamily: font.label, color: active ? c.onPrimary : c.onSurfaceVariant },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: radius.DEFAULT, padding: 3, gap: 3 },
  item: { flex: 1, height: 38, borderRadius: radius.DEFAULT, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: typography.labelLg.fontSize, fontWeight: '600' },
});
