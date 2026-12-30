import React, { useCallback, useEffect, useState } from 'react';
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
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/AuthContext';
import ChallengeHeader from './ChallengeHeader';
import {
  acceptChallenge,
  acceptCounterProposal,
  counterPropose,
  declineChallenge,
  fetchChallenge,
  fetchProgress,
  NegotiationRound,
} from '@/lib/challengeFriend';

export default function AcceptChallengeScreen({ challengeId }: { challengeId: string }) {
  const theme = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [challenge, setChallenge] = useState<any>(null);
  const [host, setHost] = useState<any>(null);
  const [opponent, setOpponent] = useState<any>(null);
  const [rounds, setRounds] = useState<NegotiationRound[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [mode, setMode] = useState<'view' | 'propose'>('view');
  const [target, setTarget] = useState('');
  const [days, setDays] = useState('14');

  const load = useCallback(async () => {
    if (!user?.uid) return;
    try {
      const c = await fetchChallenge(challengeId);
      if (!c) return;
      setChallenge(c);
      if (c.status === 'active') {
        const p = await fetchProgress(c, user.uid);
        setHost(p.host);
        setOpponent(p.opponent);
      }
      const { data: r } = await (await import('@/lib/supabaseClient')).supabase
        .from('challenge_friend_negotiation')
        .select('*')
        .eq('challenge_id', challengeId)
        .order('round_number', { ascending: true });
      setRounds(r || []);
    } catch (e) {
      console.warn('accept screen load failed', e);
    } finally {
      setLoading(false);
    }
  }, [challengeId, user?.uid]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const isHost = challenge?.host_id === user?.uid;
  const latest = rounds[rounds.length - 1];
  const myProposal = latest?.proposed_by === user?.uid;

  const handleAccept = async () => {
    setBusy(true);
    try {
      await acceptChallenge(challengeId, user!.uid);
      router.replace({ pathname: '/challenge-friend/[id]', params: { id: challengeId } });
    } catch (e) {
      Alert.alert('Could not accept', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptCounter = async () => {
    setBusy(true);
    try {
      await acceptCounterProposal(challengeId, latest.proposed_target, latest.proposed_end_date);
      router.replace({ pathname: '/challenge-friend/[id]', params: { id: challengeId } });
    } catch (e) {
      Alert.alert('Could not accept', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    setBusy(true);
    try {
      await declineChallenge(challengeId);
      router.back();
    } catch (e) {
      Alert.alert('Could not decline', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handlePropose = async () => {
    const amount = Number(target);
    if (!amount || amount <= 0) {
      Alert.alert('Missing target', 'Set a target amount first.');
      return;
    }
    setBusy(true);
    try {
      const end = new Date(Date.now() + Number(days) * 86400000).toISOString();
      await counterPropose(challengeId, user!.uid, amount, end);
      setMode('view');
      load();
    } catch (e: any) {
      Alert.alert('Negotiation ended', e?.message || 'Could not propose.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge Invite" />
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      </View>
    );
  }

  if (!challenge) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge Invite" />
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: theme.outline }]}>This challenge no longer exists.</Text>
        </View>
      </View>
    );
  }

  const opponentName = challenge.opponent_name || challenge.opponent_contact || 'Your friend';
  const hostName = challenge.host_name || 'A Dantel friend';
  const oppRoundsLeft = Math.max(0, 2 - rounds.length);
  const hostCanCounter = latest && !myProposal && rounds.length < 2;

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ChallengeHeader title={isHost ? 'Negotiating' : 'Challenge Invite'} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
          <View style={[styles.bigAvatar, { backgroundColor: theme.primary }]}>
            <MaterialCommunityIcons name="trophy-outline" size={30} color="#ffffff" />
          </View>
          <Text style={[styles.title, { color: theme.onSurface }]}>
            {isHost ? 'Your friend is negotiating' : `${hostName} wants to race you!`}
          </Text>
          <Text style={[styles.sub, { color: theme.outline }]}>
            {isHost ? `Review the latest offer below. You have ${hostCanCounter ? '1 counter-proposal' : 'no counters'} left.` : 'Accept to start the race, or make a counter-offer.'}
          </Text>

          <View style={styles.proposal}>
            <View style={[styles.proposalRow, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Text style={[styles.propLabel, { color: theme.outline }]}>Current target</Text>
              <Text style={[styles.propVal, { color: theme.onSurface }]}>Br {(latest?.proposed_target ?? challenge.target_amount).toLocaleString()}</Text>
            </View>
            <View style={[styles.proposalRow, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Text style={[styles.propLabel, { color: theme.outline }]}>End date</Text>
              <Text style={[styles.propVal, { color: theme.onSurface }]}>
                {new Date(latest?.proposed_end_date ?? challenge.end_date).toLocaleDateString()}
              </Text>
            </View>
            <View style={[styles.proposalRow, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Text style={[styles.propLabel, { color: theme.outline }]}>Privacy</Text>
              <Text style={[styles.propVal, { color: theme.onSurface }]}>
                {challenge.privacy_mode === 'exact' ? 'Exact amounts' : 'Directional (who’s ahead)'}
              </Text>
            </View>
          </View>

          {rounds.length > 0 ? (
            <View style={styles.roundsInfo}>
              <MaterialCommunityIcons name="information-outline" size={15} color={theme.outline} />
              <Text style={[styles.roundsText, { color: theme.outline }]}>
                {rounds.length} round{rounds.length > 1 ? 's' : ''} used · max 2. {isHost ? `Opponent counters left: ${oppRoundsLeft}` : `Your counters left: ${oppRoundsLeft}`}
              </Text>
            </View>
          ) : null}

          {!isHost ? (
            <>
              <Pressable onPress={handleAccept} disabled={busy} style={[styles.cta, { backgroundColor: '#059669', opacity: busy ? 0.6 : 1 }]}>
                {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.ctaText}>Accept challenge</Text>}
              </Pressable>
              <Pressable
                onPress={() => {
                  if (oppRoundsLeft <= 0) {
                    Alert.alert('No counters left', 'You’ve used both negotiation rounds. Accept or decline.');
                    return;
                  }
                  setMode('propose');
                }}
                disabled={busy}
                style={[styles.secondaryCta, { borderColor: theme.primary }]}
              >
                <Text style={[styles.secondaryCtaText, { color: theme.primary }]}>Negotiate target</Text>
              </Pressable>
              <Pressable onPress={handleDecline} disabled={busy} style={styles.decline}>
                <Text style={[styles.declineText, { color: theme.error }]}>Decline</Text>
              </Pressable>
            </>
          ) : latest && !myProposal ? (
            <>
              <Text style={[styles.offerFrom, { color: theme.outline }]}>
                {opponentName} proposed this offer
              </Text>
              <Pressable onPress={handleAcceptCounter} disabled={busy} style={[styles.cta, { backgroundColor: '#059669', opacity: busy ? 0.6 : 1 }]}>
                {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.ctaText}>Accept offer</Text>}
              </Pressable>
              <Pressable
                onPress={() => {
                  if (rounds.length >= 2) {
                    Alert.alert('Negotiation over', 'Max 2 rounds reached. Accept or the invite expires.');
                    return;
                  }
                  setMode('propose');
                }}
                disabled={busy}
                style={[styles.secondaryCta, { borderColor: theme.primary }]}
              >
                <Text style={[styles.secondaryCtaText, { color: theme.primary }]}>Counter-propose</Text>
              </Pressable>
            </>
          ) : latest && myProposal ? (
            <View style={[styles.waitingBox, { backgroundColor: theme.surfaceContainerHigh }]}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.waitingText, { color: theme.onSurfaceVariant }]}>Waiting for {opponentName}…</Text>
            </View>
          ) : (
            <View style={[styles.waitingBox, { backgroundColor: theme.surfaceContainerHigh }]}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.waitingText, { color: theme.onSurfaceVariant }]}>Waiting for a proposal…</Text>
            </View>
          )}
        </View>

        {mode === 'propose' ? (
          <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.primary }]}>
            <Text style={[styles.formTitle, { color: theme.onSurface }]}>Your offer</Text>
            <Text style={[styles.formSub, { color: theme.outline }]}>Round {Math.min(2, rounds.length + 1)} of 2 — make it count.</Text>
            <View style={[styles.inputBox, { borderColor: theme.outlineVariant }]}>
              <Text style={[styles.inputPrefix, { color: theme.outline }]}>Br</Text>
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder="Target amount"
                placeholderTextColor={theme.outline}
                value={target}
                onChangeText={setTarget}
                keyboardType="number-pad"
                autoFocus
              />
            </View>
            <View style={[styles.inputBox, { borderColor: theme.outlineVariant }]}>
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder="Duration in days"
                placeholderTextColor={theme.outline}
                value={days}
                onChangeText={setDays}
                keyboardType="number-pad"
              />
            </View>
            <Pressable onPress={handlePropose} disabled={busy} style={[styles.cta, { backgroundColor: theme.primary, opacity: busy ? 0.6 : 1 }]}>
              {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.ctaText}>Send offer</Text>}
            </Pressable>
            <Pressable onPress={() => setMode('view')} style={styles.decline}>
              <Text style={[styles.declineText, { color: theme.outline }]}>Cancel</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 48 },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, alignItems: 'center' },
  bigAvatar: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, fontWeight: '800', marginTop: 14, textAlign: 'center' },
  sub: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  proposal: { alignSelf: 'stretch', gap: 8, marginTop: 18 },
  proposalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  propLabel: { fontSize: 13, fontWeight: '600' },
  propVal: { fontSize: 14, fontWeight: '800' },
  roundsInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  roundsText: { fontSize: 12, fontWeight: '600' },
  offerFrom: { fontSize: 12, fontWeight: '600', marginTop: 16 },
  cta: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 16,
  },
  ctaText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  secondaryCta: {
    alignSelf: 'stretch',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 13,
    marginTop: 10,
  },
  secondaryCtaText: { fontSize: 15, fontWeight: '800' },
  decline: { alignSelf: 'center', padding: 12, marginTop: 2 },
  declineText: { fontSize: 14, fontWeight: '700' },
  waitingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'stretch',
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },
  waitingText: { fontSize: 13, fontWeight: '700' },
  formCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 18,
    marginTop: 16,
  },
  formTitle: { fontSize: 16, fontWeight: '800' },
  formSub: { fontSize: 12, marginTop: 2, marginBottom: 12 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 48,
    gap: 6,
    marginTop: 10,
  },
  inputPrefix: { fontSize: 16, fontWeight: '700' },
  input: { flex: 1, fontSize: 16 },
  errorText: { fontSize: 15, fontWeight: '600' },
});
