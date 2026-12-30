import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/hooks/use-theme';
import { gcLayout } from '../theme';

interface SkeletonBlockProps {
  height: number;
  width?: number | `${number}%`;
  radius?: number;
}

export function SkeletonBlock({ height, width = '100%', radius = gcLayout.skeletonRadius }: SkeletonBlockProps) {
  const theme = useTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.9, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );
  }, [opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { height, width, borderRadius: radius, backgroundColor: theme.surfaceContainerHigh },
        style,
      ]}
    />
  );
}
