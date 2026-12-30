import { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import type { ChallengeOrder, OrderState } from '../types';
import { formatAddisDate, formatETB } from '../utils/format';
import { maskPhone } from '../utils/phone';
import { gcLayout, gcRadius, gcType, space } from '../theme';

interface OrderRowProps {
  order: ChallengeOrder;
  onPress: (orderId: string) => void;
}

const STATE_KEY: Record<OrderState, string> = {
  counted: 'gc_state_counted',
  waiting: 'gc_state_waiting',
  not_counted: 'gc_state_not_counted',
};

function OrderRowComponent({ order, onPress }: OrderRowProps) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const stateLabel = t(STATE_KEY[order.state]);

  return (
    <TouchableOpacity
      onPress={() => onPress(order.id)}
      activeOpacity={0.8}
      style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}
      accessibilityRole="button"
      accessibilityLabel={`${order.product.name}, ${stateLabel}`}
    >
      <View style={styles.body}>
        <Text style={[styles.name, { color: theme.onSurface }]} numberOfLines={1}>
          {order.product.name}
        </Text>
        <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
          {maskPhone(order.buyer_phone_masked)} · {formatAddisDate(order.created_at, language)}
        </Text>
        <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
          {formatETB(order.product.price)}
        </Text>
        {order.state === 'not_counted' && order.reason ? (
          <Text style={[styles.reason, { color: theme.error }]} numberOfLines={2}>
            {order.reason}
          </Text>
        ) : null}
      </View>
      <View
        style={[
          styles.statePill,
          {
            backgroundColor:
              order.state === 'counted' ? theme.secondaryContainer : theme.surfaceContainerHigh,
          },
        ]}
      >
        <Text
          style={[
            styles.stateText,
            {
              color:
                order.state === 'counted' ? theme.onSecondaryContainer : theme.onSurfaceVariant,
            },
          ]}
          numberOfLines={1}
        >
          {stateLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export const OrderRow = memo(OrderRowComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 72,
    padding: space(3),
    borderRadius: gcRadius.md,
    borderWidth: 1,
  },
  body: {
    flex: 1,
    gap: space(0.5),
  },
  name: {
    ...gcType.title,
    fontSize: 15,
  },
  meta: {
    ...gcType.label,
  },
  reason: {
    ...gcType.label,
    marginTop: space(0.5),
  },
  statePill: {
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
    maxWidth: 120,
  },
  stateText: {
    ...gcType.label,
    fontSize: 11,
  },
});
