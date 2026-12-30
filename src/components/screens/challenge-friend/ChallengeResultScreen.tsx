import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';
import { ChallengeFriend, ChallengeProgress } from '@/lib/challengeFriend';

export default function ChallengeResultScreen({
  challenge,
  host,
  opponent,
}: {
  challenge: ChallengeFriend;
  host: ChallengeProgress;
  opponent: ChallengeProgress;
}) {
  const theme = useTheme();
  const router = useRouter();

  const ended = challenge.status === 'completed' || challenge.status === 'expired' || new Date(challenge.end_date).getTime() <= Date.now();
  const decided = ended && challenge.status !== 'expired' && challenge.status !== 'declined' && host.amount !== opponent.amount;
  const winnerName = host.amount > opponent.amount ? host.name : opponent.name;
  const isWin = decided;
  const margin = Math.abs(host.amount - opponent.amount);

  const headline = !ended
    ? 'Ended early'
    : challenge.status === 'expired'
    ? 'This challenge expired'
    : challenge.status === 'declined'
    ? 'Invite declined'
    : host.amount === opponent.amount
    ? "It's a tie! Split the bragging rights."
    : `${winnerName} takes the crown!`;

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View style={styles.content}>
        <View style={[styles.trophyIcon, { backgroundColor: isWin ? '#FFEDD5' : theme.surfaceContainerHigh }]}>
          <MaterialCommunityIcons name={isWin ? 'trophy' : 'emoticon-neutral-outline'} size={40} color={isWin ? '#FF8A34' : theme.outline} />
        </View>
        <Text style={[styles.headline, { color: theme.onSurface }]}>{headline}</Text>
        <Text style={[styles.subline, { color: theme.outline }]}>
          {decided
            ? `${winnerName} finished Br ${margin.toLocaleString()} ahead. Chapa to the loser — rematch?`
            : ended
            ? 'Set a new target and run it back.'
            : 'The challenge window closed.'}
        </Text>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
          <ResultRow theme={theme} label={host.name || 'You'} amount={host.amount} color="#155EEF" winner={host.amount > opponent.amount} />
          <View style={[styles.divider, { backgroundColor: theme.outlineVariant }]} />
          <ResultRow theme={theme} label={opponent.name || 'Friend'} amount={opponent.amount} color="#7c3aed" winner={opponent.amount > host.amount} />
        </View>

        <View style={[styles.targetRow, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
          <Text style={[styles.targetLabel, { color: theme.outline }]}>Target was</Text>
          <Text style={[styles.targetVal, { color: theme.onSurface }]}>Br {Number(challenge.target_amount).toLocaleString()}</Text>
        </View>

        <Pressable
          onPress={() => router.push('/challenge-friend/create')}
          style={[styles.rematchBtn, { backgroundColor: theme.primary }]}
        >
          <MaterialCommunityIcons name="repeat" size={18} color="#ffffff" />
          <Text style={styles.rematchText}>Challenge again</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.homeBtn}>
          <Text style={[styles.homeText, { color: theme.primary }]}>Back to challenges</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ResultRow({ theme, label, amount, color, winner }: any) {
  return (
    <View style={styles.resultRow}>
      <View style={[styles.rowAvatar, { backgroundColor: color }]}>
        <Text style={styles.rowAvatarText}>{label.charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={[styles.rowName, { color: theme.onSurface }]} numberOfLines={1}>
        {label}
      </Text>
      {winner ? (
        <View style={styles.winnerBadge}>
          <Text style={styles.winnerBadgeText}>WINNER</Text>
        </View>
      ) : null}
      <Text style={[styles.rowAmount, { color: theme.onSurface }]}>Br {amount.toLocaleString()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flex: 1, padding: 20, alignItems: 'center', justifyContent: 'center' },
  trophyIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  headline: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  subline: { fontSize: 14, textAlign: 'center', marginTop: 6, lineHeight: 20, paddingHorizontal: 12 },
  card: { alignSelf: 'stretch', borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 24 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  rowAvatarText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  rowName: { flex: 1, fontSize: 15, fontWeight: '700' },
  winnerBadge: { backgroundColor: '#059669', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  winnerBadgeText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  rowAmount: { fontSize: 15, fontWeight: '800' },
  divider: { height: 1, marginVertical: 12 },
  targetRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 12,
  },
  targetLabel: { fontSize: 13, fontWeight: '600' },
  targetVal: { fontSize: 14, fontWeight: '800' },
  rematchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'stretch',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 20,
  },
  rematchText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  homeBtn: { marginTop: 16, padding: 8 },
  homeText: { fontSize: 14, fontWeight: '700' },
});
