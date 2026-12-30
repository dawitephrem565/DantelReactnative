import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IS_DESKTOP = SCREEN_WIDTH >= 768;
import { useFocusEffect, useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/AuthContext';
import ChallengeHeader from './ChallengeHeader';
import {
  ChallengeCardData,
  fetchMyChallengesWithProgress,
  formatTimeLeft,
  hoursLeft,
} from '@/lib/challengeFriend';

const PRIMARY = '#155EEF';
const PRIMARY_CONTAINER = '#E0EAFF';
const SUCCESS = '#006c4a';
const SUCCESS_BG = '#82f5c1';
const ERROR = '#ba1a1a';
const ERROR_BG = '#ffdad6';

type FilterKey = 'all' | 'pending' | 'completed';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Active' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
];

const STATUS_PILL: Record<string, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Awaiting reply', bg: ERROR_BG, fg: ERROR },
  negotiating: { label: 'Negotiating', bg: '#E0EAFF', fg: PRIMARY },
  completed: { label: 'Finished', bg: SUCCESS_BG, fg: SUCCESS },
  expired: { label: 'Expired', bg: '#e2e8f8', fg: '#464555' },
  declined: { label: 'Declined', bg: ERROR_BG, fg: ERROR },
};

function clampPos(p: number): number {
  if (!p || p <= 0) return 6;
  return Math.max(6, Math.min(94, p));
}

function separatePositions(a: number, b: number, minGap = 22): [number, number] {
  let x = clampPos(a);
  let y = clampPos(b);
  if (Math.abs(x - y) < minGap) {
    const delta = (minGap - Math.abs(x - y)) / 2;
    if (x <= y) {
      x = clampPos(x - delta);
      y = clampPos(y + delta);
    } else {
      x = clampPos(x + delta);
      y = clampPos(y - delta);
    }
  }
  return [x, y];
}

function RaceAvatar({ initial, you, theme }: { initial: string; you: boolean; theme: any }) {
  return (
    <View
      style={[
        styles.raceAvatar,
        {
          borderColor: you ? PRIMARY : theme.outlineVariant,
          backgroundColor: theme.surface,
        },
        you ? styles.raceAvatarYou : null,
      ]}
    >
      <Text style={[styles.raceAvatarText, { color: you ? PRIMARY : theme.onSurfaceVariant }]}>
        {initial}
      </Text>
    </View>
  );
}

