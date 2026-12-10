import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { Card, Pill, PrimaryButton, TextField } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { setUser, pendingSharedNoteId, setPendingSharedNoteId } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    setError('');
    if (!identifier.trim()) {
      setError('Please enter your college email, phone, or handle.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const loggedIn = await Repository.login(identifier, password);
      setUser(loggedIn);
      if (pendingSharedNoteId) {
        const targetId = pendingSharedNoteId;
        setPendingSharedNoteId(null);
        navigation.reset({
          index: 1,
          routes: [{ name: 'MainTabs' }, { name: 'NoteDetails', params: { noteId: targetId } }],
        });
      } else {
        navigation.replace('MainTabs');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Pill
            label="LATE NIGHT STUDY CLUB"
            icon="sparkles"
            bg={theme.colors.primarySoft}
            color={theme.colors.primary}
          />

          <Text style={[styles.title, { color: theme.colors.text }]}>Welcome back 👋</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Log in to access your downloaded notes, peer verifications, and exam plans.
          </Text>

          <Card style={styles.formCard}>
            <TextField
              label="College Email or Roll ID"
              rightBadge="Verified Campus ID"
              leftIcon="mail"
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Enter your college email"
            />

            <View style={styles.passHeader}>
              <Text style={[styles.passLabel, { color: theme.colors.text }]}>Password</Text>
              <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                <Text style={[styles.forgotLink, { color: theme.colors.primary }]}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </View>
            <TextField
              leftIcon="lock"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholder="Enter your password"
              rightElement={
                <TouchableOpacity
                  onPress={() => setShowPassword(v => !v)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Icon
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={18}
                    color={theme.colors.textMuted}
                  />
                </TouchableOpacity>
              }
            />

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: theme.colors.dangerSoft }]}>
                <Text style={[styles.errorText, { color: theme.colors.danger }]}>{error}</Text>
              </View>
            ) : null}

            <PrimaryButton
              title="Sign In"
              iconRight="arrow-right"
              loading={loading}
              onPress={handleSignIn}
              style={{ marginTop: 6 }}
            />
          </Card>

          <TouchableOpacity
            onPress={() => navigation.navigate('SignUp')}
            style={styles.footerLink}>
            <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
              Don't have an account?{' '}
              <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Sign Up</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.xl, paddingTop: Spacing.xxl, gap: 14 },
  title: { fontSize: 28, fontWeight: '800', marginTop: 4 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 6 },
  formCard: { padding: Spacing.xl },
  passHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  passLabel: { fontSize: 13, fontWeight: '600' },
  forgotLink: { fontSize: 12, fontWeight: '700' },
  errorBox: {
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: 10,
  },
  errorText: { fontSize: 12, fontWeight: '600' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 16,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12 },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 48,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  googleG: { fontSize: 17, fontWeight: '800', color: '#4285F4' },
  googleText: { fontSize: 14, fontWeight: '700' },
  localNotice: { fontSize: 11, textAlign: 'center', marginTop: 10 },
  liveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  liveAvatars: { flexDirection: 'row' },
  liveDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  liveDotText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  liveTitle: { fontSize: 13, fontWeight: '700' },
  liveSub: { fontSize: 11, marginTop: 2 },
  liveBadge: { fontSize: 11, fontWeight: '800' },
  footerLink: { alignItems: 'center', paddingVertical: 10 },
  footerText: { fontSize: 14 },
});
