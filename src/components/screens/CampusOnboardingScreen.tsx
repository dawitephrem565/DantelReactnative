import { track } from '@/lib/analytics';
import {
  CAMPUS_GOAL_KEY,
  CAMPUS_GOAL_OPTIONS,
  CAMPUS_ONBOARDED_KEY,
  SIM,
  campusOnboardingCopy as C,
} from '@/lib/campusOnboarding';
import { useAuth } from '@/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LordIcon from '@/components/ui/LordIcon';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TOTAL_STEPS = 8;

const NAVY = '#0B2C50';
const BLUE = '#155EEF';
const BG = '#F5F6FA';

export default function CampusOnboardingScreen() {
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [goalId, setGoalId] = useState('goal-2k-week');
  const [customGoal, setCustomGoal] = useState('');
  const [deliveryStage, setDeliveryStage] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const riderX = useRef(new Animated.Value(0)).current;
  const celebrate = useRef(new Animated.Value(0)).current;
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const firstName =
    (typeof user?.displayName === 'string' && user.displayName.trim().split(/\s+/)[0]) ||
    (typeof user?.email === 'string' ? user.email.split('@')[0] : '') ||
    '';

  useEffect(() => {
    track('onboarding_step_view', { step: step + 1 });
    if (step === 4) startDeliveryAnimation();
    else setDeliveryStage(0);
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [step]);

  const goToStep = useCallback(
    (next: number) => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      slideAnim.setValue(next > step ? 40 : -40);
      fadeAnim.setValue(0);
      setStep(next);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start();
    },
    [step, fadeAnim, slideAnim],
  );

  const startDeliveryAnimation = useCallback(() => {
    riderX.setValue(-SCREEN_WIDTH);
    celebrate.setValue(0);
    const stages = [1, 2, 3, 4, 5];
    stages.forEach((s, i) => {
      timersRef.current.push(
        setTimeout(() => setDeliveryStage(s), 700 * (i + 1)),
      );
    });
    timersRef.current.push(
      setTimeout(() => {
        Animated.spring(celebrate, { toValue: 1, useNativeDriver: true, friction: 4 }).start();
      }, 700 * stages.length + 250),
    );
    timersRef.current.push(
      setTimeout(() => {
        Animated.timing(riderX, {
          toValue: SCREEN_WIDTH - 90,
          duration: 2200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }).start();
      }, 700 * 3 + 200),
    );
  }, [celebrate, riderX]);

  const finish = useCallback(async (skipped: boolean) => {
    try {
      await AsyncStorage.setItem(CAMPUS_ONBOARDED_KEY, 'true');
      if (!skipped) {
        const opt = CAMPUS_GOAL_OPTIONS.find((o) => o.id === goalId);
        const value =
          goalId === 'goal-custom' ? Number(customGoal) || 0 : (opt?.value ?? 0);
        await AsyncStorage.setItem(
          CAMPUS_GOAL_KEY,
          JSON.stringify({ id: goalId, value, label: opt?.label ?? 'custom' }),
        );
        track('onboarding_goal_set', { goal_id: goalId, goal_value: value });
      }
      track(skipped ? 'onboarding_skip' : 'onboarding_complete', { step: step + 1 });
    } catch {}
    router.replace('/treat');
  }, [customGoal, goalId, step]);

  const handleBack = () => {
    if (step === 0) return;
    goToStep(step - 1);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.topBtn}
          onPress={handleBack}
          hitSlop={8}
          disabled={step === 0}
        >
          {step > 0 && <Ionicons name="arrow-back" size={22} color="#0F172A" />}
        </TouchableOpacity>
        <View style={styles.progressDots}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === step && styles.dotActive,
                i < step && styles.dotDone,
              ]}
            />
          ))}
        </View>
        <TouchableOpacity style={styles.topBtn} hitSlop={8} onPress={() => finish(true)}>
          {step < TOTAL_STEPS - 1 && <Text style={styles.skipText}>Skip</Text>}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View
          style={[styles.body, { opacity: fadeAnim, transform: [{ translateX: slideAnim }] }]}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {step === 0 && <WelcomeStep />}
            {step === 1 && <ChallengeStep />}
            {step === 2 && <HowItWorksStep />}
            {step === 3 && <OrderDemoStep />}
            {step === 4 && (
              <DeliveryStep stage={deliveryStage} riderX={riderX} celebrate={celebrate} />
            )}
            {step === 5 && <RewardStep />}
            {step === 6 && (
              <GoalStep
                goalId={goalId}
                customGoal={customGoal}
                onSelectGoal={setGoalId}
                onChangeCustom={setCustomGoal}
              />
            )}
            {step === 7 && <ReadyStep firstName={firstName} />}
          </ScrollView>

          {/* Footer CTA */}
          <View style={styles.footer}>
            {step === 0 && (
              <>
                <PrimaryButton label={C.welcomePrimary} onPress={() => goToStep(1)} />
                <SecondaryButton label={C.welcomeSecondary} onPress={() => finish(true)} />
              </>
            )}
            {step === 1 && (
              <>
                <PrimaryButton label={C.challengeYes} onPress={() => goToStep(2)} />
                <SecondaryButton label={C.challengeHow} onPress={() => goToStep(2)} />
              </>
            )}
            {step === 2 && (
              <PrimaryButton label={C.howCta} onPress={() => goToStep(3)} />
            )}
            {step === 3 && (
              <PrimaryButton label={C.demoCta} onPress={() => goToStep(4)} />
            )}
            {step === 4 && (
              <PrimaryButton
                label={C.deliveryCta}
                onPress={() => goToStep(5)}
                disabled={deliveryStage < 5}
              />
            )}
            {step === 5 && <PrimaryButton label={C.rewardCta} onPress={() => goToStep(6)} />}
            {step === 6 && <PrimaryButton label={C.goalCta} onPress={() => goToStep(7)} />}
            {step === 7 && (
              <PrimaryButton label={C.readyCta} onPress={() => finish(false)} />
            )}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------------- Steps ---------------- */

