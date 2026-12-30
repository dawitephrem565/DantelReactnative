import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';

interface ChallengeHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
  titleColor?: string;
  backColor?: string;
}

export default function ChallengeHeader({ title, subtitle, right, onBack, titleColor, backColor }: ChallengeHeaderProps) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.surface }]}>
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.outlineVariant }]}>
        <Pressable
          onPress={onBack ? onBack : () => router.back()}
          style={[styles.backBtn, { backgroundColor: theme.surfaceContainerHigh }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color={backColor || theme.onSurface} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: titleColor || theme.onSurface }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.outline }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : <View style={styles.rightSpacer} />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: 'transparent' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1 },
  title: { fontSize: 17, fontWeight: '700' },
  subtitle: { fontSize: 12, marginTop: 1 },
  right: { minWidth: 38 },
  rightSpacer: { width: 38 },
});
