import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Props {
  visible: boolean;
  onComplete: () => void;
}

export default function OnboardingModal({ visible, onComplete }: Props) {
  const theme = useTheme() as any;
  const { t } = useLanguage();
  const [step, setStep] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [showSkipConfirm, setShowSkipConfirm] = useState(false);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      setStep(0);
      setToast(null);
      setShowSkipConfirm(false);
      slideAnim.setValue(0);
      fadeAnim.setValue(1);
    }
  }, [visible]);

  const goToStep = useCallback((nextStep: number) => {
    slideAnim.setValue(nextStep > step ? 40 : -40);
    fadeAnim.setValue(0);
    setStep(nextStep);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [step, fadeAnim, slideAnim]);

  const handleOption = useCallback((optionIndex: number) => {
    if (step === 0) {
      if (optionIndex === 1) {
        setToast(t('onboarding_q1_no_toast'));
        setTimeout(() => { setToast(null); goToStep(1); }, 1800);
      } else {
        goToStep(1);
      }
    } else if (step === 1) {
      goToStep(2);
    }
  }, [step, goToStep, t]);

  const handlePrimaryCta = useCallback(() => onComplete(), [onComplete]);

  const handleSecondaryCta = useCallback(async () => {
    const url = 'https://www.tiktok.com/@dantel_app';
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) await Linking.openURL(url);
    } catch (_) { }
    onComplete();
  }, [onComplete]);

  const handleSkip = useCallback(() => setShowSkipConfirm(true), []);

  const handleSkipYes = useCallback(() => onComplete(), [onComplete]);

  const handleSkipNo = useCallback(() => {
    setShowSkipConfirm(false);
    goToStep(0);
  }, [goToStep]);

  const mascotEmoji = step === 0 ? '🤔' : step === 1 ? '💭' : step === 2 ? '✨' : '🚀';

  const step3Steps = [
    { emoji: '📸', label: t('onboarding_step1_label'), desc: t('onboarding_step1_desc') },
    { emoji: '📲', label: t('onboarding_step2_label'), desc: t('onboarding_step2_desc') },
    { emoji: '💰', label: t('onboarding_step3_label'), desc: t('onboarding_step3_desc') },
  ];

  return (
    <Modal visible={visible} animationType="fade" transparent={true} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: theme?.surface || '#ffffff' }]}>
          {/* Skip button */}
          {step < 3 && !showSkipConfirm && (
            <TouchableOpacity style={styles.skipBtn} onPress={handleSkip} activeOpacity={0.7}>
              <Text style={[styles.skipText, { color: theme?.outline || '#717880' }]}>{t('onboarding_skip')}</Text>
            </TouchableOpacity>
          )}

          {/* Progress Dots */}
          <View style={styles.progressRow}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[
                  styles.progressDot,
                  { backgroundColor: i === step ? theme?.primary || '#155EEF' : theme?.outlineVariant || '#c0c7d0' },
                  i === step && styles.progressDotActive,
                ]}
              />
            ))}
          </View>

          {/* Toast */}
          {toast && (
            <View style={[styles.toastBox, { backgroundColor: theme?.primary || '#155EEF' }]}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          )}

          {/* Skip Confirmation */}
          {showSkipConfirm ? (
            <View style={styles.skipConfirmWrap}>
              <View style={styles.mascotArea}>
                <View style={[styles.mascotCircle, { backgroundColor: theme?.primary || '#155EEF' }]}>
                  <Text style={styles.mascotEmoji}>🤗</Text>
                </View>
              </View>
              <Text style={[styles.title, { color: theme?.onSurface || '#1a1c1e' }]}>{t('onboarding_skip_title')}</Text>
              <View style={styles.skipConfirmBtns}>
                <TouchableOpacity
                  style={[styles.skipConfirmPrimary, { backgroundColor: theme?.primary || '#155EEF' }]}
                  activeOpacity={0.8}
                  onPress={handleSkipYes}
                >
                  <Text style={styles.skipConfirmPrimaryText}>{t('onboarding_skip_yes')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.skipConfirmSecondary, { borderColor: theme?.outlineVariant || '#c0c7d0' }]}
                  activeOpacity={0.7}
                  onPress={handleSkipNo}
                >
                  <Text style={[styles.skipConfirmSecondaryText, { color: theme?.onSurface || '#1a1c1e' }]}>{t('onboarding_skip_no')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateX: slideAnim }] }]}>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* Mascot */}
                <View style={styles.mascotArea}>
                  <View style={[styles.mascotCircle, { backgroundColor: theme?.primary || '#155EEF' }]}>
                    <Text style={styles.mascotEmoji}>{mascotEmoji}</Text>
                  </View>
                </View>

                {/* Title */}
                <Text style={[styles.title, { color: theme?.onSurface || '#1a1c1e' }]}>
                  {step === 0 ? t('onboarding_q1_title') : step === 1 ? t('onboarding_q2_title') : step === 2 ? t('onboarding_q3_title') : t('onboarding_q4_title')}
                </Text>

                {/* Subtitle */}
                {step <= 2 && (
                  <Text style={[styles.subtitle, { color: theme?.onSurfaceVariant || '#41474f' }]}>
                    {step === 0 ? t('onboarding_q1_subtitle') : step === 1 ? t('onboarding_q2_subtitle') : t('onboarding_q3_subtitle')}
                  </Text>
                )}

                {/* Step 0 - Options + I Understand */}
                {step === 0 && (
                  <View style={styles.optionsWrap}>
                    <TouchableOpacity
                      style={[styles.optionBtn, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}
                      activeOpacity={0.7}
                      onPress={() => handleOption(0)}
                    >
                      <Text style={[styles.optionText, { color: theme?.onSurface || '#1a1c1e' }]}>{t('onboarding_q1_yes')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.optionBtn, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}
                      activeOpacity={0.7}
                      onPress={() => handleOption(1)}
                    >
                      <Text style={[styles.optionText, { color: theme?.onSurface || '#1a1c1e' }]}>{t('onboarding_q1_no')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.iUnderstandBtn, { borderColor: theme?.primary || '#155EEF' }]}
                      activeOpacity={0.7}
                      onPress={() => goToStep(1)}
                    >
                      <Text style={[styles.iUnderstandText, { color: theme?.primary || '#155EEF' }]}>{t('onboarding_i_understand')}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Step 1 - Options */}
                {step === 1 && (
                  <View style={styles.optionsWrap}>
                    {[0, 1, 2].map((i) => (
                      <TouchableOpacity
                        key={i}
                        style={[styles.optionBtn, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}
                        activeOpacity={0.7}
                        onPress={() => handleOption(i)}
                      >
                        <Text style={[styles.optionText, { color: theme?.onSurface || '#1a1c1e' }]}>
                          {i === 0 ? t('onboarding_q2_mekato') : i === 1 ? t('onboarding_q2_imported') : t('onboarding_q2_dontknow')}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Step 2 - Process Cards */}
                {step === 2 && (
                  <View style={styles.stepsWrap}>
                    {step3Steps.map((s, i) => (
                      <View key={i} style={[styles.stepCard, { backgroundColor: theme?.surfaceContainerLow || '#f3f3f6' }]}>
                        <View style={styles.stepCardLeft}>
                          <Text style={styles.stepCardEmoji}>{s.emoji}</Text>
                          <View style={styles.stepCardTextCol}>
                            <Text style={[styles.stepCardLabel, { color: theme?.onSurface || '#1a1c1e' }]}>{s.label}</Text>
                            <Text style={[styles.stepCardDesc, { color: theme?.onSurfaceVariant || '#41474f' }]}>{s.desc}</Text>
                          </View>
                        </View>
                        {i < 2 && <View style={[styles.stepConnector, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />}
                      </View>
                    ))}
                    <TouchableOpacity
                      style={[styles.continueBtn, { backgroundColor: theme?.primary || '#155EEF' }]}
                      activeOpacity={0.8}
                      onPress={() => goToStep(3)}
                    >
                      <Text style={styles.continueBtnText}>{t('onboarding_continue')}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Step 3 - Final CTA */}
                {step === 3 && (
                  <View style={styles.finalWrap}>
                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: theme?.primary || '#155EEF' }]}
                      activeOpacity={0.8}
                      onPress={handlePrimaryCta}
                    >
                      <Text style={styles.primaryBtnText}>{t('onboarding_primary_cta')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { borderColor: theme?.outlineVariant || '#c0c7d0' }]}
                      activeOpacity={0.7}
                      onPress={handleSecondaryCta}
                    >
                      <Text style={[styles.secondaryBtnText, { color: theme?.onSurface || '#1a1c1e' }]}>
                        {t('onboarding_secondary_cta')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            </Animated.View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  container: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    height: SCREEN_HEIGHT * 0.8,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
  },
  skipBtn: {
    position: 'absolute',
    top: 20,
    right: 24,
    zIndex: 10,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 8,
    paddingBottom: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  progressDotActive: {
    width: 24,
    borderRadius: 4,
  },
  toastBox: {
    marginHorizontal: 24,
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  toastText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    alignItems: 'center',
  },
  mascotArea: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 20,
  },
  mascotCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mascotEmoji: {
    fontSize: 36,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  optionsWrap: {
    width: '100%',
    gap: 10,
    paddingTop: 4,
  },
  optionBtn: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
  },
  optionText: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  iUnderstandBtn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    marginTop: 4,
  },
  iUnderstandText: {
    fontSize: 14,
    fontWeight: '700',
  },
  stepsWrap: {
    width: '100%',
    gap: 0,
    paddingTop: 8,
  },
  stepCard: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  stepCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepCardTextCol: {
    flex: 1,
  },
  stepCardEmoji: {
    fontSize: 24,
    width: 40,
    textAlign: 'center',
  },
  stepCardLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  stepCardDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  stepConnector: {
    width: 2,
    height: 16,
    marginLeft: 32,
  },
  continueBtn: {
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  continueBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  finalWrap: {
    width: '100%',
    gap: 12,
    paddingTop: 12,
  },
  primaryBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  skipConfirmWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingBottom: 40,
  },
  skipConfirmBtns: {
    width: '100%',
    gap: 10,
    marginTop: 24,
  },
  skipConfirmPrimary: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  skipConfirmPrimaryText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  skipConfirmSecondary: {
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  skipConfirmSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
