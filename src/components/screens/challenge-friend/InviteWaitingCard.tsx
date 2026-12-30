import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTheme } from '@/hooks/use-theme';
import { ChallengeFriend, generateInviteLink } from '@/lib/challengeFriend';

const TELEGRAM_BLUE = '#229ED9';

export default function InviteWaitingCard({ challenge, isHost }: { challenge: ChallengeFriend; isHost: boolean }) {
  const theme = useTheme();
  const primary = theme.primary;

  const pulseA = useRef(new Animated.Value(0)).current;
  const pulseB = useRef(new Animated.Value(0)).current;
  const floatY = useRef(new Animated.Value(0)).current;
  const dotA = useRef(new Animated.Value(0.3)).current;
  const dotB = useRef(new Animated.Value(0.3)).current;
  const dotC = useRef(new Animated.Value(0.3)).current;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ring = (v: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, {
            toValue: 1,
            duration: 3000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(v, {
            toValue: 0,
            duration: 3000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
    ring(pulseA, 0).start();
    ring(pulseB, 1000).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -10,
          duration: 3000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 3000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();

    const dot = (v: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.3, duration: 600, useNativeDriver: true }),
        ])
      );
    dot(dotA, 0).start();
    dot(dotB, 200).start();
    dot(dotC, 400).start();

    return () => {
      pulseA.stopAnimation();
      pulseB.stopAnimation();
      floatY.stopAnimation();
      dotA.stopAnimation();
      dotB.stopAnimation();
      dotC.stopAnimation();
    };
  }, [pulseA, pulseB, floatY, dotA, dotB, dotC]);

  const inviteLink = generateInviteLink(challenge.id);
  const opponentName = challenge.opponent_contact || 'your friend';
  const challengeTitle = challenge.challenge_name || 'this challenge';

  const copyLink = async () => {
    try {
      await Clipboard.setStringAsync(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      /* noop */
    }
  };

  const remindOnTelegram = () => {
    Linking.openURL(inviteLink).catch(() => {});
  };

  return (
    <View style={styles.flex}>
      <View style={styles.ringsWrap}>
        <Animated.View
          style={[
            styles.ringOuter,
            {
              borderColor: primary,
              opacity: pulseA.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.22] }),
              transform: [
                {
                  scale: pulseA.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }),
                },
              ],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.ringInner,
            {
              borderColor: primary,
              opacity: pulseB.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.16] }),
              transform: [
                {
                  scale: pulseB.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] }),
                },
              ],
            },
          ]}
        />
      </View>

      {/* Floating main card */}
      <Animated.View
        style={[
          styles.card,
          { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant },
          { transform: [{ translateY: floatY }] },
        ]}
      >
        <View style={[styles.avatar, { backgroundColor: theme.surfaceContainer }]}>
          <View style={[styles.avatarInner, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="account-clock-outline" size={40} color="#ffffff" />
          </View>
        </View>

        <View style={[styles.badge, { backgroundColor: primary + '1F' }]}>
          <Text style={[styles.badgeText, { color: primary }]}>INVITE PENDING</Text>
        </View>

        <Text style={[styles.heading, { color: theme.onSurface }]} numberOfLines={2}>
          Waiting for {isHost ? opponentName : 'them'} to accept...
        </Text>
        <Text style={[styles.sub, { color: theme.onSurfaceVariant }]}>
          Your invitation to "{challengeTitle}" has been sent. Once they join, the challenge begins!
        </Text>

        {/* Floating invite link badge */}
        <View style={[styles.linkBadge, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <View style={[styles.telegramIconBox, { backgroundColor: TELEGRAM_BLUE }]}>
            <MaterialCommunityIcons name="send" size={18} color="#ffffff" />
          </View>
          <View style={styles.linkBadgeTextWrap}>
            <Text style={[styles.linkBadgeText, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {inviteLink.replace('https://', '')}
            </Text>
          </View>
        </View>
      </Animated.View>

      {/* Actions */}
      <View style={styles.actions}>
        <Pressable
          onPress={remindOnTelegram}
          style={[styles.remindBtn, { backgroundColor: theme.primaryContainer }]}
        >
          <MaterialCommunityIcons name="send" size={20} color="#ffffff" />
          <Text style={styles.remindBtnText}>Remind on Telegram</Text>
        </Pressable>

        <Pressable
          onPress={copyLink}
          style={[styles.copyBtn, { borderColor: theme.outlineVariant }]}
        >
          <MaterialCommunityIcons
            name={copied ? 'check' : 'link'}
            size={18}
            color={copied ? '#059669' : theme.onSurfaceVariant}
          />
          <Text style={[styles.copyBtnText, { color: copied ? '#059669' : theme.onSurfaceVariant }]}>
            {copied ? 'Link Copied!' : 'Copy Invite Link'}
          </Text>
        </Pressable>
      </View>

      {/* Footer status */}
      <View style={styles.footer}>
        <Text style={[styles.statusLabel, { color: theme.outline }]}>STATUS: PENDING RESPONSE</Text>
        <View style={styles.dotsRow}>
          <Animated.View style={[styles.dot, { backgroundColor: primary, opacity: dotA }]} />
          <Animated.View style={[styles.dot, { backgroundColor: primary, opacity: dotB }]} />
          <Animated.View style={[styles.dot, { backgroundColor: primary, opacity: dotC }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },

  ringsWrap: {
    position: 'absolute',
    top: '32%',
    alignItems: 'center',
    justifyContent: 'center',
    width: 320,
    height: 320,
  },
  ringOuter: {
    position: 'absolute',
    width: 256,
    height: 256,
    borderRadius: 128,
    borderWidth: 2,
  },
  ringInner: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    borderWidth: 2,
  },

  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    paddingBottom: 36,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  avatarInner: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  heading: {
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
  sub: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 16,
    marginTop: 8,
  },

  linkBadge: {
    position: 'absolute',
    bottom: -16,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
    paddingRight: 12,
    maxWidth: 240,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  telegramIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBadgeTextWrap: { flexShrink: 1 },
  linkBadgeText: { fontSize: 12, fontWeight: '500' },

  actions: {
    width: '100%',
    maxWidth: 420,
    gap: 12,
    marginTop: 40,
  },
  remindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 16,
    shadowColor: '#155EEF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  remindBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '500' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 16,
  },
  copyBtnText: { fontSize: 16, fontWeight: '500' },

  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
