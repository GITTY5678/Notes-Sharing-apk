import React, { useState } from 'react';
import {
  Alert,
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
import {
  Avatar,
  Card,
  Pill,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  TextField,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { NoteNestNative } from '../../native/NoteNestNative';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;

const DEPARTMENTS = [
  'Mechanical Engineering, B.Tech',
  'Computer Science & Engineering',
  'Electrical & Electronics Eng',
  'Artificial Intelligence & ML',
  'Civil & Structural Engineering',
  'Biotechnology & Life Sciences',
];

const SEMESTERS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
];

export const EditProfileScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { user, setUser, bumpDataVersion } = useApp();

  const [avatarUri, setAvatarUri] = useState<string | null>(user?.avatarUri ?? null);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [handle, setHandle] = useState(user?.handle ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [department, setDepartment] = useState(user?.department ?? DEPARTMENTS[0]);
  const [semester, setSemester] = useState(user?.semester ?? 'Semester 4');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [githubUrl, setGithubUrl] = useState(user?.githubUrl ?? '');
  const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedinUrl ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(user?.websiteUrl ?? '');

  const [showDept, setShowDept] = useState(false);
  const [showSem, setShowSem] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handlePickPhoto = async () => {
    try {
      const res = await NoteNestNative.pickDocument(['image/png', 'image/jpeg', 'image/webp']);
      if (!res.cancelled && res.uri) {
        setAvatarUri(res.uri);
      }
    } catch (e: unknown) {
      Alert.alert('Photo Error', e instanceof Error ? e.message : 'Unable to select image.');
    }
  };

  const handleSave = async () => {
    setError('');
    if (!user) return;
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setSaving(true);
    try {
      const updated = await Repository.updateUserProfile(user.id, {
        fullName,
        handle: handle.startsWith('@') ? handle : `@${handle}`,
        email,
        phone,
        department,
        semester,
        bio,
        avatarUri,
        githubUrl,
        linkedinUrl,
        websiteUrl,
      });
      setUser(updated);
      bumpDataVersion();
      Alert.alert('Profile Updated', 'Your changes have been saved across NoteNest.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader title="Edit Profile" onBack={() => navigation.goBack()} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.topMeta}>
            <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>
              ● ACCOUNT SETTINGS
            </Text>
            <Pill
              label="Active Student"
              bg={theme.colors.successSoft}
              color={theme.colors.success}
            />
          </View>

          <Text style={[styles.heading, { color: theme.colors.text }]}>Edit Profile</Text>
          <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
            Keep your campus credentials verified for seamless peer study sharing.
          </Text>

          {/* Avatar Card */}
          <Card style={styles.avatarCard}>
            <View style={styles.avatarRow}>
              <Avatar
                uri={avatarUri}
                initials={user?.avatarInitials ?? 'AK'}
                color={user?.avatarColor ?? theme.colors.primary}
                size={68}
              />
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.avatarName, { color: theme.colors.text }]}>
                  {fullName || user?.fullName}
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
                  {user?.university} • {department}
                </Text>
                <View style={styles.photoBtns}>
                  <TouchableOpacity
                    onPress={handlePickPhoto}
                    style={[styles.photoBtn, { backgroundColor: theme.colors.primarySoft }]}>
                    <Icon name="camera" size={14} color={theme.colors.primary} />
                    <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '700' }}>
                      Change Photo
                    </Text>
                  </TouchableOpacity>
                  {avatarUri && (
                    <TouchableOpacity
                      onPress={() => setAvatarUri(null)}
                      style={[styles.photoBtn, { backgroundColor: theme.colors.dangerSoft }]}>
                      <Text style={{ color: theme.colors.danger, fontSize: 12, fontWeight: '700' }}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          </Card>

          {/* Student Identity */}
          <Card>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                Student Identity
              </Text>
              <Text style={{ color: theme.colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                VERIFIED ID
              </Text>
            </View>
            <TextField
              label="Full Name"
              leftIcon="user"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
            />
            <TextField
              label="Campus Handle"
              value={handle}
              onChangeText={setHandle}
              autoCapitalize="none"
              placeholder="@handle"
            />
            <TextField
              label="Official Campus Email"
              leftIcon="mail"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextField
              label="Phone Number"
              leftIcon="phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+91 98765 43210"
            />
          </Card>

          {/* Academic Curriculum */}
          <Card>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                Academic Curriculum
              </Text>
              <Text style={{ color: theme.colors.primary, fontSize: 11, fontWeight: '700' }}>
                B.Tech Track
              </Text>
            </View>

            <Text style={[styles.label, { color: theme.colors.text }]}>Department / Major</Text>
            <TouchableOpacity
              onPress={() => setShowDept(v => !v)}
              style={[
                styles.pickerBtn,
                { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
              ]}>
              <Text style={{ flex: 1, color: theme.colors.text, fontSize: 14 }}>{department}</Text>
              <Icon name="chevron-down" size={17} color={theme.colors.textMuted} />
            </TouchableOpacity>
            {showDept && (
              <View
                style={[
                  styles.dropdown,
                  { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                ]}>
                {DEPARTMENTS.map(d => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => {
                      setDepartment(d);
                      setShowDept(false);
                    }}
                    style={[
                      styles.dropItem,
                      d === department && { backgroundColor: theme.colors.primarySoft },
                    ]}>
                    <Text style={{ color: theme.colors.text, fontSize: 13 }}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={[styles.label, { color: theme.colors.text }]}>Current Academic Stage</Text>
            <TouchableOpacity
              onPress={() => setShowSem(v => !v)}
              style={[
                styles.pickerBtn,
                { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
              ]}>
              <Text style={{ flex: 1, color: theme.colors.text, fontSize: 14 }}>{semester}</Text>
              <Icon name="chevron-down" size={17} color={theme.colors.textMuted} />
            </TouchableOpacity>
            {showSem && (
              <View
                style={[
                  styles.dropdown,
                  { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                ]}>
                {SEMESTERS.map(s => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => {
                      setSemester(s);
                      setShowSem(false);
                    }}
                    style={[
                      styles.dropItem,
                      s === semester && { backgroundColor: theme.colors.primarySoft },
                    ]}>
                    <Text style={{ color: theme.colors.text, fontSize: 13 }}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.bioHeader}>
              <Text style={[styles.label, { color: theme.colors.text, marginBottom: 0 }]}>
                Peer Bio & Focus Areas
              </Text>
              <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>{bio.length} / 200</Text>
            </View>
            <TextInput
              value={bio}
              onChangeText={t => setBio(t.slice(0, 200))}
              multiline
              numberOfLines={4}
              placeholder="Tell classmates about your study focus..."
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.bioInput,
                {
                  backgroundColor: theme.colors.inputBg,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />
          </Card>

          {/* Social & Study Links */}
          <Card>
            <Text style={[styles.cardTitle, { color: theme.colors.text, marginBottom: 12 }]}>
              Social & Study Links
            </Text>
            <TextField
              label="GitHub / Code Portfolio"
              leftIcon="globe"
              value={githubUrl}
              onChangeText={setGithubUrl}
              autoCapitalize="none"
              placeholder="https://github.com/username"
            />
            <TextField
              label="LinkedIn Profile"
              leftIcon="globe"
              value={linkedinUrl}
              onChangeText={setLinkedinUrl}
              autoCapitalize="none"
              placeholder="https://linkedin.com/in/username"
            />
            <TextField
              label="Research Notes / Website"
              leftIcon="globe"
              value={websiteUrl}
              onChangeText={setWebsiteUrl}
              autoCapitalize="none"
              placeholder="https://notenest.org/@username"
            />
          </Card>

          {error ? (
            <View style={[styles.errBox, { backgroundColor: theme.colors.dangerSoft }]}>
              <Text style={{ color: theme.colors.danger, fontSize: 12, fontWeight: '600' }}>
                {error}
              </Text>
            </View>
          ) : null}

          <PrimaryButton
            title="Save Changes"
            icon="check"
            loading={saving}
            onPress={handleSave}
          />
          <SecondaryButton
            title="Discard Changes"
            onPress={() => navigation.goBack()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: 44, gap: 14 },
  topMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  heading: { fontSize: 24, fontWeight: '800' },
  avatarCard: { padding: 14 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarName: { fontSize: 16, fontWeight: '800' },
  photoBtns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  dropdown: {
    borderRadius: Radius.md,
    borderWidth: 1,
    marginTop: -8,
    marginBottom: 12,
    overflow: 'hidden',
  },
  dropItem: { paddingHorizontal: 12, paddingVertical: 10 },
  bioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  bioInput: {
    minHeight: 88,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  errBox: { padding: 10, borderRadius: Radius.md },
});
