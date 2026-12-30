import { useTheme } from '@/hooks/use-theme';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  View,
  ViewToken,
} from 'react-native';

interface PhotoCarouselProps {
  images: string[];
  height?: number;
  borderRadius?: number;
  dotColor?: string;
}

const ROTATE_INTERVAL_MS = 3500;

export default function PhotoCarousel({
  images,
  height = 140,
  borderRadius = 0,
  dotColor,
}: PhotoCarouselProps) {
  const theme = useTheme() as any;
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList>(null);
  const indexRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isDraggingRef = useRef(false);

  const safeImages = Array.isArray(images) && images.length > 0 ? images.filter(Boolean) : [];
  const activeColor = dotColor || theme?.primary || '#155EEF';

  const stopAutoRotate = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startAutoRotate = () => {
    stopAutoRotate();
    if (safeImages.length < 2) return;
    timerRef.current = setInterval(() => {
      if (isDraggingRef.current) return;
      const next = (indexRef.current + 1) % safeImages.length;
      indexRef.current = next;
      setActiveIndex(next);
      listRef.current?.scrollToIndex({ index: next, animated: true });
    }, ROTATE_INTERVAL_MS);
  };

  useEffect(() => {
    startAutoRotate();
    return stopAutoRotate;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeImages.length]);

  if (safeImages.length === 0) {
    return (
      <View style={[styles.empty, { height, backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]} />
    );
  }

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems[0];
    if (first?.index != null && first.index !== indexRef.current) {
      indexRef.current = first.index;
      setActiveIndex(first.index);
    }
  }).current;

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    isDraggingRef.current = false;
    const index = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
    indexRef.current = index;
    setActiveIndex(index);
    startAutoRotate();
  };

  return (
    <View
      style={styles.container}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <FlatList
        ref={listRef}
        data={safeImages}
        keyExtractor={(uri, i) => `${uri}-${i}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 60 }}
        onScrollBeginDrag={() => { isDraggingRef.current = true; stopAutoRotate(); }}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        renderItem={({ item }) => (
          <View style={{ width, height }}>
            <Image source={{ uri: item }} style={[styles.image, { height, borderRadius }]} />
          </View>
        )}
      />
      {safeImages.length > 1 && (
        <View style={styles.dots}>
          {safeImages.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i === activeIndex ? activeColor : 'rgba(255,255,255,0.75)' },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', overflow: 'hidden' },
  image: { width: '100%', resizeMode: 'cover' },
  empty: { width: '100%' },
  dots: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
});