function WelcomeStep() {
  return (
    <View style={styles.stepWrap}>
      <View style={styles.heroCircle}>
        <LordIcon name="student" size={120} />
      </View>
      <Text style={styles.headline}>{C.welcomeHeadline}</Text>
      <Text style={styles.bodyText}>{C.welcomeBody}</Text>
      <View style={styles.trustPill}>
        <Ionicons name="people-outline" size={14} color={BLUE} />
        <Text style={styles.trustPillText}>Join students already using Dantel</Text>
      </View>
    </View>
  );
}

function ChallengeStep() {
  return (
    <View style={styles.stepWrap}>
      <View style={styles.heroCircle}>
        <LordIcon name="consultation" size={110} />
      </View>
      <Text style={styles.headline}>{C.challengeHeadline}</Text>
      <View style={styles.chatWrap}>
        <View style={styles.chatBubble}>
          <Text style={styles.chatName}>Friend</Text>
          <Text style={styles.chatText}>{C.challengeFriendMsg}</Text>
        </View>
        <View style={styles.chatProductRow}>
          <View style={styles.chatProductThumb}>
            <Text style={{ fontSize: 26 }}>{SIM.productEmoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.chatProductName}>{SIM.productName}</Text>
            <Text style={styles.chatProductPrice}>{SIM.productPrice} ETB</Text>
          </View>
        </View>
      </View>
      <Text style={styles.question}>{C.challengeQuestion}</Text>
    </View>
  );
}

