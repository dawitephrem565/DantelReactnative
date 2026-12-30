import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

interface SkeletonBlockProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: any;
  color?: string;
}

export function SkeletonBlock({ width = '100%', height = 16, borderRadius = 4, style, color = '#E2E8F0' }: SkeletonBlockProps) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: false }),
        Animated.timing(anim, { toValue: 0, duration: 800, easing: Easing.linear, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);

  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.6] });

  return (
    <Animated.View
      style={[
        { width, height, borderRadius, backgroundColor: color, opacity },
        style,
      ]}
    />
  );
}

export function SkeletonCard({ surface = '#ffffff', skeletonColor = '#E2E8F0' }: { surface?: string; skeletonColor?: string }) {
  return (
    <View style={[skeletonStyles.card, { backgroundColor: surface }]}>
      <View style={skeletonStyles.cardHeader}>
        <SkeletonBlock width={56} height={56} borderRadius={8} color={skeletonColor} />
        <View style={skeletonStyles.cardInfo}>
          <SkeletonBlock width="60%" height={14} borderRadius={4} color={skeletonColor} />
          <SkeletonBlock width="40%" height={12} borderRadius={4} style={{ marginTop: 6 }} color={skeletonColor} />
          <SkeletonBlock width="50%" height={12} borderRadius={4} style={{ marginTop: 6 }} color={skeletonColor} />
        </View>
      </View>
      <View style={skeletonStyles.pillRow}>
        <SkeletonBlock width={80} height={24} borderRadius={12} color={skeletonColor} />
        <SkeletonBlock width={120} height={14} borderRadius={4} color={skeletonColor} />
      </View>
      <View style={skeletonStyles.footerRow}>
        <SkeletonBlock width={90} height={32} borderRadius={16} color={skeletonColor} />
        <SkeletonBlock width={110} height={32} borderRadius={16} color={skeletonColor} />
      </View>
    </View>
  );
}

export function SkeletonCardList({ count = 4, surface, skeletonColor }: { count?: number; surface?: string; skeletonColor?: string }) {
  return (
    <View style={skeletonStyles.list}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} surface={surface} skeletonColor={skeletonColor} />
      ))}
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  list: { padding: 16 },
  card: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardInfo: { flex: 1, marginLeft: 12 },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  footerRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
});
