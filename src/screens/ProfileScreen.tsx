import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { isDemoMode } from '../lib/env';
import { fetchEventsByIds } from '../services/events';
import { fetchMyRsvps } from '../services/rsvps';
import { updateProfileFields } from '../services/users';
import { loadNotificationPrefs, saveNotificationPrefs, scheduleEventReminders } from '../lib/notifications';
import { errorMessage, normalizePhone } from '../lib/util';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing } from '../theme';
import type { NotificationPrefs } from '../types';

export function ProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, schools, signOutUser } = useAuth();

  const [prefs, setPrefs] = useState<NotificationPrefs>({ dayBefore: true, hourBefore: true });
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [savingPhone, setSavingPhone] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const schoolName = schools.find((school) => school.id === profile?.schoolId)?.name ?? 'Novi High School';
  const uid = profile?.uid;

  useEffect(() => {
    if (!uid) return;
    loadNotificationPrefs(uid).then(setPrefs).catch(() => undefined);
  }, [uid]);

  const updatePrefs = async (next: NotificationPrefs) => {
    if (!uid) return;
    setPrefs(next);
    await saveNotificationPrefs(uid, next);

    try {
      const rsvps = await fetchMyRsvps(uid);
      const events = await fetchEventsByIds(rsvps.map((rsvp) => rsvp.eventId));
      await Promise.all(events.map((event) => scheduleEventReminders(event, uid, next)));
    } catch (error) {
      console.warn('Could not reschedule reminders', error);
    }
  };

  const savePhone = async () => {
    if (!uid) return;
    const normalized = normalizePhone(phone);

    if (normalized && normalized.length < 10) {
      setStatus('Enter a 10-digit phone number, or leave it blank.');
      return;
    }

    setSavingPhone(true);
    setStatus(null);

    try {
      const value = normalized.length >= 10 ? normalized : null;
      await updateProfileFields(uid, { phone: value });
      setPhone(value ?? '');
      setStatus('Saved. Classmates with your number in their contacts can now find you.');
    } catch (error) {
      setStatus(errorMessage(error, 'Could not save your phone number.'));
    } finally {
      setSavingPhone(false);
    }
  };

  const confirmSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in with a new one-time email link.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOutUser() },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.title}>Profile</Text>

        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(profile?.displayName ?? 'N').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.identityText}>
            <Text style={styles.name}>{profile?.displayName ?? 'Novi student'}</Text>
            <Text style={styles.email} numberOfLines={1}>
              {profile?.email ?? ''}
            </Text>
            <Text style={styles.school}>{schoolName}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Reminders</Text>
        <Text style={styles.sectionBody}>
          Two notifications for every event you RSVP to: 6:00 PM the day before, and one hour before start.
        </Text>

        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Day-before reminder</Text>
          <Switch
            value={prefs.dayBefore}
            onValueChange={(value) => void updatePrefs({ ...prefs, dayBefore: value })}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>

        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>One hour before</Text>
          <Switch
            value={prefs.hourBefore}
            onValueChange={(value) => void updatePrefs({ ...prefs, hourBefore: value })}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>

        <Text style={styles.sectionTitle}>Phone (optional)</Text>
        <Text style={styles.sectionBody}>
          Add your number so classmates who have it in their contacts can match you. Email matching works
          without it.
        </Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="10-digit phone number"
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          style={styles.input}
        />
        <Button
          label="Save phone"
          variant="secondary"
          onPress={() => void savePhone()}
          loading={savingPhone}
        />

        {status ? <Text style={styles.status}>{status}</Text> : null}

        <Text style={styles.sectionTitle}>Admin</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Admin')}
          style={({ pressed }) => [styles.adminRow, pressed ? styles.pressed : null]}
        >
          <View>
            <Text style={styles.settingLabel}>Add an event</Text>
            <Text style={styles.sectionBody}>PIN-protected event entry for the school admin.</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Button label="Sign out" variant="ghost" onPress={confirmSignOut} style={styles.signOut} />

        <Text style={styles.footer}>
          Pompilus v1.0.0 · Novi High School only
          {isDemoMode ? ' · demo mode, data stays on this device' : ''}
        </Text>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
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
    marginBottom: spacing.lg,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  identityText: {
    flex: 1,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  email: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  school: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  sectionTitle: {
    marginTop: spacing.xl,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  sectionBody: {
    marginTop: spacing.xs,
    fontSize: 15,
    lineHeight: 21,
    color: colors.muted,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  input: {
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  status: {
    marginTop: spacing.sm,
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19,
  },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pressed: {
    opacity: 0.6,
  },
  chevron: {
    fontSize: 20,
    color: colors.muted,
  },
  signOut: {
    marginTop: spacing.xl,
  },
  footer: {
    marginTop: spacing.xl,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
});