function HowItWorksStep() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  const a3 = useRef(new Animated.Value(0)).current;
  const anims = [a1, a2, a3];
  useEffect(() => {
    anims.forEach((a, i) => {
      Animated.timing(a, {
        toValue: 1,
        duration: 400,
        delay: 350 * i,
        useNativeDriver: true,
      }).start();
    });
  }, []);
  const steps = [
    { icon: 'search', title: C.howStep1Title, desc: C.howStep1Desc },
    { icon: 'basket', title: C.howStep2Title, desc: C.howStep2Desc },
    { icon: 'star', title: C.howStep3Title, desc: C.howStep3Desc },
  ] as const;
  return (
    <View style={styles.stepWrap}>
      <Text style={styles.headline}>{C.howHeadline}</Text>
      <View style={styles.chatProductRowStatic}>
        <View style={styles.chatProductThumb}>
          <Text style={{ fontSize: 26 }}>{SIM.productEmoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.chatProductName}>{SIM.productName}</Text>
          <Text style={styles.chatProductPrice}>{SIM.productPrice} ETB</Text>
        </View>
      </View>
      {steps.map((s, i) => (
        <Animated.View
          key={i}
          style={[
            styles.stepCard,
            { opacity: anims[i], transform: [{ translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] },
          ]}
        >
          <View style={styles.stepNum}>
            <Text style={styles.stepNumText}>{i + 1}</Text>
          </View>
          <View style={[styles.stepEmojiCircle]}>
            <LordIcon name={s.icon} size={34} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepCardTitle}>{s.title}</Text>
            <Text style={styles.stepCardDesc}>{s.desc}</Text>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

function OrderDemoStep() {
  const total = SIM.productPrice + SIM.deliveryFee;
  return (
    <View style={styles.stepWrap}>
      <Text style={styles.headline}>{C.demoHeadline}</Text>
      <View style={styles.simBadge}>
        <Ionicons name="information-circle-outline" size={14} color="#B45309" />
        <Text style={styles.simBadgeText}>{C.demoBadge}</Text>
      </View>
      <View style={styles.orderCard}>
        <View style={styles.chatProductRowStatic}>
          <View style={styles.chatProductThumb}>
            <Text style={{ fontSize: 26 }}>{SIM.productEmoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.chatProductName}>{SIM.productName}</Text>
            <Text style={styles.chatProductPrice}>{SIM.productPrice} ETB</Text>
          </View>
        </View>
        <View style={styles.orderDivider} />
        <OrderRow label={C.demoProductLabel} value={`${SIM.productPrice} ETB`} />
        <OrderRow label={C.demoDeliveryLabel} value={`${SIM.deliveryFee} ETB`} />
        <OrderRow label="Total" value={`${total} ETB`} bold />
        <View style={styles.paysNote}>
          <Ionicons name="person-circle-outline" size={16} color={NAVY} />
          <Text style={styles.paysNoteText}>{C.demoPaysNote}</Text>
        </View>
        <View style={styles.friendRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{SIM.friendName[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.friendName}>{SIM.friendName}</Text>
            <Text style={styles.friendMeta}>{SIM.friendPhone} · {SIM.location}</Text>
          </View>
        </View>
        <View style={styles.rewardRow}>
          <Text style={styles.rewardLabel}>{C.demoRewardLabel}</Text>
          <Text style={styles.rewardValue}>+{SIM.reward} ETB</Text>
        </View>
      </View>
    </View>
  );
}

function DeliveryStep({
  stage,
  riderX,
  celebrate,
}: {
  stage: number;
  riderX: Animated.Value;
  celebrate: Animated.Value;
}) {
  const stages = [
    C.deliveryStage1,
    C.deliveryStage2,
    C.deliveryStage3,
    C.deliveryStage4,
    C.deliveryStage5,
  ];
  const stageIcons = ['basket', 'star', 'gift', 'delivery', 'confetti'] as const;
  const done = stage >= 5;
  return (
    <View style={styles.stepWrap}>
      <Text style={styles.headlineSmall}>{C.deliveryWon}</Text>
      <View style={styles.trackWrap}>
        <View style={styles.trackLine} />
        <View style={[styles.trackFill, { width: `${(Math.min(stage, 5) / 5) * 100}%` }]} />
        {stages.map((label, i) => (
          <View key={i} style={[styles.trackNode, { left: `${(i / 4) * 100}%` }]}>
            <View style={[styles.trackDot, stage > i && styles.trackDotDone]}>
              <LordIcon name={stageIcons[i]} size={20} />
            </View>
            <Text style={[styles.trackLabel, stage > i && styles.trackLabelDone]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        ))}
        <Animated.View style={[styles.rider, { transform: [{ translateX: riderX }] }]}>
          <LordIcon name="delivery" size={56} />
        </Animated.View>
      </View>
      {done && (
        <Animated.View style={[styles.earnPanel, { opacity: celebrate, transform: [{ scale: celebrate }] }]}>
          <Text style={styles.earnBig}>{C.deliveryEarned}</Text>
          <Text style={styles.earnNote}>{C.deliveryNote}</Text>
          <Text style={styles.earnIllustrative}>{C.deliveryIllustrative}</Text>
        </Animated.View>
      )}
    </View>
  );
}

function RewardStep() {
  const options = [
    { emoji: '☕', title: C.rewardCoffee, desc: C.rewardCoffeeDesc },
    { emoji: '🍽️', title: C.rewardFood, desc: C.rewardFoodDesc },
    { emoji: '💵', title: C.rewardCash, desc: C.rewardCashDesc },
  ];
  return (
    <View style={styles.stepWrap}>
      <View style={styles.heroCircle}>
        <LordIcon name="heart" size={110} />
      </View>
      <Text style={styles.headline}>{C.rewardHeadline}</Text>
      <Text style={styles.bodyText}>{C.rewardBody}</Text>
      {options.map((o) => (
        <View key={o.title} style={styles.rewardOption}>
          <View style={styles.rewardOptionEmoji}>
            <Text style={{ fontSize: 26 }}>{o.emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rewardOptionTitle}>{o.title}</Text>
            <Text style={styles.rewardOptionDesc}>{o.desc}</Text>
          </View>
        </View>
      ))}
      <View style={styles.conditionsBox}>
        <Ionicons name="alert-circle-outline" size={15} color="#64748B" />
        <Text style={styles.conditionsText}>{C.rewardConditions}</Text>
      </View>
    </View>
  );
}

function GoalStep({
  goalId,
  customGoal,
  onSelectGoal,
  onChangeCustom,
}: {
  goalId: string;
  customGoal: string;
  onSelectGoal: (id: string) => void;
  onChangeCustom: (v: string) => void;
}) {
  return (
    <View style={styles.stepWrap}>
      <View style={styles.heroCircle}>
        <LordIcon name="growth" size={110} />
      </View>
      <Text style={styles.headline}>{C.goalHeadline}</Text>
      {CAMPUS_GOAL_OPTIONS.map((opt) => {
        const selected = goalId === opt.id;
        return (
          <TouchableOpacity
            key={opt.id}
            style={[styles.goalOption, selected && styles.goalOptionSelected]}
            activeOpacity={0.8}
            onPress={() => onSelectGoal(opt.id)}
          >
            <View style={[styles.radio, selected && styles.radioSelected]}>
              {selected && <View style={styles.radioInner} />}
            </View>
            <Text style={[styles.goalLabel, selected && styles.goalLabelSelected]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
      {goalId === 'goal-custom' && (
        <TextInput
          style={styles.goalInput}
          placeholder="Enter amount in ETB"
          placeholderTextColor="#94A3B8"
          keyboardType="numeric"
          value={customGoal}
          onChangeText={(v) => onChangeCustom(v.replace(/[^0-9]/g, ''))}
        />
      )}
      <Text style={styles.goalBody}>{C.goalBody}</Text>
    </View>
  );
}

function ReadyStep({ firstName }: { firstName: string }) {
  return (
    <View style={styles.stepWrap}>
      <View style={styles.lottieWrap}>
        <LordIcon name="confetti" size={150} />
      </View>
      <Text style={styles.headline}>
        {firstName ? `${firstName}, ${C.readyHeadline}` : C.readyHeadline}
      </Text>
      <Text style={styles.bodyText}>{C.readyBody}</Text>
      {[C.readyPoint1, C.readyPoint2, C.readyPoint3].map((p) => (
        <View key={p} style={styles.reminderRow}>
          <View style={styles.reminderCheck}>
            <Ionicons name="checkmark" size={13} color="#FFFFFF" />
          </View>
          <Text style={styles.reminderText}>{p}</Text>
        </View>
      ))}
      <Text style={styles.attribution}>Animated icons by Lordicon</Text>
    </View>
  );
}

/* ---------------- Shared bits ---------------- */

function PrimaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.primaryBtn, disabled && styles.primaryBtnDisabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      <Text style={styles.primaryBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.secondaryBtn} onPress={onPress} activeOpacity={0.7}>
      <Text style={styles.secondaryBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

function OrderRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.orderRow}>
      <Text style={[styles.orderRowLabel, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.orderRowValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 52,
  },
  topBtn: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#64748B',
  },
  progressDots: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#D9DEE7',
  },
  dotDone: {
    backgroundColor: '#93B4F5',
  },
  dotActive: {
    width: 22,
    backgroundColor: BLUE,
  },
  body: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    flexGrow: 1,
    justifyContent: 'center',
  },
  stepWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 8 : 16,
    paddingTop: 8,
    gap: 8,
    backgroundColor: BG,
  },
  headline: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 12,
    lineHeight: 35,
    textAlign: 'center',
    width: '100%',
    maxWidth: 400,
  },
  headlineSmall: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 18,
    textAlign: 'center',
    width: '100%',
    maxWidth: 400,
  },
  bodyText: {
    fontSize: 15.5,
    fontWeight: '500',
    color: '#475569',
    lineHeight: 23,
    marginBottom: 18,
    textAlign: 'center',
    width: '100%',
    maxWidth: 400,
  },
  heroCircle: {
    alignSelf: 'center',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#E8F1FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
    overflow: 'hidden',
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#E8F1FF',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 6,
    marginTop: 6,
  },
  trustPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: BLUE,
  },
  chatWrap: {
    marginBottom: 18,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  chatBubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    alignSelf: 'center',
    maxWidth: '100%',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  chatName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#94A3B8',
    marginBottom: 3,
  },
  chatText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    lineHeight: 21,
    textAlign: 'center',
  },
  chatProductRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginTop: 12,
    gap: 12,
    width: '100%',
  },
  chatProductRowStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
    gap: 12,
    width: '100%',
    maxWidth: 400,
  },
  chatProductThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FDEEF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatProductName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  chatProductPrice: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  question: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    width: '100%',
    maxWidth: 400,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    width: '100%',
    maxWidth: 400,
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: NAVY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepEmojiCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#E8F1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  stepCardDesc: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
    lineHeight: 17,
  },
  simBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
    marginBottom: 12,
  },
  simBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    width: '100%',
    maxWidth: 400,
  },
  orderDivider: {
    height: 1,
    backgroundColor: '#EEF0F4',
    marginVertical: 10,
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  orderRowLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#64748B',
  },
  orderRowValue: {
    fontSize: 13.5,
    color: '#334155',
    fontWeight: '700',
  },
  bold: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  paysNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F1FF',
    borderRadius: 10,
    padding: 10,
    gap: 7,
    marginVertical: 10,
  },
  paysNoteText: {
    flex: 1,
    fontSize: 13.2,
    fontWeight: '800',
    color: NAVY,
    textAlign: 'center',
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCE9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: NAVY,
  },
  friendName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  friendMeta: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 1,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EAF7EE',
    borderRadius: 12,
    padding: 12,
  },
  rewardLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
    marginRight: 8,
  },
  rewardValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#15803D',
  },
  trackWrap: {
    height: 178,
    marginBottom: 16,
    marginTop: 10,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  trackLine: {
    position: 'absolute',
    top: 82,
    left: 10,
    right: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
  },
  trackFill: {
    position: 'absolute',
    top: 82,
    left: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#22C55E',
  },
  trackNode: {
    position: 'absolute',
    top: 64,
    alignItems: 'center',
    width: 64,
    marginLeft: -32,
  },
  trackDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackDotDone: {
    borderColor: '#22C55E',
    backgroundColor: '#DCFCE7',
  },
  trackLabel: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 5,
    textAlign: 'center',
  },
  trackLabelDone: {
    color: '#15803D',
    fontWeight: '600',
  },
  rider: {
    position: 'absolute',
    top: 4,
    left: 0,
  },
  earnPanel: {
    backgroundColor: '#EAF7EE',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    width: '100%',
    maxWidth: 400,
    marginTop: 12,
  },
  earnBig: {
    fontSize: 23,
    fontWeight: '900',
    color: '#15803D',
    marginBottom: 6,
    textAlign: 'center',
  },
  earnNote: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#166534',
    textAlign: 'center',
    marginBottom: 8,
  },
  earnIllustrative: {
    fontSize: 11.5,
    color: '#64748B',
    fontStyle: 'italic',
  },
  rewardOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    width: '100%',
    maxWidth: 400,
  },
  rewardOptionEmoji: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FDE68A33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardOptionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  rewardOptionDesc: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  conditionsBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#F1F3F9',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    width: '100%',
    maxWidth: 400,
  },
  conditionsText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 17,
  },
  goalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 15,
    marginBottom: 9,
    gap: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    width: '100%',
    maxWidth: 400,
  },
  goalOptionSelected: {
    borderColor: BLUE,
    backgroundColor: '#F0F5FF',
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: BLUE,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: BLUE,
  },
  goalLabel: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#334155',
  },
  goalLabelSelected: {
    color: NAVY,
    fontWeight: '900',
  },
  goalInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BLUE,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
    width: '100%',
    maxWidth: 400,
    textAlign: 'center',
  },
  goalBody: {
    fontSize: 12.8,
    fontWeight: '500',
    color: '#94A3B8',
    lineHeight: 18,
    marginTop: 6,
    textAlign: 'center',
    width: '100%',
    maxWidth: 400,
  },
  lottieWrap: {
    height: 150,
    width: 150,
    marginBottom: 8,
  },
  attribution: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 14,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
    width: '100%',
    maxWidth: 400,
  },
  reminderCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  reminderText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    lineHeight: 20,
  },
  primaryBtn: {
    backgroundColor: NAVY,
    borderRadius: 14,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  primaryBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  primaryBtnText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  secondaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#64748B',
  },
});
