import React, { useMemo, useState } from 'react';
import {
  Alert,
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

type Props = NativeStackScreenProps<RootStackParamList, 'SignUp'>;

const DEPARTMENTS = [
  'Mechanical Engineering, B.Tech',
  'Computer Science & Engineering',
  'Electrical & Electronics Eng',
  'Artificial Intelligence & ML',
  'Civil & Structural Engineering',
  'Biotechnology & Life Sciences',
];

export const SignUpScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { setUser } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [showDeptList, setShowDeptList] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
  }, [password]);

  const strengthLabel =
    strength >= 4 ? 'Strong' : strength === 3 ? 'Good' : strength === 2 ? 'Fair' : 'Weak';

  const handleSignUp = async () => {
    setError('');
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.includes('@') || !email.includes('.')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the NoteNest Student Honor Code & Terms.');
      return;
    }
    setLoading(true);
    try {
      const created = await Repository.signUp({
        fullName,
        email,
        phone,
        department,
        password,
      });
      if (created.requiresEmailVerification) {
        Alert.alert(
          'Verify Your Email',
          `We sent a confirmation link to ${email.trim()}. Please verify your email before logging in.`,
          [{ text: 'Go to Login', onPress: () => navigation.replace('Login') }]
        );
        return;
      }
      setUser(created);
      navigation.replace('MainTabs');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to create account.');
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
            label="Late-Night Study Hub"
            icon="zap"
            bg={theme.colors.surface}
            color={theme.colors.primary}
          />
          <Text style={[styles.title, { color: theme.colors.text }]}>Create Your Account 🎓</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Join the peer-to-peer student study network.
          </Text>

          <Card style={styles.formCard}>
            <TextField
              label="Full Name"
              rightBadge="Real student ID name"
              leftIcon="user"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Enter your full name"
            />

            <TextField
              label="College Email"
              rightBadge={email.endsWith('.ac.in') || email.endsWith('.edu') ? 'Campus verified ✓' : undefined}
              leftIcon="mail"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="e.g. you@university.edu"
            />

            <TextField
              label="Phone Number (Optional)"
              leftIcon="phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+91 98765 43210"
            />

            {/* Department picker */}
            <Text style={[styles.label, { color: theme.colors.text }]}>Department / Major</Text>
            <TouchableOpacity
              onPress={() => setShowDeptList(v => !v)}
              style={[
                styles.pickerBtn,
                { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
              ]}>
              <Icon name="book" size={18} color={theme.colors.textMuted} />
              <Text style={[styles.pickerText, { color: theme.colors.text }]} numberOfLines={1}>
                {department}
              </Text>
              <Icon name="chevron-down" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
            {showDeptList && (
              <View
                style={[
                  styles.dropdown,
                  { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                ]}>
                {DEPARTMENTS.map(dep => (
                  <TouchableOpacity
                    key={dep}
                    onPress={() => {
                      setDepartment(dep);
                      setShowDeptList(false);
                    }}
                    style={[
                      styles.dropdownItem,
                      dep === department && { backgroundColor: theme.colors.primarySoft },
                    ]}>
                    <Text
                      style={{
                        color: dep === department ? theme.colors.primary : theme.colors.text,
                        fontWeight: dep === department ? '700' : '500',
                        fontSize: 13,
                      }}>
                      {dep}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TextField
              label="Create Password"
              leftIcon="lock"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
              placeholder="Minimum 6 characters"
              rightElement={
                <TouchableOpacity onPress={() => setShowPass(v => !v)}>
                  <Icon name={showPass ? 'eye-off' : 'eye'} size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              }
            />

            {password.length > 0 && (
              <View style={styles.strengthWrap}>
                <Text style={[styles.strengthText, { color: theme.colors.textSecondary }]}>
                  Entropy score:{' '}
                  <Text style={{ color: strength >= 3 ? theme.colors.success : theme.colors.warning, fontWeight: '700' }}>
                    ● {strengthLabel}
                  </Text>
                </Text>
                <View style={styles.barsRow}>
                  {[1, 2, 3, 4].map(n => (
                    <View
                      key={n}
                      style={[
                        styles.barSeg,
                        {
                          backgroundColor:
                            n <= strength
                              ? strength >= 3
                                ? theme.colors.success
                                : theme.colors.warning
                              : theme.colors.border,
                        },
                      ]}
                    />
                  ))}
                </View>
              </View>
            )}

            <TextField
              label="Confirm Password"
              leftIcon="lock"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPass}
              placeholder="Re-enter your password"
            />

            {confirmPassword.length > 0 && password === confirmPassword && (
              <View style={styles.matchRow}>
                <Icon name="check-circle" size={14} color={theme.colors.success} />
                <Text style={{ color: theme.colors.success, fontSize: 12, fontWeight: '600' }}>
                  Passwords match perfectly
                </Text>
              </View>
            )}

            {/* Terms checkbox */}
            <TouchableOpacity
              onPress={() => setAcceptedTerms(v => !v)}
              style={styles.termsRow}
              activeOpacity={0.8}>
              <View
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: acceptedTerms ? theme.colors.primary : 'transparent',
                    borderColor: acceptedTerms ? theme.colors.primary : theme.colors.border,
                  },
                ]}>
                {acceptedTerms && <Icon name="check" size={13} color={theme.colors.onPrimary} />}
              </View>
              <Text style={[styles.termsText, { color: theme.colors.textSecondary }]}>
                I agree to the{' '}
                <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>
                  NoteNest Student Honor Code & Terms
                </Text>
                , guaranteeing honest peer collaboration.
              </Text>
            </TouchableOpacity>

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: theme.colors.dangerSoft }]}>
                <Text style={{ color: theme.colors.danger, fontSize: 12, fontWeight: '600' }}>
                  {error}
                </Text>
              </View>
            ) : null}

            <PrimaryButton
              title="Create Account"
              iconRight="arrow-right"
              loading={loading}
              onPress={handleSignUp}
            />
          </Card>

          <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.footerLink}>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 14 }}>
              Already have an account?{' '}
              <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Log in →</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.xl, gap: 12, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 14, marginBottom: 4 },
  formCard: { padding: Spacing.lg },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  pickerText: { flex: 1, fontSize: 14 },
  dropdown: {
    borderRadius: Radius.md,
    borderWidth: 1,
    marginTop: -8,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  dropdownItem: { paddingHorizontal: 12, paddingVertical: 11 },
  strengthWrap: { marginTop: -4, marginBottom: Spacing.md, gap: 6 },
  strengthText: { fontSize: 12 },
  barsRow: { flexDirection: 'row', gap: 6 },
  barSeg: { flex: 1, height: 5, borderRadius: 3 },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4, marginBottom: 12 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginVertical: 10 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  termsText: { flex: 1, fontSize: 12, lineHeight: 18 },
  errorBox: { padding: 10, borderRadius: Radius.md, marginBottom: 12 },
  footerLink: { alignItems: 'center', paddingVertical: 8 },
});