function MiniRaceTrack({
  myPercent,
  theirPercent,
  theirName,
  theme,
}: {
  myPercent: number;
  theirPercent: number;
  theirName: string;
  theme: any;
}) {
  const [myPos, theirPos] = separatePositions(myPercent, theirPercent);
  const theirLabel = (theirName.split(' ')[0] || 'Friend').slice(0, 8).toUpperCase();

  return (
    <View style={styles.track}>
      {/* The Track Bar */}
      <View
        style={[
          styles.trackBar,
          {
            backgroundColor: theme.surfaceContainer,
            width: `${Math.max(theirPercent, myPercent)}%`,
          },
        ]}
      />
      {/* Opponent Avatar (Trailing) */}
      <View style={[styles.trackMarker, { left: `${theirPos}%` }]}>
        <RaceAvatar initial={(theirName.charAt(0) || 'F').toUpperCase()} you={false} theme={theme} />
        <Text style={[styles.trackLabel, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
          {theirLabel}
        </Text>
      </View>
      {/* User Avatar (Leading) */}
      <View style={[styles.trackMarker, { left: `${myPos}%` }]}>
        <RaceAvatar initial="YOU" you theme={theme} />
        <Text style={[styles.trackLabel, { color: PRIMARY }]}>YOU</Text>
      </View>
    </View>
  );
}

function TimePill({ challenge }: { challenge: ChallengeCardData }) {
  const urgent = hoursLeft(challenge.end_date) <= 24;
  return (
    <View style={[styles.timePill, { backgroundColor: urgent ? ERROR_BG : '#E0EAFF' }]}>
      <Text style={[styles.timePillText, { color: urgent ? ERROR : PRIMARY }]}>
        {formatTimeLeft(challenge.end_date)}
      </Text>
    </View>
  );
}

function RoleBadge({ role }: { role: 'Owner' | 'Team Member' | 'Invited' }) {
  let bg = '#E0EAFF';
  let fg = PRIMARY;
  if (role === 'Owner') {
    bg = PRIMARY;
    fg = '#ffffff';
  } else if (role === 'Team Member') {
    bg = '#dcfce8';
    fg = SUCCESS;
  } else if (role === 'Invited') {
    bg = '#FFF7ED';
    fg = '#C2410C';
  }
  return (
    <View style={[styles.roleBadge, { backgroundColor: bg }]}>
      <Text style={[styles.roleBadgeText, { color: fg }]}>{role}</Text>
    </View>
  );
}

function ActiveCard({
  item,
  onPress,
  isCurrentUserHost,
}: {
  item: ChallengeCardData;
  onPress: () => void;
  isCurrentUserHost: boolean;
}) {
  const theme = useTheme();
  const target = Number(item.target_amount) || 1;
  const myPercent = Math.max(0, Math.min(100, (item.myAmount / target) * 100));
  const theirPercent = Math.max(0, Math.min(100, (item.theirAmount / target) * 100));
  const role: 'Owner' | 'Team Member' = isCurrentUserHost ? 'Owner' : 'Team Member';

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: theme.surfaceContainerLowest, borderColor: 'rgba(199,196,216,0.3)' },
      ]}
    >
      <View style={styles.cardTop}>
          <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
          <MaterialCommunityIcons name={'restaurant' as any} size={24} color={PRIMARY} />
        </View>
        <View style={styles.cardUserText}>
          <View style={styles.cardTitleRow}>
            <Text style={[styles.cardUserName, { color: theme.onSurface }]} numberOfLines={1}>
              {item.challenge_name || 'Sales race'}
            </Text>
            <RoleBadge role={role} />
          </View>
          <Text style={[styles.cardVs, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            vs. {item.theirName}
          </Text>
        </View>
        <View style={[styles.timePillWrap, { backgroundColor: '#e8eeff' }]}>
          <Text style={[styles.timePillText, { color: PRIMARY }]}>Ends in {formatTimeLeft(item.end_date)}</Text>
        </View>
      </View>

      <MiniRaceTrack
        myPercent={myPercent}
        theirPercent={theirPercent}
        theirName={item.theirName}
        theme={theme}
      />

      <View style={[styles.cardFooter, { borderTopColor: 'rgba(199,196,216,0.2)' }]}>
        <View>
          <Text style={[styles.cardGoal, { color: theme.onSurfaceVariant }]}>Current Progress</Text>
          <View style={styles.cardAmountRow}>
            <Text style={[styles.cardAmount, { color: PRIMARY }]}>Br {item.myAmount.toLocaleString()}</Text>
            <Text style={[styles.cardAmountSub, { color: theme.onSurfaceVariant }]}>
              {' '}
              / Br {target.toLocaleString()}
            </Text>
          </View>
        </View>
        <View style={styles.chevronBtn}>
          <MaterialCommunityIcons name="chevron-right" size={24} color={PRIMARY} />
        </View>
      </View>
    </Pressable>
  );
}

function InvitedCard({
  item,
  onPress,
  isCurrentUserHost,
}: {
  item: ChallengeCardData;
  onPress: () => void;
  isCurrentUserHost: boolean;
}) {
  const theme = useTheme();
  const target = Number(item.target_amount) || 1;
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: theme.surfaceContainerLowest, borderColor: 'rgba(199,196,216,0.3)' },
      ]}
    >
      <View style={styles.cardTop}>
          <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
          <MaterialCommunityIcons name={'workspace-premium' as any} size={24} color={PRIMARY} />
        </View>
        <View style={styles.cardUserText}>
          <View style={styles.cardTitleRow}>
            <Text style={[styles.cardUserName, { color: theme.onSurface }]} numberOfLines={1}>
              {item.challenge_name || 'Sales race'}
            </Text>
            <RoleBadge role="Invited" />
          </View>
          <Text style={[styles.cardVs, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            Invited by {item.host_name || 'Sarah J.'}
          </Text>
        </View>
        <View style={[styles.timePillWrap, { backgroundColor: '#e8eeff' }]}>
          <Text style={[styles.timePillText, { color: PRIMARY }]}>Starts in {formatTimeLeft(item.start_date)}</Text>
        </View>
      </View>

      <View
        style={[
          styles.invitedBox,
          { backgroundColor: theme.surfaceContainer, borderColor: theme.outlineVariant },
        ]}
      >
        <Text style={[styles.invitedBoxText, { color: theme.onSurfaceVariant }]}>
          You've been invited to join this challenge!
        </Text>
        <Pressable
          onPress={onPress}
          style={[styles.joinBtn, { backgroundColor: PRIMARY }]}
        >
          <MaterialCommunityIcons name="login" size={16} color="#ffffff" />
          <Text style={styles.joinBtnText}>Join Challenge</Text>
        </Pressable>
      </View>

      <View style={styles.cardFooter}>
        <View>
          <Text style={[styles.cardGoal, { color: theme.onSurfaceVariant }]}>Goal</Text>
          <Text style={[styles.cardAmount, { color: theme.onSurface }]}>
            Br {target.toLocaleString()}
          </Text>
        </View>
        <View style={styles.chevronBtn}>
          <MaterialCommunityIcons name="chevron-right" size={24} color={theme.onSurfaceVariant} />
        </View>
      </View>
    </Pressable>
  );
}

