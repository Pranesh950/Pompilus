import { useHeaderHeight } from '@react-navigation/elements';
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

import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { ADMIN_PIN } from '../lib/env';
import { todayKey } from '../lib/date';
import { errorMessage } from '../lib/util';
import { isAdmin } from '../services/admins';
import { createEvent, loadSeedEvents } from '../services/events';
import { colors, radius, spacing } from '../theme';
import { CATEGORIES, type Category } from '../types';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function AdminScreen() {
  const { profile } = useAuth();
  const headerHeight = useHeaderHeight();

  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [adminFlag, setAdminFlag] = useState<boolean | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey());
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<Category>('Sports');
  const [description, setDescription] = useState('');
  const [hasFood, setHasFood] = useState(false);

  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!unlocked || !profile) return;
    isAdmin(profile.uid).then(setAdminFlag).catch(() => setAdminFlag(false));
  }, [unlocked, profile?.uid]);

  const unlock = () => {
    if (pin.trim() === ADMIN_PIN) {
      setUnlocked(true);
      setPinError(null);
      return;
    }
    setPinError('Wrong PIN. Check EXPO_PUBLIC_ADMIN_PIN in your .env file.');
  };

  const save = async () => {
    if (!profile) return;

    if (!title.trim()) {
      setError('Add an event title.');
      return;
    }
    if (!DATE_PATTERN.test(date.trim())) {
      setError('Date must be in YYYY-MM-DD format, e.g. 2026-12-04.');
      return;
    }
    if (startTime.trim() && !TIME_PATTERN.test(startTime.trim())) {
      setError('Start time must be HH:MM (24-hour), e.g. 19:00, or blank for TBD.');
      return;
    }
    if (endTime.trim() && !TIME_PATTERN.test(endTime.trim())) {
      setError('End time must be HH:MM (24-hour), e.g. 20:30, or blank.');
      return;
    }
    if (!location.trim()) {
      setError('Add a location.');
      return;
    }

    setSaving(true);
    setError(null);
    setStatus(null);

    try {
      await createEvent({
        schoolId: profile.schoolId,
        title: title.trim(),
        date: date.trim(),
        startTime: startTime.trim() || null,
        endTime: endTime.trim() || null,
        location: location.trim(),
        category,
        description: description.trim(),
        hasFood,
        createdBy: profile.uid,
      });

      setStatus('Event added — it is live on the timeline now.');
      setTitle('');
      setDescription('');
      setHasFood(false);
      setStartTime('');
      setEndTime('');
    } catch (saveError) {
      setError(
        errorMessage(
          saveError,
          'Could not save the event. If this is a permissions error, add your UID to the admins collection.',
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const loadSeeds = async () => {
    if (!profile) return;
    setSeeding(true);
    setError(null);

    try {
      const count = await loadSeedEvents(profile.schoolId, profile.uid);
      setStatus(`Loaded ${count} seed events.`);
    } catch (seedError) {
      setError(
        errorMessage(seedError, 'Could not load seed events. Check that your UID is in the admins collection.'),
      );
    } finally {
      setSeeding(false);
    }
  };

  if (!unlocked) {
    return (
      <KeyboardAvoidingView
        style={styles.gate}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={headerHeight}
      >
        <Text style={styles.gateTitle}>Admin access</Text>
        <Text style={styles.gateBody}>Enter the admin PIN to add events.</Text>
        <TextInput
          value={pin}
          onChangeText={setPin}
          placeholder="PIN"
          placeholderTextColor={colors.muted}
          keyboardType="number-pad"
          secureTextEntry
          style={styles.input}
        />
        <Button label="Unlock" onPress={unlock} />
        {pinError ? <Text style={styles.errorText}>{pinError}</Text> : null}
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
      {adminFlag === false ? (
        <View style={styles.warning}>
          <Text style={styles.warningTitle}>This account is not an admin yet</Text>
          <Text style={styles.warningBody}>
            Add a document at admins/{profile?.uid ?? '<uid>'} in Firestore, then try saving again. Security
            rules only let admins create events.
          </Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Event details</Text>

      <Text style={styles.label}>Title</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Boys Basketball vs Franklin (Varsity)"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />

      <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
      <TextInput
        value={date}
        onChangeText={setDate}
        placeholder="2026-12-04"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        style={styles.input}
      />

      <View style={styles.row}>
        <View style={styles.rowItem}>
          <Text style={styles.label}>Start (HH:MM)</Text>
          <TextInput
            value={startTime}
            onChangeText={setStartTime}
            placeholder="19:00"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            style={styles.input}
          />
        </View>
        <View style={styles.rowItem}>
          <Text style={styles.label}>End (HH:MM)</Text>
          <TextInput
            value={endTime}
            onChangeText={setEndTime}
            placeholder="optional"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            style={styles.input}
          />
        </View>
      </View>

      <Text style={styles.hint}>Leave the start time blank when it is not confirmed — it shows as TBD.</Text>

      <Text style={styles.label}>Location</Text>
      <TextInput
        value={location}
        onChangeText={setLocation}
        placeholder="Novi High School"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />

      <Text style={styles.label}>Category</Text>
      <View style={styles.segments}>
        {CATEGORIES.map((option) => {
          const active = category === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setCategory(option)}
              style={[styles.segment, active ? styles.segmentActive : null]}
            >
              <Text style={[styles.segmentText, active ? styles.segmentTextActive : null]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Description</Text>
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="Away game at South Lyon High School."
        placeholderTextColor={colors.muted}
        multiline
        style={[styles.input, styles.multiline]}
      />

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.label}>Has food</Text>
          <Text style={styles.hint}>Shows the food badge and the timeline filter.</Text>
        </View>
        <Switch
          value={hasFood}
          onValueChange={setHasFood}
          trackColor={{ true: colors.accent, false: colors.border }}
        />
      </View>

      <Button label="Add event" onPress={() => void save()} loading={saving} style={styles.save} />

      {error ? (
        <View style={styles.error}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {status ? (
        <View style={styles.success}>
          <Text style={styles.successText}>{status}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Novi seed events</Text>
      <Text style={styles.hint}>
        Loads the six verified Nov 30 – Dec 6, 2026 events. Safe to run more than once — it uses stable
        document IDs.
      </Text>
      <Button
        label="Load seed events"
        variant="secondary"
        loading={seeding}
        onPress={() =>
          Alert.alert('Load seed events?', 'This writes the six Novi events to Firestore.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Load', onPress: () => void loadSeeds() },
          ])
        }
          style={styles.save}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  gate: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.bg,
  },
  gateTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
  },
  gateBody: {
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    fontSize: 15,
    color: colors.muted,
  },
  sectionTitle: {
    marginTop: spacing.xl,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  label: {
    marginTop: spacing.md,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  hint: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  input: {
    marginTop: spacing.xs,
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
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rowItem: {
    flex: 1,
  },
  segments: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  segment: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    marginTop: spacing.md,
  },
  switchText: {
    flex: 1,
  },
  save: {
    marginTop: spacing.xl,
  },
  warning: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.dangerSoft,
  },
  warningTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  warningBody: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 18,
    color: colors.danger,
  },
  error: {
    marginTop: spacing.md,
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
  success: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  successText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.text,
  },
});
