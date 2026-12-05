import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { Card, PrimaryButton, ScreenHeader, TextField } from '../../components/UI';
import { useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { isSupabaseConfigured } from '../../lib/supabase';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState('arun.kumar@iitb.ac.in');
  const [generatedOtp, setGeneratedOtp] = useState('482916');
  const [otpInput, setOtpInput] = useState('');
  const [countdown, setCountdown] = useState(45);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (step !== 2 || countdown <= 0) return;
    const t = setInterval(() => setCountdown(c => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [step, countdown]);

  const handleRequestCode = async () => {
    setError('');
    if (!email.includes('@')) {
      setError('Please enter your registered campus email.');
      return;
    }
    if (isSupabaseConfigured) {
      setLoading(true);
      try {
        await Repository.sendPasswordResetEmail(email);
        setOtpInput('');
        setCountdown(45);
        setStep(2);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Unable to send reset email.');
      } finally {
        setLoading(false);
      }
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput('');
    setCountdown(45);
    setStep(2);
  };

  const handleVerifyOtp = async () => {
    setError('');
    if (isSupabaseConfigured) {
      if (otpInput.trim().length < 6) {
        setError('Enter the 6-digit recovery code sent to your email.');
        return;
      }
      setLoading(true);
      try {
        await Repository.verifyRecoveryOtp(email, otpInput);
        setStep(3);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Invalid or expired verification code.');
      } finally {
        setLoading(false);
      }
      return;
    }
    if (otpInput.trim() !== generatedOtp) {
      setError(`Invalid verification code. Enter the demo code ${generatedOtp}.`);
      return;
    }
    setStep(3);
  };

  const handleResetPassword = async () => {
    setError('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await Repository.resetPassword(email, newPassword);
      setSuccessMsg('Password updated! You can now sign in with your new password.');
      setTimeout(() => navigation.replace('Login'), 1200);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader title="Forgot Password" onBack={() => navigation.goBack()} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Mail Badge */}
          <View style={styles.hero}>
            <View style={[styles.mailCircle, { backgroundColor: theme.colors.primarySoft }]}>
              <Icon name="mail" size={26} color={theme.colors.primary} />
            </View>
            <Text style={[styles.title, { color: theme.colors.text }]}>Reset Password</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              {step === 1
                ? 'Enter your registered student email to receive a 6-digit verification code'
                : step === 2
                  ? 'Verification code sent to your registered student email'
                  : 'Create a strong new password for your NoteNest account'}
            </Text>
          </View>

          {/* 3-Step Progress Stepper */}
          <View style={styles.stepper}>
            {[
              { num: 1, label: 'REQUESTED' },
              { num: 2, label: 'VERIFY' },
              { num: 3, label: 'NEW PASS' },
            ].map((item, idx) => {
              const done = step > item.num;
              const active = step === item.num;
              return (
                <React.Fragment key={item.num}>
                  <View style={styles.stepItem}>
                    <View
                      style={[
                        styles.stepPill,
                        {
                          backgroundColor: done
                            ? theme.colors.successSoft
                            : active
                              ? theme.colors.primary
                              : theme.colors.inputBg,
                        },
                      ]}>
                      {done ? (
                        <Icon name="check" size={14} color={theme.colors.success} />
                      ) : (
                        <Text
                          style={{
                            color: active ? theme.colors.onPrimary : theme.colors.textMuted,
                            fontWeight: '700',
                            fontSize: 12,
                          }}>
                          {active ? item.label : item.num}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        { color: active ? theme.colors.primary : theme.colors.textMuted },
                      ]}>
                      {item.label}
                    </Text>
                  </View>
                  {idx < 2 && (
                    <View
                      style={[
                        styles.stepLine,
                        { backgroundColor: step > item.num ? theme.colors.primary : theme.colors.border },
                      ]}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </View>

          {step === 1 && (
            <Card>
              <TextField
                label="Registered Campus Email"
                leftIcon="mail"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="arun.kumar@iitb.ac.in"
              />
              {error ? <Text style={[styles.err, { color: theme.colors.danger }]}>{error}</Text> : null}
              <PrimaryButton title="Send Verification Code" iconRight="arrow-right" onPress={handleRequestCode} />
            </Card>
          )}

          {step === 2 && (
            <Card>
              <Text style={[styles.destLabel, { color: theme.colors.textMuted }]}>
                AUTHENTICATION DESTINATION
              </Text>
              <View style={[styles.destPill, { backgroundColor: theme.colors.primarySoft }]}>
                <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                  {email}
                </Text>
                <TouchableOpacity onPress={() => setStep(1)}>
                  <Text style={{ color: theme.colors.primary, textDecorationLine: 'underline', fontSize: 12 }}>
                    Edit
                  </Text>
                </TouchableOpacity>
              </View>

              {!isSupabaseConfigured && (
                <View style={[styles.demoOtpBanner, { backgroundColor: theme.colors.warningSoft }]}>
                  <Icon name="sparkles" size={15} color={theme.colors.warning} />
                  <Text style={{ color: theme.colors.text, fontSize: 12, flex: 1 }}>
                    Local Mode Demo OTP: <Text style={{ fontWeight: '800' }}>{generatedOtp}</Text>
                  </Text>
                </View>
              )}

              <TextInput
                value={otpInput}
                onChangeText={t => setOtpInput(t.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="Enter 6-digit code"
                placeholderTextColor={theme.colors.textMuted}
                style={[
                  styles.otpField,
                  {
                    backgroundColor: theme.colors.inputBg,
                    borderColor: theme.colors.primary,
                    color: theme.colors.text,
                  },
                ]}
              />

              <View style={styles.resendRow}>
                <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                  Resend code in{' '}
                  <Text style={{ color: theme.colors.warning, fontWeight: '700' }}>
                    00:{String(countdown).padStart(2, '0')}
                  </Text>
                </Text>
                <TouchableOpacity
                  disabled={countdown > 0}
                  onPress={handleRequestCode}>
                  <Text
                    style={{
                      color: countdown > 0 ? theme.colors.textMuted : theme.colors.primary,
                      fontWeight: '700',
                      fontSize: 12,
                    }}>
                    Resend Now
                  </Text>
                </TouchableOpacity>
              </View>

              {error ? <Text style={[styles.err, { color: theme.colors.danger }]}>{error}</Text> : null}

              <PrimaryButton title="Verify & Proceed" iconRight="arrow-right" onPress={handleVerifyOtp} />
            </Card>
          )}

          {step === 3 && (
            <Card>
              <TextField
                label="New Password"
                leftIcon="lock"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPass}
                placeholder="Minimum 6 characters"
                rightElement={
                  <TouchableOpacity onPress={() => setShowPass(v => !v)}>
                    <Icon name={showPass ? 'eye-off' : 'eye'} size={18} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                }
              />
              <TextField
                label="Confirm New Password"
                leftIcon="lock"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPass}
                placeholder="Re-enter new password"
              />
              {error ? <Text style={[styles.err, { color: theme.colors.danger }]}>{error}</Text> : null}
              {successMsg ? (
                <View style={[styles.successBox, { backgroundColor: theme.colors.successSoft }]}>
                  <Text style={{ color: theme.colors.success, fontWeight: '700', fontSize: 13 }}>
                    {successMsg}
                  </Text>
                </View>
              ) : null}
              <PrimaryButton
                title="Update Password"
                iconRight="check"
                loading={loading}
                onPress={handleResetPassword}
              />
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.xl, gap: 18 },
  hero: { alignItems: 'center', gap: 8 },
  mailCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 22, fontWeight: '800' },
  subtitle: { fontSize: 13, textAlign: 'center', lineHeight: 19, paddingHorizontal: 12 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  stepItem: { alignItems: 'center', gap: 4 },
  stepPill: {
    minWidth: 34,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 10, fontWeight: '700' },
  stepLine: { flex: 1, height: 2, marginHorizontal: 8, marginBottom: 16 },
  destLabel: { fontSize: 10, fontWeight: '700', textAlign: 'center', letterSpacing: 0.8 },
  destPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    marginTop: 8,
    marginBottom: 14,
  },
  demoOtpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: 14,
  },
  otpField: {
    borderWidth: 1.5,
    borderRadius: Radius.md,
    height: 54,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 10,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 16,
  },
  err: { fontSize: 12, fontWeight: '600', marginBottom: 12 },
  successBox: { padding: 12, borderRadius: Radius.md, marginBottom: 12 },
});
