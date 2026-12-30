import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/AuthContext';
import ChallengeHeader from './ChallengeHeader';
import InviteWaitingCard from './InviteWaitingCard';
import ActiveChallengeDashboardScreen from './ActiveChallengeDashboardScreen';
import ChallengeResultScreen from './ChallengeResultScreen';
import {
  ChallengeFriend,
  ChallengeProgress,
  displayNameFor,
  fetchChallenge,
  fetchNamesFor,
  fetchProgress,
} from '@/lib/challengeFriend';

export default function ChallengeFriendDetailScreen({ challengeId }: { challengeId: string }) {
  const theme = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [challenge, setChallenge] = useState<ChallengeFriend | null>(null);
  const [host, setHost] = useState<ChallengeProgress | null>(null);
  const [opponent, setOpponent] = useState<ChallengeProgress | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.uid) return;
    try {
      const c = await fetchChallenge(challengeId);
      if (!c) {
        setChallenge(null);
        return;
      }
      const names = await fetchNamesFor([c.host_id, c.opponent_id].filter((x): x is string => !!x));
      const withNames: ChallengeFriend = {
        ...c,
        host_name: displayNameFor(c.host_id, names, c.host_id === user.uid ? 'You' : 'Host'),
        opponent_name: c.opponent_id
          ? displayNameFor(c.opponent_id, names, c.opponent_id === user.uid ? 'You' : 'Friend')
          : null,
      };
      setChallenge(withNames);

      if (c.status === 'active') {
        setHost({
          user_id: c.host_id,
          name: withNames.host_name || 'Host',
          amount: 0,
          percent: 0,
        });
        setOpponent({
          user_id: c.opponent_id || '',
          name: withNames.opponent_name || 'Friend',
          amount: 0,
          percent: 0,
        });
        try {
          const p = await fetchProgress(c, user.uid);
          setHost({ ...p.host, name: withNames.host_name || p.host.name });
          setOpponent({ ...p.opponent, name: withNames.opponent_name || p.opponent.name });
        } catch (e) {
          console.warn('progress load failed', e);
        }
      }
    } catch (e) {
      console.warn('detail load failed', e);
    } finally {
      setLoading(false);
    }
  }, [challengeId, user?.uid]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge" />
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      </View>
    );
  }

  if (!challenge) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge" />
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: theme.outline }]}>This challenge no longer exists.</Text>
        </View>
      </View>
    );
  }

  const isHost = challenge.host_id === user?.uid;

  if (challenge.status === 'active' && host && opponent) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="The Race" titleColor={theme.primary} backColor={theme.primary} />
        <ActiveChallengeDashboardScreen challenge={challenge} host={host} opponent={opponent} />
      </View>
    );
  }

  if (challenge.status === 'completed' || challenge.status === 'expired' || challenge.status === 'declined') {
    const fallbackHost: ChallengeProgress = { user_id: challenge.host_id, name: challenge.host_name || 'Host', amount: 0, percent: 0 };
    const fallbackOpp: ChallengeProgress = { user_id: challenge.opponent_id || '', name: challenge.opponent_name || 'Friend', amount: 0, percent: 0 };
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge Result" />
        <ChallengeResultScreen challenge={challenge} host={host || fallbackHost} opponent={opponent || fallbackOpp} />
      </View>
    );
  }

  if (challenge.status === 'pending' && isHost) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge" titleColor={theme.primary} backColor={theme.primary} />
        <View style={styles.content}>
          <InviteWaitingCard challenge={challenge} isHost />
        </View>
      </View>
    );
  }

  if (challenge.status === 'negotiating') {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Negotiation" subtitle={isHost ? undefined : 'Offer in progress'} />
        <View style={styles.content}>
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
            <View style={[styles.bigAvatar, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="handshake-outline" size={28} color="#ffffff" />
            </View>
            <Text style={[styles.title, { color: theme.onSurface }]}>Negotiation in progress</Text>
            <Text style={[styles.sub, { color: theme.outline }]}>
              {isHost ? 'Your friend wants to adjust the terms.' : 'The host is reviewing your offer.'}
            </Text>
            <Pressable onPress={() => router.push({ pathname: '/challenge-friend/[id]/accept', params: { id: challenge.id } })} style={[styles.cta, { backgroundColor: theme.primary }]}>
              <Text style={styles.ctaText}>Review offer</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ChallengeHeader title="Challenge Invite" />
      <View style={styles.content}>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
          <View style={[styles.bigAvatar, { backgroundColor: theme.primary }]}>
            <MaterialCommunityIcons name="trophy-outline" size={28} color="#ffffff" />
          </View>
          <Text style={[styles.title, { color: theme.onSurface }]}>You’re invited to a sales race!</Text>
          <Text style={[styles.sub, { color: theme.outline }]}>
            {challenge.host_name} challenges you to earn Br {Number(challenge.target_amount).toLocaleString()} in commissions.
          </Text>
          <Pressable onPress={() => router.push({ pathname: '/challenge-friend/[id]/accept', params: { id: challenge.id } })} style={[styles.cta, { backgroundColor: '#059669' }]}>
            <Text style={styles.ctaText}>View & respond</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16 },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, alignItems: 'center' },
  bigAvatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', marginTop: 14, textAlign: 'center' },
  sub: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  cta: {
    alignSelf: 'stretch',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 16,
  },
  ctaText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  errorText: { fontSize: 15, fontWeight: '600' },
});