function InactiveCard({
  item,
  onPress,
  isCurrentUserHost,
}: {
  item: ChallengeCardData;
  onPress: () => void;
  isCurrentUserHost: boolean;
}) {
  const theme = useTheme();
  const pill = STATUS_PILL[item.status] || STATUS_PILL.pending;
  const role: 'Owner' | 'Team Member' = isCurrentUserHost ? 'Owner' : 'Team Member';
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: theme.surfaceContainerLowest, borderColor: 'rgba(199,196,216,0.3)' },
      ]}
    >
      <View style={styles.cardTop}>
        <View style={[styles.iconBox, { backgroundColor: theme.surfaceContainer }]}>
          <MaterialCommunityIcons
            name={item.status === 'completed' ? 'trophy-outline' : 'clock-outline'}
            size={24}
            color={theme.outline}
          />
        </View>
        <View style={styles.cardUserText}>
          <View style={styles.cardTitleRow}>
            <Text style={[styles.cardUserName, { color: theme.onSurface }]} numberOfLines={1}>
              {item.challenge_name || 'Sales race'}
            </Text>
            <RoleBadge role={role} />
          </View>
          <Text style={[styles.cardVs, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            vs. {item.theirName}
          </Text>
        </View>
        <View style={[styles.timePillWrap, { backgroundColor: pill.bg }]}>
          <Text style={[styles.timePillText, { color: pill.fg, fontWeight: '700' }]}>{pill.label}</Text>
        </View>
      </View>

      <View style={[styles.cardFooter, { borderTopColor: 'rgba(199,196,216,0.2)' }]}>
        <View>
          <Text style={[styles.cardGoal, { color: theme.onSurfaceVariant }]}>Goal: Br {Number(item.target_amount).toLocaleString()}</Text>
        </View>
        <View style={[styles.chevronBtn, { opacity: 0.6 }]}>
          <MaterialCommunityIcons name="chevron-right" size={24} color={theme.onSurfaceVariant} />
        </View>
      </View>
    </Pressable>
  );
}

function renderCardFor(
  item: ChallengeCardData,
  onPress: () => void,
  currentUserId: string | null
) {
  const isCurrentUserHost = item.host_id === currentUserId;
  if (item.status === 'active') {
    return <ActiveCard key={item.id} item={item} onPress={onPress} isCurrentUserHost={isCurrentUserHost} />;
  }
  if (item.status === 'pending' || item.status === 'negotiating') {
    return <InvitedCard key={item.id} item={item} onPress={onPress} isCurrentUserHost={isCurrentUserHost} />;
  }
  return <InactiveCard key={item.id} item={item} onPress={onPress} isCurrentUserHost={isCurrentUserHost} />;
}

function isInvited(item: ChallengeCardData): boolean {
  return item.status === 'pending' || item.status === 'negotiating';
}

function YourContributionCard({ total }: { total: number }) {
  return (
    <View style={styles.contributionCard}>
      <View style={styles.contributionInner}>
        <Text style={styles.contributionLabel}>Your Contribution</Text>
        <Text style={styles.contributionAmount}>Br {total.toLocaleString()}</Text>
        <View style={styles.contributionPill}>
          <MaterialCommunityIcons name="star" size={16} color="#ffffff" />
          <Text style={styles.contributionPillText}>Top 5% Contributor</Text>
        </View>
      </View>
      <View style={styles.contributionGlow1} />
      <View style={styles.contributionGlow2} />
    </View>
  );
}

