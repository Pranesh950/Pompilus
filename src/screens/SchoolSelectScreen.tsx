import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { isDemoMode } from '../lib/env';
import { isSchoolEmail } from '../lib/util';
import { colors, radius, spacing } from '../theme';
import type { School } from '../types';

export function SchoolSelectScreen() {
  const {
    schools,
    schoolsLoading,
    selectedSchoolId,
    pendingEmail,
    busy,
    error,
    clearError,
    sendSignInLink,
    resendSignInLink,
    completeSignInWithLink,
    cancelSignIn,
    signInAsDemo,
    signOutUser,
  } = useAuth();

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [pastedLink, setPastedLink] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const picked = useMemo<School | null>(() => {
    const id = pickedId ?? selectedSchoolId;
    return schools.find((school) => school.id === id) ?? schools[0] ?? null;
  }, [pickedId, selectedSchoolId, schools]);

  const handleDemo = async () => {
    if (!picked) return;
    setLocalError(null);
    clearError();
    setInfo(null);

    try {
      await signInAsDemo(picked);
    } catch {
      // The error is shown from the auth context.
    }
  };

  const handleSubmit = async () => {
    if (!picked) return;
    setLocalError(null);
    clearError();
    setInfo(null);

    const value = email.trim();
    if (!value) {
      setLocalError('Enter your school email.');
      return;
    }
    if (!isSchoolEmail(value, picked)) {
      setLocalError(`Use your @${picked.domain} school email — other addresses are rejected.`);
      return;
    }

    try {
      await sendSignInLink(value, picked);
      setInfo('Link sent. Open it on any device — this phone signs in while the app is open.');
    } catch {
      // The error is shown from the auth context.
    }
  };

  const handleResend = async () => {
    setInfo(null);
    try {
      await resendSignInLink();
      setInfo('New link sent.');
    } catch {
      // The error is shown from the auth context.
    }
  };

  const handlePasteLink = async () => {
    if (!pastedLink.trim()) {
      setLocalError('Paste the sign-in link from your email.');
      return;
    }

    setLocalError(null);
    clearError();
    setInfo(null);
    const completed = await completeSignInWithLink(pastedLink);
    if (completed) setPastedLink('');
  };

  const handleCancel = async () => {
    setInfo(null);
    setLocalError(null);
    clearError();
    await cancelSignIn();
  };

  const message = localError ?? error;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.hero}>
            <Text style={styles.brand}>Pompilus</Text>
            <Text style={styles.tagline}>
              Everything happening at Novi High School, and who&apos;s going.
            </Text>
          </View>

          {isDemoMode ? (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>Demo mode — no accounts needed</Text>
              <Text style={styles.noticeBody}>
                This build runs without a Firebase project, so the timeline, RSVPs, friends, and admin
                entry all use an on-device copy seeded with the six Novi events. Add Firebase keys to
                .env for real school-email sign-in and shared data.
              </Text>
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>Your school</Text>

          {schoolsLoading ? (
            <ActivityIndicator color={colors.text} style={styles.loader} />
          ) : schools.length === 0 ? (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>No schools yet</Text>
              <Text style={styles.noticeBody}>
                Run `npm run seed` to add Novi High School to Firestore, then pull to reload.
              </Text>
            </View>
          ) : (
            schools.map((school) => {
              const active = picked?.id === school.id;
              return (
                <Pressable
                  key={school.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setPickedId(school.id)}
                  style={[styles.school, active ? styles.schoolActive : null]}
                >
                  <View style={styles.radioOuter}>{active ? <View style={styles.radioInner} /> : null}</View>
                  <View style={styles.schoolText}>
                    <Text style={styles.schoolName}>{school.name}</Text>
                    <Text style={styles.schoolMeta}>
                      {school.city} · @{school.domain}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}

          <View style={styles.spacer} />

          {pendingEmail ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Check your email</Text>
              <Text style={styles.cardBody}>
                We sent a one-time sign-in link to {pendingEmail}. Open it on this phone — or on a
                laptop — and this phone signs in by itself. The link works once and expires in
                about an hour.
              </Text>

              <Text style={styles.cardBody}>
                If the link opens in your browser and does not come back to Pompilus, copy it and
                paste it here.
              </Text>
              <TextInput
                value={pastedLink}
                onChangeText={setPastedLink}
                placeholder="Paste the sign-in link"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                multiline
                style={[styles.input, styles.linkInput]}
              />
              <Button label="Finish sign-in" onPress={() => void handlePasteLink()} loading={busy} />

              <Button label="Resend link" variant="secondary" onPress={() => void handleResend()} />
              <Button
                label="Use a different email"
                variant="ghost"
                onPress={() => void handleCancel()}
              />
            </View>
          ) : isDemoMode ? (
            <Button
              label="Continue in demo mode"
              onPress={() => void handleDemo()}
              loading={busy}
              disabled={!picked || schools.length === 0}
            />
          ) : (
            <>
              <Text style={styles.inputLabel}>School email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder={`you@${picked?.domain ?? 'stu.novik12.org'}`}
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                style={styles.input}
              />

              <Button
                label="Email me a sign-in link"
                onPress={() => void handleSubmit()}
                loading={busy}
                disabled={!picked || schools.length === 0}
              />

              <Text style={styles.footnote}>
                {picked
                  ? `One-time link, school email only — @${picked.domain}. Other addresses are rejected.`
                  : 'Sign in with your school email to see the feed.'}
              </Text>
            </>
          )}

          {info ? (
            <View style={styles.success}>
              <Text style={styles.successText}>{info}</Text>
            </View>
          ) : null}

          {message ? (
            <View style={styles.error}>
              <Text style={styles.errorText}>{message}</Text>
            </View>
          ) : null}

          {!pendingEmail && isDemoMode ? (
            <Button
              label="Sign out of demo"
              variant="ghost"
              onPress={() => void signOutUser()}
              style={styles.demoSignOut}
            />
          ) : null}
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  hero: {
    marginBottom: spacing.xl,
    alignItems: 'center',
  },
  brand: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.8,
  },
  tagline: {
    marginTop: spacing.sm,
    fontSize: 15,
    lineHeight: 21,
    color: colors.muted,
    textAlign: 'center',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
    marginBottom: spacing.sm,
  },
  loader: {
    marginVertical: spacing.lg,
  },
  school: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    marginBottom: spacing.md,
  },
  schoolActive: {
    borderColor: colors.text,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.text,
  },
  schoolText: {
    flex: 1,
  },
  schoolName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  schoolMeta: {
    marginTop: 2,
    fontSize: 13,
    color: colors.muted,
  },
  spacer: {
    flex: 1,
    minHeight: spacing.xxl,
  },
  inputLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
    color: colors.text,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
  },
  footnote: {
    marginTop: spacing.md,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    textAlign: 'center',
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
    fontSize: 14,
    lineHeight: 20,
    color: colors.danger,
  },
  success: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  successText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  notice: {
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  noticeBody: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  linkInput: {
    minHeight: 72,
    textAlignVertical: 'top',
    marginBottom: 0,
  },
  demoSignOut: {
    marginTop: spacing.lg,
  },
});
