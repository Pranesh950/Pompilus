import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useConnections } from '../context/ConnectionsContext';
import {
  contactsPermissionGranted,
  scanContactsForFriends,
  type ContactMatch,
} from '../lib/contacts';
import { errorMessage } from '../lib/util';
import { respondToFollowRequest, sendFollowRequests } from '../services/follows';
import { colors, radius, shadow, spacing } from '../theme';

type ScanState = 'idle' | 'scanning' | 'ready' | 'denied';

export function FriendsScreen() {
  const { profile } = useAuth();
  const { incoming, outgoing, friendProfiles, profiles, loading } = useConnections();

  const [scanState, setScanState] = useState<ScanState>('idle');
  const [matches, setMatches] = useState<ContactMatch[]>([]);
  const [sending, setSending] = useState(false);
  const [sentCount, setSentCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyFollowId, setBusyFollowId] = useState<string | null>(null);

  const connectedUids = useMemo(() => {
    const ids = new Set<string>();
    incoming.forEach((follow) => ids.add(follow.fromUid));
    outgoing.forEach((follow) => ids.add(follow.toUid));
    return ids;
  }, [incoming, outgoing]);

  const availableMatches = useMemo(
    () => matches.filter((match) => match.uid !== profile?.uid && !connectedUids.has(match.uid)),
    [matches, connectedUids, profile?.uid],
  );

  const pendingIncoming = useMemo(
    () => incoming.filter((follow) => follow.status === 'pending'),
    [incoming],
  );

  const pendingOutgoing = useMemo(
    () => outgoing.filter((follow) => follow.status === 'pending'),
    [outgoing],
  );

  const runScan = useCallback(async () => {
    setScanState('scanning');
    setError(null);
    setSentCount(null);

    try {
      const result = await scanContactsForFriends();
      if (result.status === 'denied') {
        setScanState('denied');
        return;
      }
      setMatches(result.matches);
      setScanState('ready');
    } catch (scanError) {
      setError(errorMessage(scanError, 'Could not read your contacts.'));
      setScanState('idle');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    contactsPermissionGranted().then((granted) => {
      if (!cancelled && granted) void runScan();
    });
    return () => {
      cancelled = true;
    };
  }, [runScan]);

  const handleSendAll = async () => {
    if (!profile) return;
    setSending(true);
    setError(null);

    try {
      const count = await sendFollowRequests(
        profile.uid,
        availableMatches.map((match) => match.uid),
      );
      setSentCount(count);
      setMatches([]);
    } catch (sendError) {
      setError(errorMessage(sendError, 'Could not send follow requests.'));
    } finally {
      setSending(false);
    }
  };

  const handleRespond = async (followId: string, status: 'accepted' | 'declined') => {
    setBusyFollowId(followId);
    try {
      await respondToFollowRequest(followId, status);
    } catch (responseError) {
      setError(errorMessage(responseError, 'Could not update that request.'));
    } finally {
      setBusyFollowId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Friends</Text>
        <Text style={styles.subtitle}>
          Follow requests have to be accepted before you can see each other&apos;s RSVPs.
        </Text>

        {error ? (
          <View style={styles.error}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Find your friends who are already on the app</Text>

          {scanState === 'scanning' ? (
            <View style={styles.scanning}>
              <ActivityIndicator color={colors.text} />
              <Text style={styles.cardBody}>Checking your contacts…</Text>
            </View>
          ) : scanState === 'denied' ? (
            <>
              <Text style={styles.cardBody}>
                Contacts are off. The app still works — you just won&apos;t see which friends are going.
                You can turn contacts back on in Settings.
              </Text>
              <Button label="Try contacts again" variant="secondary" onPress={() => void runScan()} />
            </>
          ) : scanState === 'ready' && availableMatches.length === 0 ? (
            <>
              <Text style={styles.cardBody}>
                No matches yet. None of your contacts have joined with a matching email or phone number.
              </Text>
              <Button label="Check again" variant="secondary" onPress={() => void runScan()} />
            </>
          ) : scanState === 'ready' ? (
            <>
              <Text style={styles.cardBody}>
                {availableMatches.length} {availableMatches.length === 1 ? 'contact is' : 'contacts are'} on
                Pompilus.
              </Text>

              {availableMatches.map((match) => (
                <View key={match.uid} style={styles.matchRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{match.displayName.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={styles.matchText}>
                    <Text style={styles.matchName}>{match.displayName}</Text>
                    <Text style={styles.matchEmail} numberOfLines={1}>
                      {match.email}
                    </Text>
                  </View>
                </View>
              ))}

              <Button
                label={`Send follow requests to all (${availableMatches.length})`}
                onPress={() => void handleSendAll()}
                loading={sending}
                style={styles.bulkButton}
              />
            </>
          ) : (
            <>
              <Text style={styles.cardBody}>
                We match your address book against registered Novi students by email and phone. Contacts
                never leave your device.
              </Text>
              <Button label="Find friends from contacts" onPress={() => void runScan()} />
            </>
          )}

          {sentCount !== null ? (
            <Text style={styles.success}>
              Sent {sentCount} {sentCount === 1 ? 'request' : 'requests'}. They show as friends once
              accepted.
            </Text>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Requests to you</Text>
        {pendingIncoming.length === 0 ? (
          <EmptyState title="No pending requests" />
        ) : (
          pendingIncoming.map((follow) => {
            const requester = profiles[follow.fromUid];
            return (
              <View key={follow.id} style={styles.requestRow}>
                <View style={styles.matchText}>
                  <Text style={styles.matchName}>{requester?.displayName ?? 'Novi student'}</Text>
                  <Text style={styles.matchEmail} numberOfLines={1}>
                    {requester?.email ?? ''}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={busyFollowId === follow.id}
                  onPress={() => void handleRespond(follow.id, 'accepted')}
                  style={styles.acceptButton}
                >
                  <Text style={styles.acceptText}>Accept</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={busyFollowId === follow.id}
                  onPress={() => void handleRespond(follow.id, 'declined')}
                  style={styles.declineButton}
                >
                  <Text style={styles.declineText}>Decline</Text>
                </Pressable>
              </View>
            );
          })
        )}

        <Text style={styles.sectionTitle}>Your friends</Text>
        {loading ? (
          <ActivityIndicator color={colors.text} style={styles.inlineLoader} />
        ) : friendProfiles.length === 0 ? (
          <EmptyState
            title="No friends yet — send follow requests"
            message="Use the contacts button above to find classmates."
            actionLabel="Find friends"
            onAction={() => void runScan()}
          />
        ) : (
          friendProfiles.map((friend) => (
            <View key={friend.uid} style={styles.friendRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{friend.displayName.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={styles.matchText}>
                <Text style={styles.matchName}>{friend.displayName}</Text>
                <Text style={styles.matchEmail} numberOfLines={1}>
                  {friend.email}
                </Text>
              </View>
            </View>
          ))
        )}

        {pendingOutgoing.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Waiting on an answer</Text>
            {pendingOutgoing.map((follow) => {
              const target = profiles[follow.toUid];
              return (
                <Text key={follow.id} style={styles.pendingText}>
                  {target?.displayName ?? 'Novi student'}
                </Text>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: spacing.sm,
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    color: colors.muted,
  },
  card: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.md,
    ...shadow,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  cardBody: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.muted,
  },
  scanning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingVertical: spacing.sm,
  },
  matchText: {
    flex: 1,
  },
  matchName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  matchEmail: {
    fontSize: 13,
    color: colors.muted,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  bulkButton: {
    marginTop: spacing.xs,
  },
  success: {
    fontSize: 13,
    color: colors.success,
    lineHeight: 19,
  },
  error: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.dangerSoft,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.danger,
  },
  sectionTitle: {
    marginTop: spacing.xl,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  requestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  acceptButton: {
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
  },
  acceptText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.onAccent,
  },
  declineButton: {
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  declineText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pendingText: {
    marginTop: spacing.sm,
    fontSize: 15,
    color: colors.muted,
  },
  inlineLoader: {
    marginTop: spacing.lg,
  },
});