const MOCK_LEADERBOARD = [
  { name: 'Sarah J.', amount: 1800, initial: 'S' },
  { name: 'Mark T.', amount: 1450, initial: 'M' },
  { name: 'Amina K.', amount: 1200, initial: 'A' },
];

function TopMembersCard() {
  const theme = useTheme();
  return (
    <View style={[styles.leaderboardCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
      <Text style={[styles.leaderboardTitle, { color: theme.onSurface }]}>Top Members</Text>
      <View style={styles.leaderboardList}>
        {MOCK_LEADERBOARD.map((m, idx) => (
          <View key={m.name} style={styles.leaderboardItem}>
            <View style={styles.leaderboardItemLeft}>
              <Text style={[styles.leaderboardRank, idx === 0 ? styles.leaderboardRankFirst : styles.leaderboardRankOther]}>
                0{idx + 1}
              </Text>
              <View style={[styles.leaderboardAvatar, { backgroundColor: theme.surfaceContainer }]}>
                <Text style={{ color: PRIMARY, fontWeight: '800' }}>{m.initial}</Text>
              </View>
              <Text style={[styles.leaderboardName, { color: theme.onSurface }]}>{m.name}</Text>
            </View>
            <Text style={[styles.leaderboardAmount, { color: theme.onSurfaceVariant }]}>Br {m.amount.toLocaleString()}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function ChallengeFriendHomeScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const [challenges, setChallenges] = useState<ChallengeCardData[]>([]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!user?.uid) return;
      if (!silent) setLoading(true);
      try {
        const list = await fetchMyChallengesWithProgress(user.uid);
        setChallenges(list);
      } catch (e) {
        console.warn('challenge friend load failed', e);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.uid]
  );

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load])
  );

  const filtered = challenges.filter((c) => {
    if (filter === 'all') return true;
    if (filter === 'pending') return c.status === 'pending' || c.status === 'negotiating' || isInvited(c);
    return c.status === 'completed' || c.status === 'expired' || c.status === 'declined';
  });

  const pendingInvites = challenges.filter(
    (c) => c.status === 'pending' || c.status === 'negotiating' || isInvited(c)
  );

  const totalMyAmount = challenges.reduce((sum, c) => sum + (c.myAmount || 0), 0);

  const renderItem = ({ item }: { item: ChallengeCardData }) => {
    const onPress = () =>
      router.push({ pathname: '/challenge-friend/[id]', params: { id: item.id } });
    return renderCardFor(item, onPress, user?.uid);
  };

  const ListHeader = (
    <View>
      {/* New Invites */}
      <View style={styles.invitesSection}>
        <Text style={[styles.sectionLabel, { color: theme.onSurfaceVariant }]}>New Invites</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.invitesRow}
        >
          <Pressable onPress={() => router.push('/challenge-friend/create')} style={styles.inviteItem}>
            <View
              style={[styles.inviteAdd, { borderColor: PRIMARY, backgroundColor: theme.surfaceContainerLow }]}
            >
              <MaterialCommunityIcons name="plus" size={28} color={PRIMARY} />
            </View>
            <Text style={[styles.inviteName, { color: theme.onSurfaceVariant }]}>New</Text>
          </Pressable>

          {pendingInvites.map((item) => {
            const name = item.theirName;
            return (
              <Pressable
                key={item.id}
                onPress={() => router.push({ pathname: '/challenge-friend/[id]', params: { id: item.id } })}
                style={styles.inviteItem}
              >
                <View
                  style={[
                    styles.inviteRing,
                    { borderColor: theme.outlineVariant, backgroundColor: theme.surface },
                  ]}
                >
                  <View
                    style={[
                      styles.inviteAvatar,
                      { backgroundColor: theme.surfaceContainer },
                    ]}
                  >
                    <Text style={[styles.inviteAvatarText, { color: PRIMARY }]}>
                      {(name || '?').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.inviteName, { color: theme.onSurface }]} numberOfLines={1}>
                  {name.split(' ')[0]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Smart Filters / Tab Switcher */}
      <View style={styles.chipsRow}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.chip,
                active
                  ? { backgroundColor: PRIMARY, elevation: 1 }
                  : { backgroundColor: theme.surfaceContainer, borderColor: theme.outlineVariant },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? '#ffffff' : theme.onSurfaceVariant }]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const ListFooter = (
    <View>
      {challenges.length > 0 ? (
        <View style={[styles.tipCard, { backgroundColor: PRIMARY }]}>
          <View style={styles.tipGlow}>
            <MaterialCommunityIcons name="lightbulb" size={80} color="rgba(255,255,255,0.18)" />
          </View>
          <View style={styles.tipInner}>
            <View style={styles.tipIconWrap}>
              <MaterialCommunityIcons name="lightbulb-outline" size={22} color="#ffffff" />
            </View>
            <Text style={styles.tipTitle}>Pro Tip</Text>
            <Text style={styles.tipBody}>
              Users in active challenges close 24% more deals on average. Keep the momentum going!
            </Text>
            <Pressable
              onPress={() => router.push('/challenge-friend/create')}
              style={({ pressed }) => [styles.tipBtn, { opacity: pressed ? 0.9 : 1 }]}
            >
              <Text style={styles.tipBtnText}>Invite a Rival</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );

  const topBarRight = (
    <Pressable
      onPress={() => {}}
      style={({ pressed }) => [
        styles.topBarBtn,
        { backgroundColor: theme.surfaceContainerHigh },
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <MaterialCommunityIcons name="bell-outline" size={20} color={PRIMARY} />
    </Pressable>
  );

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge" titleColor={PRIMARY} right={topBarRight} />
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} size="large" />
        </View>
      </View>
    );
  }

  if (challenges.length === 0) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge" titleColor={PRIMARY} right={topBarRight} />
        <ScrollView
          contentContainerStyle={[styles.emptyWrap, { backgroundColor: theme.background }]}
        >
          <View style={[styles.emptyIcon, { backgroundColor: theme.surfaceContainer }]}>
            <MaterialCommunityIcons name="trophy-outline" size={44} color={PRIMARY} />
          </View>
          <Text style={[styles.emptyTitle, { color: theme.onSurface }]}>No Active Challenges</Text>
          <Text style={[styles.emptySub, { color: theme.onSurfaceVariant }]}>
            Challenge a friend to sell more together! Friendly competition drives better results.
          </Text>
          <Pressable
            onPress={() => router.push('/challenge-friend/create')}
            style={[styles.emptyCta, { backgroundColor: PRIMARY }]}
          >
            <MaterialCommunityIcons name="account-plus-outline" size={18} color="#ffffff" />
            <Text style={styles.emptyCtaText}>Invite a Friend</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

   const Sidebar = (
     <View style={styles.sidebar}>
       <YourContributionCard total={totalMyAmount} />
       <TopMembersCard />
     </View>
   );

  if (IS_DESKTOP) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Challenge" titleColor={PRIMARY} right={topBarRight} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(true);
              }}
              tintColor={PRIMARY}
            />
          }
        >
          <View style={styles.desktopGrid}>
            <View style={styles.desktopMain}>
              {ListHeader}
              {filtered.length > 0 ? (
                <View style={styles.cardsCol}>
                  {filtered.map((item) =>
                    renderCardFor(item, () =>
                      router.push({ pathname: '/challenge-friend/[id]', params: { id: item.id } }),
                      user?.uid
                    )
                  )}
                </View>
              ) : (
                <View style={styles.noFilteredWrap}>
                  <Text style={[styles.noFilteredText, { color: theme.onSurfaceVariant }]}>
                    No challenges in this filter.
                  </Text>
                </View>
              )}
              {ListFooter}
            </View>
            <View style={styles.desktopAside}>{Sidebar}</View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ChallengeHeader title="Challenge" titleColor={PRIMARY} right={topBarRight} />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load(true);
            }}
            tintColor={PRIMARY}
          />
        }
        ListHeaderComponent={ListHeader}
        ListFooterComponent={ListFooter}
        ListEmptyComponent={
          <View style={styles.noFilteredWrap}>
            <Text style={[styles.noFilteredText, { color: theme.onSurfaceVariant }]}>
              No challenges in this filter.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  topBarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  listContent: { padding: 16, paddingBottom: 48, gap: 16 },

  desktopGrid: {
    flexDirection: 'row',
    gap: 24,
    padding: 24,
    paddingBottom: 48,
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  desktopMain: { flex: 1 },
  desktopAside: { width: 360, flexShrink: 0 },
  cardsCol: { gap: 16, marginTop: 16 },
  sidebar: { gap: 24 },

  /* TopAppBar overlay handled by ChallengeHeader */
  header: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },

  /* Invites */
  invitesSection: { marginTop: 4, marginBottom: 6 },
  sectionLabel: { fontSize: 14, fontWeight: '500', marginBottom: 12, paddingHorizontal: 1 },
  invitesRow: { gap: 20, paddingBottom: 4 },
  inviteItem: { alignItems: 'center', gap: 6, minWidth: 64 },
  inviteAdd: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    padding: 3,
  },
  inviteAvatar: {
    flex: 1,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteAvatarText: { fontSize: 20, fontWeight: '800' },
  inviteName: { fontSize: 12, fontWeight: '500', maxWidth: 72 },

  /* Chips / Tab Switcher */
  chipsRow: { flexDirection: 'row', gap: 8, marginTop: 20 },
  chip: {
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderWidth: 1,
  },
  chipText: { fontSize: 14, fontWeight: '700' },

  /* Cards */
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardUserText: { flex: 1 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardUserName: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  roleBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, marginLeft: 6 },
  roleBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  cardVs: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  timePillWrap: { backgroundColor: '#e8eeff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  timePill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  timePillText: { fontSize: 12, fontWeight: '500' },

  /* Race track */
  track: {
    position: 'relative',
    height: 56,
    marginBottom: 6,
  },
  trackBar: {
    position: 'absolute',
    top: 24,
    height: 8,
    borderRadius: 999,
    minHeight: 8,
  },
  trackMarker: {
    position: 'absolute',
    top: 0,
    transform: [{ translateX: -20 }],
    width: 44,
    alignItems: 'center',
    zIndex: 1,
  },
  raceAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  raceAvatarYou: { borderWidth: 3, borderColor: PRIMARY },
  raceAvatarText: { fontSize: 12, fontWeight: '800' },
  trackLabel: { fontSize: 10, fontWeight: '700', marginTop: 4, maxWidth: 72 },

  /* Card footer */
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    paddingTop: 14,
    marginTop: 4,
  },
  cardGoal: { fontSize: 12, fontWeight: '500' },
  cardAmountRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  cardAmount: { fontSize: 20, fontWeight: '700' },
  cardAmountSub: { fontSize: 15 },
  chevronBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  invitedBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 14,
    marginBottom: 12,
    alignItems: 'center',
  },
  invitedBoxText: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: 12 },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  joinBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },

  /* Tip */
  tipCard: {
    borderRadius: 16,
    padding: 20,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
  tipGlow: { position: 'absolute', top: 0, right: 0, padding: 8 },
  tipInner: { position: 'relative', zIndex: 1 },
  tipIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  tipTitle: { color: '#ffffff', fontSize: 18, fontWeight: '700', marginBottom: 6 },
  tipBody: { color: 'rgba(255,255,255,0.92)', fontSize: 14, lineHeight: 21 },
  tipBtn: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  tipBtnText: { color: PRIMARY, fontSize: 15, fontWeight: '600' },

  /* Empty */
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyIcon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 24, fontWeight: '600' },
  emptySub: { fontSize: 16, textAlign: 'center', marginTop: 8, lineHeight: 24, maxWidth: 380 },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 16,
    marginTop: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  emptyCtaText: { color: '#ffffff', fontSize: 16, fontWeight: '500' },

  noFilteredWrap: { paddingVertical: 40, alignItems: 'center' },
  noFilteredText: { fontSize: 14, fontWeight: '500' },

  /* Contribution */
  contributionCard: {
    backgroundColor: PRIMARY_CONTAINER,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
    overflow: 'hidden',
  },
  contributionInner: { position: 'relative', zIndex: 1 },
  contributionLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700', letterSpacing: 0.5, marginBottom: 6 },
  contributionAmount: { color: '#ffffff', fontSize: 28, fontWeight: '700' },
  contributionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 8,
  },
  contributionPillText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  contributionGlow1: {
    position: 'absolute',
    right: -32,
    bottom: -32,
    width: 128,
    height: 128,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
  },
  contributionGlow2: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 64,
    height: 64,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 999,
  },

  /* Leaderboard */
  leaderboardCard: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  leaderboardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  leaderboardList: { gap: 12 },
  leaderboardItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leaderboardItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  leaderboardRank: { fontSize: 12, fontWeight: '700' },
  leaderboardRankFirst: { color: SUCCESS },
  leaderboardRankOther: { color: '#9ca3af' },
  leaderboardAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderboardName: { fontSize: 14, fontWeight: '700' },
  leaderboardAmount: { fontSize: 13, fontWeight: '700' },
});
