import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/AuthContext';
import ChallengeHeader from './ChallengeHeader';
import {
  createChallenge,
  PrivacyMode,
  searchUsersByUsername,
} from '@/lib/challengeFriend';

const PRIMARY = '#155EEF';
const SUCCESS = '#006c4a';
const SUCCESS_DIM = '#4edea3';
const DURATION_WEEKS = [
  { label: '1 Week', days: 7 },
  { label: '2 Weeks', days: 14 },
  { label: '3 Weeks', days: 21 },
  { label: '4 Weeks', days: 28 },
];
const EMOJIS = ['⚡', '🔥', '🏆', '🚀', '💎', '🎯', '⚽', '🏀'];
const TEAM_SIZE_PRESETS = [5, 10, 25];

interface Opponent {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
}

function SectionLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text style={[styles.sectionLabel, { color: theme.outline }]}>{children}</Text>
  );
}

function SectionCard({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.sectionCard,
        { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outline },
      ]}
    >
      {children}
    </View>
  );
}

function FieldLabel({ children }: { children: string | React.ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>{children}</Text>;
}

export default function CreateChallengeScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Opponent[]>([]);
  const [opponent, setOpponent] = useState<Opponent | null>(null);

  const [target, setTarget] = useState('');
  const [weeks, setWeeks] = useState(1);
  const [allowOthers, setAllowOthers] = useState(false);
  const [teamSize, setTeamSize] = useState(5);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [scope, setScope] = useState<'any' | 'store' | 'product'>('any');
  const [emoji, setEmoji] = useState('⚡');
  const [creating, setCreating] = useState(false);

  const runSearch = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const hits = await searchUsersByUsername(trimmed);
      setResults(hits.filter((h) => h.id !== user?.uid));
    } catch (e) {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleCreate = async () => {
    const amount = Number(target);
    if (!amount || amount <= 0) {
      Alert.alert('Missing target', 'Set a target amount first.');
      return;
    }
    if (!user?.uid) return;
    setCreating(true);
    try {
      const endDate = new Date(Date.now() + weeks * 7 * 86400000).toISOString();
      const created = await createChallenge({
        hostId: user.uid,
        opponentId: opponent?.id ?? null,
        opponentContact: opponent ? null : null,
        challengeName: name.trim() || null,
        targetAmount: amount,
        endDate,
        privacyMode: 'directional',
      });
      router.replace({ pathname: '/challenge-friend/[id]', params: { id: created.id } });
    } catch (e) {
      Alert.alert('Could not create', 'Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const stepUp = () => setTeamSize((v) => Math.min(100, v + 5));
  const stepDown = () => setTeamSize((v) => Math.max(0, v - 5));

  const previewName = name.trim() || 'Untitled Challenge';
  const previewAmount = target || '0';
  const progressW = Number(target) > 0 ? Math.min(100, (Number(target) * 0.4)) : 40;

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ChallengeHeader title="Challenge" titleColor={PRIMARY} backColor={PRIMARY} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Section 1: Basics */}
        <View style={styles.sectionWrapper}>
          <SectionLabel>Basics</SectionLabel>
          <SectionCard>
            <View style={styles.fieldBlock}>
              <FieldLabel>Challenge Name</FieldLabel>
              <View style={[styles.textInput, { backgroundColor: theme.surface }]}>
                <TextInput
                  style={[styles.textInputText, { color: theme.onSurface }]}
                  placeholder="e.g., Ramadan Hustle"
                  placeholderTextColor={theme.outline}
                  value={name}
                  onChangeText={setName}
                />
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <FieldLabel>Select Opponent</FieldLabel>
              <View style={[styles.searchInput, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
                <MaterialCommunityIcons name="magnify" size={18} color={theme.outline} />
                <TextInput
                  style={styles.searchInputText}
                  placeholder="Search friends or teams..."
                  placeholderTextColor={theme.outline}
                  value={query}
                  onChangeText={(t) => {
                    setQuery(t);
                    runSearch(t);
                  }}
                  autoCapitalize="none"
                />
                {searching ? <ActivityIndicator size="small" color={PRIMARY} /> : null}
              </View>

              <View style={styles.selectedChips}>
                {opponent ? (
                  <View style={[styles.selectedChip, { backgroundColor: PRIMARY + '14' }]}>
                    <View style={[styles.selectedChipAvatar, { backgroundColor: theme.primaryContainer }]}>
                      <Text style={styles.selectedChipAvatarText}>
                        {(opponent.full_name || opponent.username || '?').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[styles.selectedChipName, { color: PRIMARY }]}>
                      @{opponent.username || opponent.full_name}
                    </Text>
                    <Pressable onPress={() => setOpponent(null)}>
                      <MaterialCommunityIcons name="close" size={16} color={PRIMARY} />
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {results.length > 0 && !opponent ? (
                <View style={[styles.resultsCard, { backgroundColor: theme.surfaceContainerLow, borderColor: theme.outlineVariant }]}>
                  {results.map((r) => (
                    <Pressable
                      key={r.id}
                      onPress={() => {
                        setOpponent(r);
                        setQuery('');
                        setResults([]);
                      }}
                      style={styles.resultRow}
                    >
                      <View style={[styles.resultAvatar, { backgroundColor: theme.primaryContainer }]}>
                        <Text style={styles.resultAvatarText}>
                          {(r.full_name || r.username || '?').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.resultInfo}>
                        <Text style={[styles.resultName, { color: theme.onSurface }]}>{r.full_name || r.username}</Text>
                        <Text style={[styles.resultUser, { color: theme.outline }]}>@{r.username}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          </SectionCard>
        </View>

        {/* Section 2: Rules */}
        <View style={styles.sectionWrapper}>
          <SectionLabel>Rules</SectionLabel>
          <SectionCard>
            <View style={styles.fieldBlock}>
              <FieldLabel>Target Amount (ETB)</FieldLabel>
              <View style={[styles.amountBox, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
                <TextInput
                  style={[styles.amountInput, { color: PRIMARY }]}
                  placeholder="0.00"
                  placeholderTextColor={PRIMARY + '55'}
                  value={target}
                  onChangeText={setTarget}
                  keyboardType="number-pad"
                />
                <Text style={[styles.amountSuffix, { color: theme.outline }]}>ETB</Text>
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <FieldLabel>Duration</FieldLabel>
              <View style={[styles.segmentedControl, { backgroundColor: theme.surfaceContainer, borderColor: theme.outlineVariant }]}>
                {DURATION_WEEKS.map((d) => {
                  const active = weeks === d.days / 7;
                  return (
                    <Pressable
                      key={d.label}
                      onPress={() => setWeeks(d.days / 7)}
                      style={[
                        styles.segmentBtn,
                        active
                          ? [styles.segmentBtnActive, { backgroundColor: theme.surfaceContainerLowest, borderColor: PRIMARY }]
                          : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentBtnText,
                          { color: active ? PRIMARY : theme.onSurfaceVariant },
                        ]}
                      >
                        {d.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </SectionCard>
        </View>

        {/* Section 3: Team Settings */}
        <View style={styles.sectionWrapper}>
          <SectionLabel>Team Settings</SectionLabel>
          <SectionCard>
            <View style={styles.toggleRow}>
              <View style={styles.toggleText}>
                <Text style={[styles.toggleTitle, { color: theme.onSurface }]}>Allow others to join</Text>
                <Text style={[styles.toggleDesc, { color: theme.outline }]}>
                  Let the community discover and participate
                </Text>
              </View>
              <Pressable
                onPress={() => setAllowOthers((v) => !v)}
                style={[
                  styles.switch,
                  { backgroundColor: allowOthers ? PRIMARY : theme.surfaceVariant },
                ]}
              >
                <View
                  style={[
                    styles.switchKnob,
                    { backgroundColor: '#ffffff', alignSelf: allowOthers ? 'flex-end' : 'flex-start' },
                  ]}
                />
              </Pressable>
            </View>

            <View
              style={[
                styles.teamSizeContainer,
                { opacity: allowOthers ? 1 : 0.5, pointerEvents: allowOthers ? 'auto' : 'none' },
              ]}
            >
              <FieldLabel>Max Team Size</FieldLabel>
              <View style={[styles.stepperBox, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
                <Pressable onPress={stepDown} style={[styles.stepperBtn, { backgroundColor: theme.surfaceContainer, borderColor: theme.outlineVariant }]}>
                  <MaterialCommunityIcons name="minus" size={18} color={PRIMARY} />
                </Pressable>
                <View style={styles.stepperValueWrap}>
                  <Text style={[styles.stepperValue, { color: theme.onSurface }]}>{teamSize}</Text>
                  <Text style={[styles.stepperSub, { color: theme.outline }]}>Participants</Text>
                </View>
                <Pressable onPress={stepUp} style={[styles.stepperBtn, { backgroundColor: theme.surfaceContainer, borderColor: theme.outlineVariant }]}>
                  <MaterialCommunityIcons name="plus" size={18} color={PRIMARY} />
                </Pressable>
              </View>
              <View style={styles.presetRow}>
                {TEAM_SIZE_PRESETS.map((n) => (
                  <Pressable
                    key={n}
                    onPress={() => setTeamSize(n)}
                    style={[styles.presetBtn, { borderColor: theme.outlineVariant }]}
                  >
                    <Text style={[styles.presetBtnText, { color: theme.onSurfaceVariant }]}>{n}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => setTeamSize(999)}
                  style={[styles.presetBtn, { borderColor: theme.outlineVariant }]}
                >
                  <Text style={[styles.presetBtnText, { color: theme.onSurfaceVariant }]}>∞</Text>
                </Pressable>
              </View>
            </View>
          </SectionCard>
        </View>

        {/* Section 4: Advanced Options */}
        <View style={styles.sectionWrapper}>
          <Pressable
            onPress={() => setAdvancedOpen((v) => !v)}
            style={styles.advancedToggle}
          >
            <Text style={[styles.sectionLabel, { color: theme.outline }]}>Advanced Options</Text>
            <MaterialCommunityIcons
              name="chevron-down"
              size={20}
              color={theme.outline}
              style={{ transform: [{ rotate: advancedOpen ? '180deg' : '0deg' }] }}
            />
          </Pressable>

          {advancedOpen ? (
            <SectionCard>
              <View style={styles.fieldBlock}>
                <FieldLabel>Product / Store Scope</FieldLabel>
                <View
                  style={[
                    styles.selectBox,
                    { backgroundColor: theme.surface, borderColor: theme.outlineVariant },
                  ]}
                >
                  <Text style={[styles.selectText, { color: theme.onSurfaceVariant }]}>
                    {scope === 'any' ? 'Any product' : scope === 'store' ? 'Specific store' : 'Specific product'}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={20} color={theme.outline} />
                </View>
              </View>
            </SectionCard>
          ) : null}
        </View>

        {/* Section 5: Challenge Icon */}
        <View style={styles.sectionWrapper}>
          <SectionLabel>Challenge Icon</SectionLabel>
          <SectionCard>
            <Text style={[styles.iconDesc, { color: theme.onSurfaceVariant }]}>
              Choose an emoji to represent your challenge
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.emojiRow}
            >
              {EMOJIS.map((e) => {
                const active = emoji === e;
                return (
                  <Pressable
                    key={e}
                    onPress={() => setEmoji(e)}
                    style={[
                      styles.emojiSwatch,
                      { backgroundColor: theme.surfaceContainer },
                      active ? [styles.emojiSwatchActive, { borderColor: PRIMARY }] : null,
                    ]}
                  >
                    <Text style={styles.emojisSwatchText}>{e}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Live Preview Card */}
            <View style={[styles.previewCard, { backgroundColor: PRIMARY }]}>
              <View style={styles.previewInner}>
                <View style={styles.previewHeader}>
                  <Text style={styles.previewLabel}>Active Challenge Preview</Text>
                  <Text style={styles.previewEmoji}>{emoji}</Text>
                </View>
                <Text style={styles.previewName}>{previewName}</Text>
                <View style={styles.previewParticipants}>
                  <View style={[styles.previewAvatar, { backgroundColor: SUCCESS }]}>
                    <Text style={styles.previewAvatarText}>Y</Text>
                  </View>
                  {opponent ? (
                    <View style={[styles.previewAvatar, { backgroundColor: PRIMARY }]}>
                      <Text style={styles.previewAvatarText}>
                        {(opponent.full_name || opponent.username || '?').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  ) : (
                    <View style={[styles.previewAvatar, { backgroundColor: PRIMARY + '33' }]}>
                      <Text style={styles.previewAvatarText}>+</Text>
                    </View>
                  )}
                  <View style={[styles.previewAvatar, { backgroundColor: PRIMARY + '33' }]}>
                    <Text style={styles.previewAvatarText}>+12</Text>
                  </View>
                </View>
                <View style={styles.previewProgress}>
                  <View style={styles.previewProgressRow}>
                    <Text style={styles.previewProgressLabel}>Progress</Text>
                    <Text style={styles.previewProgressAmount}>0 / {previewAmount} ETB</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progressW}%`, backgroundColor: SUCCESS_DIM }]} />
                  </View>
                </View>
              </View>
            </View>
          </SectionCard>
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.outlineVariant }]}>
        <Pressable
          onPress={handleCreate}
          disabled={creating}
          style={[styles.createBtn, { backgroundColor: PRIMARY, opacity: creating ? 0.7 : 1 }]}
        >
          {creating ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <>
              <Text style={styles.createBtnText}>Create Challenge</Text>
              <MaterialCommunityIcons name="lightning-bolt" size={20} color="#ffffff" />
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 24, paddingBottom: 112, gap: 24, maxWidth: 600, alignSelf: 'center', width: '100%' },

  sectionWrapper: { gap: 12 },
  sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },

  sectionCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 24,
    gap: 20,
    shadowColor: '#155EEF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  fieldBlock: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },

  textInput: {
    height: 48,
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderWidth: 1,
  },
  textInputText: { fontSize: 16, height: 48 },

  searchInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    borderRadius: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  searchInputText: { flex: 1, fontSize: 16, height: 48 },

  selectedChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  selectedChipAvatar: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  selectedChipAvatarText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  selectedChipName: { fontSize: 14, fontWeight: '600' },

  resultsCard: { borderRadius: 8, overflow: 'hidden', borderWidth: 1 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
  },
  resultAvatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  resultAvatarText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  resultInfo: { flex: 1 },
  resultName: { fontSize: 14, fontWeight: '600' },
  resultUser: { fontSize: 11, marginTop: 1 },

  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 1,
  },
  amountInput: { flex: 1, fontSize: 24, fontWeight: '700', height: 48 },
  amountSuffix: { fontSize: 14, fontWeight: '700' },

  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
    height: 48,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  segmentBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  segmentBtnText: { fontSize: 13, fontWeight: '700' },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleText: { flex: 1, paddingRight: 12 },
  toggleTitle: { fontSize: 16, fontWeight: '700' },
  toggleDesc: { fontSize: 12, marginTop: 2 },
  switch: {
    width: 48,
    height: 24,
    borderRadius: 12,
    padding: 2,
    justifyContent: 'center',
  },
  switchKnob: { width: 20, height: 20, borderRadius: 10 },

  teamSizeContainer: { gap: 12, marginTop: 8 },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    gap: 8,
  },
  stepperBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  stepperValueWrap: { alignItems: 'center' },
  stepperValue: { fontSize: 20, fontWeight: '700' },
  stepperSub: { fontSize: 10, fontWeight: '700' },

  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetBtn: {
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetBtnText: { fontSize: 11, fontWeight: '700' },

  advancedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  selectBox: {
    height: 48,
    borderRadius: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: { fontSize: 15 },

  iconDesc: { fontSize: 14, lineHeight: 20 },
  emojiRow: { gap: 12, paddingVertical: 4 },
  emojisSwatch: {},
  emojiSwatch: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  emojiSwatchActive: {
    borderWidth: 2,
  },
  emojisSwatchText: { fontSize: 28 },

  previewCard: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
    padding: 20,
  },
  previewInner: { gap: 12 },
  previewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  previewLabel: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.75)', textTransform: 'uppercase', letterSpacing: 0.5 },
  previewEmoji: { fontSize: 28 },
  previewName: { fontSize: 20, fontWeight: '700', color: '#ffffff' },
  previewParticipants: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  previewAvatar: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  previewAvatarText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  previewProgress: { gap: 6 },
  previewProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  previewProgressLabel: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.75)', textTransform: 'uppercase', letterSpacing: 0.5 },
  previewProgressAmount: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.75)' },
  progressTrack: { height: 8, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 999 },

  footer: {
    padding: 16,
    borderTopWidth: 1,
    paddingBottom: 24,
  },
  createBtn: {
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    shadowColor: '#155EEF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  createBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
});
