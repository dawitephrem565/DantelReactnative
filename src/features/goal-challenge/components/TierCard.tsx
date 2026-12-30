import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import type { GoalTier } from '../types';
import { formatETB, formatSignedETB } from '../utils/format';
import { fill } from '../utils/text';
import { TILE_ICONS, gcChrome, gcMint, gcRadius, gcType, softTint, space, tileTint } from '../theme';

interface TierCardProps {
  tier: GoalTier;
  index: number;
  selected: boolean;
  onSelect: (tierId: string) => void;
}

function TierCardComponent({ tier, index, selected, onSelect }: TierCardProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useLanguage();
  const locked = tier.locked;
  const tint = tileTint(index, scheme);
  const rewardTint = softTint(gcMint, scheme);

  const targetLabel =
    tier.period === 'week'
      ? fill(t('gc_target_per_week'), { target: tier.target })
      : tier.period === 'month'
        ? fill(t('gc_target_per_month'), { target: tier.target })
        : fill(t('gc_target_line'), { target: tier.target });

  const foreground = selected ? gcChrome.onNavy : theme.onSurface;
  const muted = selected ? gcChrome.onNavyMuted : theme.onSurfaceVariant;

  const safetyLine =
    locked || tier.safety_net <= 0
      ? null
      : tier.safety_net_at !== null
        ? fill(t('gc_safety_net_at'), {
            amount: formatETB(tier.safety_net),
            target: tier.safety_net_at,
          })
        : fill(t('gc_safety_net_line'), { amount: formatETB(tier.safety_net) });

  const accessibilityLabel = fill(
    locked ? t('gc_tier_a11y_locked') : t('gc_tier_a11y'),
    {
      name: tier.name,
      target: tier.target,
      reward: formatETB(tier.reward),
      rule: tier.unlock_rule ?? '',
    }
  );

  return (
    <TouchableOpacity
      onPress={() => onSelect(tier.id)}
      disabled={locked}
      activeOpacity={0.85}
      style={[
        styles.card,
        {
          backgroundColor: selected ? gcChrome.navy : theme.surface,
          borderColor: selected ? gcChrome.navy : theme.outlineVariant,
          borderWidth: selected ? 2 : 1,
          opacity: locked ? 0.55 : 1,
        },
      ]}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: locked }}
      accessibilityLabel={accessibilityLabel}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.tile,
            { backgroundColor: selected ? gcChrome.navyRaised : tint.background },
          ]}
        >
          <MaterialCommunityIcons
            name={TILE_ICONS[index % TILE_ICONS.length]}
            size={26}
            color={selected ? gcChrome.onNavy : tint.icon}
          />
        </View>

        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: foreground }]} numberOfLines={2}>
              {tier.name}
            </Text>
            {tier.badge ? (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: selected ? gcChrome.navyRaised : theme.surfaceContainerHigh,
                  },
                ]}
              >
                <Text style={[styles.badgeText, { color: muted }]} numberOfLines={1}>
                  {tier.badge}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.targetRow}>
            <MaterialCommunityIcons name="truck-outline" size={16} color={muted} />
            <Text style={[styles.target, { color: muted }]} numberOfLines={1}>
              {targetLabel}
            </Text>
          </View>
        </View>

        <View style={styles.rewardCol}>
          <View
            style={[
              styles.rewardPill,
              {
                backgroundColor: selected ? 'rgba(255,178,125,0.22)' : rewardTint.background,
              },
            ]}
          >
            <Text
              style={[styles.reward, { color: selected ? '#FFD9BE' : rewardTint.text }]}
              numberOfLines={1}
            >
              {formatSignedETB(tier.reward)}
            </Text>
          </View>
          {tier.projected_total !== null ? (
            <Text style={[styles.projected, { color: muted }]} numberOfLines={1}>
              {fill(t('gc_projected_total'), { amount: formatETB(tier.projected_total) })}
            </Text>
          ) : null}
        </View>
      </View>

      {locked && tier.unlock_rule ? (
        <View style={styles.lockedRow}>
          <MaterialCommunityIcons name="lock-outline" size={14} color={muted} />
          <Text style={[styles.unlock, { color: muted }]} numberOfLines={2}>
            {tier.unlock_rule}
          </Text>
        </View>
      ) : null}

      {selected && safetyLine ? (
        <>
          <View style={[styles.divider, { backgroundColor: gcChrome.divider }]} />
          <View style={styles.safetyRow}>
            <MaterialCommunityIcons name="cog-outline" size={18} color={gcChrome.onNavyMuted} />
            <Text style={[styles.safetyText, { color: gcChrome.onNavyMuted }]} numberOfLines={2}>
              {safetyLine}
            </Text>
            <View style={styles.selectedPill}>
              <MaterialCommunityIcons name="check-circle" size={14} color={gcChrome.onNavy} />
              <Text style={styles.selectedText}>{t('gc_selected')}</Text>
            </View>
          </View>
        </>
      ) : null}
    </TouchableOpacity>
  );
}

export const TierCard = memo(TierCardComponent);

const styles = StyleSheet.create({
  card: {
    borderRadius: gcRadius.lg,
    padding: space(4),
    gap: space(2),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space(3),
  },
  tile: {
    width: 54,
    height: 54,
    borderRadius: gcRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: space(2),
    paddingTop: space(1),
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
  },
  name: {
    ...gcType.title,
    fontSize: 17,
    lineHeight: 22,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: space(2),
    paddingVertical: 2,
    borderRadius: gcRadius.full,
    flexShrink: 0,
  },
  badgeText: {
    ...gcType.label,
    fontSize: 10,
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
  },
  target: {
    ...gcType.label,
    fontSize: 12,
    flexShrink: 1,
  },
  rewardCol: {
    alignItems: 'flex-end',
    gap: space(1),
  },
  rewardPill: {
    paddingHorizontal: space(2.5),
    paddingVertical: space(1),
    borderRadius: gcRadius.md,
  },
  reward: {
    ...gcType.label,
    fontSize: 15,
  },
  projected: {
    ...gcType.label,
    fontSize: 11,
  },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
  },
  unlock: {
    ...gcType.label,
    fontSize: 11,
    flexShrink: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth * 2,
    marginTop: space(1),
  },
  safetyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
  },
  safetyText: {
    ...gcType.label,
    fontSize: 12,
    flex: 1,
  },
  selectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    paddingHorizontal: space(2.5),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  selectedText: {
    ...gcType.label,
    fontSize: 11,
    color: gcChrome.onNavy,
  },
});
