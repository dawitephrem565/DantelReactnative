import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { gcLayout, gcRadius, gcType, space } from '../theme';

interface HowItWorksSheetProps {
  visible: boolean;
  onClose: () => void;
}

const SECTIONS = [
  { icon: 'check-decagram-outline', titleKey: 'gc_hiw_counts_title', bodyKey: 'gc_hiw_counts_body' },
  { icon: 'clock-outline', titleKey: 'gc_hiw_waiting_title', bodyKey: 'gc_hiw_waiting_body' },
  { icon: 'backup-restore', titleKey: 'gc_hiw_returns_title', bodyKey: 'gc_hiw_returns_body' },
  { icon: 'cash-multiple', titleKey: 'gc_hiw_payout_title', bodyKey: 'gc_hiw_payout_body' },
] as const;

export function HowItWorksSheet({ visible, onClose }: HowItWorksSheetProps) {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.dismissArea} onPress={onClose} accessible={false} />
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: theme.surface }]}>
          <View style={styles.handle} />
          <Text style={[styles.heading, { color: theme.onSurface }]}>{t('gc_how_it_works')}</Text>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {SECTIONS.map((section) => (
              <View key={section.titleKey} style={styles.section}>
                <MaterialCommunityIcons name={section.icon} size={20} color={theme.primary} />
                <View style={styles.sectionText}>
                  <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>
                    {t(section.titleKey)}
                  </Text>
                  <Text style={[styles.sectionBody, { color: theme.onSurfaceVariant }]}>
                    {t(section.bodyKey)}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
          <TouchableOpacity
            style={[styles.close, { backgroundColor: theme.primary }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('gc_close')}
          >
            <Text style={[styles.closeLabel, { color: theme.onPrimary }]}>{t('gc_close')}</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 13, 20, 0.45)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '80%',
    borderTopLeftRadius: gcRadius.lg,
    borderTopRightRadius: gcRadius.lg,
    paddingHorizontal: gcLayout.gutter,
    paddingTop: space(3),
    paddingBottom: gcLayout.gutter,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    marginBottom: space(4),
  },
  heading: {
    ...gcType.hero,
    fontSize: 20,
    marginBottom: space(3),
  },
  content: {
    gap: space(4),
    paddingBottom: space(3),
  },
  section: {
    flexDirection: 'row',
    gap: space(3),
  },
  sectionText: {
    flex: 1,
    gap: space(1),
  },
  sectionTitle: {
    ...gcType.title,
  },
  sectionBody: {
    ...gcType.body,
  },
  close: {
    minHeight: gcLayout.minTouch,
    borderRadius: gcRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: {
    ...gcType.label,
    fontSize: 15,
  },
});
