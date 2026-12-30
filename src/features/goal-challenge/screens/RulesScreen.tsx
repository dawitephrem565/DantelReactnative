import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { gcLayout, gcRadius, gcType, space } from '../theme';

const SECTIONS = [
  { titleKey: 'gc_hiw_counts_title', bodyKey: 'gc_hiw_counts_body' },
  { titleKey: 'gc_hiw_waiting_title', bodyKey: 'gc_hiw_waiting_body' },
  { titleKey: 'gc_hiw_returns_title', bodyKey: 'gc_hiw_returns_body' },
  { titleKey: 'gc_hiw_payout_title', bodyKey: 'gc_hiw_payout_body' },
  { titleKey: 'gc_rules_commission_title', bodyKey: 'gc_rules_commission_body' },
  { titleKey: 'gc_rules_fraud_title', bodyKey: 'gc_rules_fraud_body' },
] as const;

export default function RulesScreen() {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <ScreenErrorBoundary>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {SECTIONS.map((section) => (
          <View
            key={section.titleKey}
            style={[styles.card, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}
          >
            <Text style={[styles.title, { color: theme.onSurface }]}>{t(section.titleKey)}</Text>
            <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>{t(section.bodyKey)}</Text>
          </View>
        ))}
        <Text style={[styles.footnote, { color: theme.onSurfaceVariant }]}>{t('gc_rules_footnote')}</Text>
      </ScrollView>
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(3),
  },
  card: {
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    padding: gcLayout.cardPadding,
    gap: space(2),
  },
  title: {
    ...gcType.title,
  },
  body: {
    ...gcType.body,
  },
  footnote: {
    ...gcType.label,
  },
});
