import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const DURATION = 4000;

// Instagram-stories style viewer for a set of posted images. Full-screen, per-photo
// progress bars, tap left/right to navigate, auto-advances, close returns.
export default function StoryViewer({
  photos,
  title,
  meta,
  onClose,
}: {
  photos: string[];
  title?: string;
  meta?: string;
  onClose: () => void;
}) {
  const list = (photos || []).filter(Boolean);
  const [index, setIndex] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!list.length) return;
    progress.setValue(0);
    const anim = Animated.timing(progress, { toValue: 1, duration: DURATION, useNativeDriver: false });
    anim.start(({ finished }) => {
      if (!finished) return;
      if (index < list.length - 1) setIndex(index + 1);
      else onClose();
    });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, list.length]);

  if (!list.length) return null;

  const next = () => (index < list.length - 1 ? setIndex(index + 1) : onClose());
  const prev = () => { if (index > 0) setIndex(index - 1); };
  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* progress bars */}
        <View style={styles.barRow}>
          {list.map((_, i) => (
            <View key={i} style={styles.barTrack}>
              {i < index ? (
                <View style={[styles.barFill, { width: '100%' }]} />
              ) : i === index ? (
                <Animated.View style={[styles.barFill, { width }]} />
              ) : null}
            </View>
          ))}
        </View>

        {/* header */}
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            {title ? <Text style={styles.title} numberOfLines={1}>{title}</Text> : null}
            {meta ? <Text style={styles.meta} numberOfLines={1}>{meta}</Text> : null}
          </View>
          <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn} accessibilityLabel="Close">
            <MaterialCommunityIcons name="close" size={26} color="#ffffff" />
          </Pressable>
        </View>

        {/* media + tap zones */}
        <View style={styles.media}>
          <Image source={{ uri: list[index] }} style={styles.img} resizeMode="contain" />
          <View style={styles.zones} pointerEvents="box-none">
            <Pressable style={styles.zone} onPress={prev} />
            <Pressable style={styles.zone} onPress={next} />
          </View>
        </View>

        {/* footer */}
        <View style={styles.foot}>
          <Text style={styles.count}>{index + 1} / {list.length}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  barRow: { flexDirection: 'row', gap: 4, paddingHorizontal: 12, paddingTop: 14 },
  barTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#ffffff' },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  title: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  meta: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  closeBtn: { padding: 4 },
  media: { flex: 1, justifyContent: 'center' },
  img: { width: '100%', height: '100%' },
  zones: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  zone: { flex: 1 },
  foot: { alignItems: 'center', paddingVertical: 16 },
  count: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
});
