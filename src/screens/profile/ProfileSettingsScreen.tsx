import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon, IconName } from '../../components/Icons';
import {
  Avatar,
  Card,
  ConfirmModal,
  formatBytes,
  formatCount,
  Pill,
  PrimaryButton,
  TextField,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { NoteNestNative } from '../../native/NoteNestNative';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';

export const ProfileSettingsScreen: React.FC = () => {
  const theme = useTheme();
  const {
    user,
    themeMode,
    toggleTheme,
    preferences,
    updatePreference,
    logout,
    dataVersion,
  } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [stats, setStats] = useState({ notesShared: 0, totalUpvotes: 0 });
  const [offlineBytes, setOfflineBytes] = useState(0);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Change Password modal
  const [showPassModal, setShowPassModal] = useState(false);
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confPass, setConfPass] = useState('');
  const [passErr, setPassErr] = useState('');

  // Notification Preferences modal
  const [showNotifModal, setShowNotifModal] = useState(false);

  // AI API Config modal
  const [showAiConfigModal, setShowAiConfigModal] = useState(false);
  const [apiEndpoint, setApiEndpoint] = useState(preferences.aiApiEndpoint);
  const [apiKey, setApiKey] = useState(preferences.aiApiKey);
  const [apiModel, setApiModel] = useState(preferences.aiModel);

  const loadStats = useCallback(async () => {
    if (!user) return;
    const [st, storage] = await Promise.all([
      Repository.getUserStats(user.id),
      NoteNestNative.getStorageInfo().catch(() => ({ freeBytes: 0, offlineBytes: 0, offlineCount: 0 })),
    ]);
    setStats({ notesShared: st.notesShared, totalUpvotes: st.totalUpvotes });
    setOfflineBytes(storage.offlineBytes);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats, dataVersion])
  );

  const handleChangePassword = async () => {
    setPassErr('');
    if (!user) return;
    if (newPass.length < 6) {
      setPassErr('New password must be at least 6 characters.');
      return;
    }
    if (newPass !== confPass) {
      setPassErr('New passwords do not match.');
      return;
    }
    try {
      await Repository.changePassword(user.id, curPass, newPass);
      setCurPass('');
      setNewPass('');
      setConfPass('');
      setShowPassModal(false);
      Alert.alert('Password Updated', 'Your password has been changed successfully.');
    } catch (e: unknown) {
      setPassErr(e instanceof Error ? e.message : 'Unable to update password.');
    }
  };

  const handleSaveAiConfig = async () => {
    await updatePreference('aiApiEndpoint', apiEndpoint.trim());
    await updatePreference('aiApiKey', apiKey.trim());
    await updatePreference('aiModel', apiModel.trim() || 'gpt-4o-mini');
    setShowAiConfigModal(false);
    Alert.alert(
      'AI Configuration Saved',
      apiEndpoint.trim() && apiKey.trim()
        ? 'Live AI API credentials stored securely on this device.'
        : 'Using local offline Study Engine mode.'
    );
  };

  const handleLogout = async () => {
    setShowLogoutConfirm(false);
    await logout();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const MenuRow: React.FC<{
    icon: IconName;
    title: string;
    subtitle?: string;
    right?: React.ReactNode;
    onPress?: () => void;
    danger?: boolean;
  }> = ({ icon, title, subtitle, right, onPress, danger }) => (
    <TouchableOpacity
      activeOpacity={onPress ? 0.78 : 1}
      onPress={onPress}
      disabled={!onPress}
      style={styles.menuRow}>
      <View
        style={[
          styles.menuIcon,
          { backgroundColor: danger ? theme.colors.dangerSoft : theme.colors.primarySoft },
        ]}>
        <Icon name={icon} size={18} color={danger ? theme.colors.danger : theme.colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.menuTitle, { color: danger ? theme.colors.danger : theme.colors.text }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? <Icon name="chevron-right" size={18} color={theme.colors.textMuted} />}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]} edges={['top']}>
      <View style={styles.topBar}>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Profile</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Notifications')}
          style={[styles.iconCircle, { backgroundColor: theme.colors.surface }]}>
          <Icon name="bell" size={19} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero Profile Card */}
        <View style={styles.hero}>
          <TouchableOpacity onPress={() => navigation.navigate('EditProfile')}>
            <Avatar
              uri={user?.avatarUri}
              initials={user?.avatarInitials ?? 'AK'}
              color={user?.avatarColor ?? theme.colors.primary}
              size={84}
            />
            <View style={[styles.editBadge, { backgroundColor: theme.colors.primary }]}>
              <Icon name="edit" size={12} color={theme.colors.onPrimary} />
            </View>
          </TouchableOpacity>

          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: theme.colors.text }]}>
              {user?.fullName ?? 'Arun Kumar'}
            </Text>
            {user?.isVerified && <Icon name="check-circle" size={16} color={theme.colors.warning} />}
          </View>
          <Text style={{ color: theme.colors.primary, fontSize: 13, fontWeight: '600' }}>
            {user?.department} • {user?.university}
          </Text>
          <Text style={[styles.bio, { color: theme.colors.textSecondary }]}>
            {user?.semester} • {user?.bio}
          </Text>

          {/* 3-Col Stats */}
          <View style={styles.statsRow}>
            <Card onPress={() => navigation.navigate('MyUploads')} style={styles.statCard}>
              <Icon name="file-text" size={16} color={theme.colors.primary} />
              <Text style={[styles.statVal, { color: theme.colors.text }]}>{stats.notesShared}</Text>
              <Text style={styles.statLbl}>NOTES SHARED</Text>
            </Card>
            <Card style={styles.statCard}>
              <Icon name="thumbs-up" size={16} color={theme.colors.accentPurple} />
              <Text style={[styles.statVal, { color: theme.colors.text }]}>
                {formatCount(stats.totalUpvotes)}
              </Text>
              <Text style={styles.statLbl}>UPVOTES</Text>
            </Card>
            <Card style={styles.statCard}>
              <Icon name="zap" size={16} color={theme.colors.warning} />
              <Text style={[styles.statVal, { color: theme.colors.text }]}>
                {user?.karmaPoints ?? 850}
              </Text>
              <Text style={styles.statLbl}>KARMA PTS</Text>
            </Card>
          </View>
        </View>

        {/* ACCOUNT SECTION */}
        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>ACCOUNT</Text>
        <Card style={styles.menuCard}>
          <MenuRow
            icon="user"
            title="Edit Profile"
            subtitle="Name, photo, department, bio & links"
            onPress={() => navigation.navigate('EditProfile')}
          />
          <View style={[styles.sep, { backgroundColor: theme.colors.borderSubtle }]} />
          <MenuRow
            icon="upload"
            title="My Uploads"
            subtitle={`Manage your ${stats.notesShared} published notes`}
            onPress={() => navigation.navigate('MyUploads')}
          />
          <View style={[styles.sep, { backgroundColor: theme.colors.borderSubtle }]} />
          <MenuRow
            icon="lock"
            title="Password & Security"
            subtitle="Change local account password"
            onPress={() => setShowPassModal(true)}
          />
          <View style={[styles.sep, { backgroundColor: theme.colors.borderSubtle }]} />
          <MenuRow
            icon="shield"
            title="University Verification"
            subtitle={`Domain: ${user?.email?.split('@')[1] ?? 'campus.edu'}`}
            right={
              <Pill
                label="Verified"
                bg={theme.colors.successSoft}
                color={theme.colors.success}
              />
            }
          />
        </Card>

        {/* PREFERENCES SECTION */}
        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>PREFERENCES</Text>
        <Card style={styles.menuCard}>
          <MenuRow
            icon={themeMode === 'dark' ? 'moon' : 'sun'}
            title="Dark Mode"
            subtitle="Obsidian Late-Night Palette"
            right={
              <Switch
                value={themeMode === 'dark'}
                onValueChange={toggleTheme}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <View style={[styles.sep, { backgroundColor: theme.colors.borderSubtle }]} />
          <MenuRow
            icon="bell"
            title="Notification Preferences"
            subtitle={preferences.pushNotifications ? 'Alerts enabled' : 'Alerts muted'}
            onPress={() => setShowNotifModal(true)}
          />
          <View style={[styles.sep, { backgroundColor: theme.colors.borderSubtle }]} />
          <MenuRow
            icon="sparkles"
            title="AI Study Copilot API"
            subtitle={
              preferences.aiApiKey
                ? `Connected (${preferences.aiModel})`
                : 'Local Study Engine (Configure optional API)'
            }
            onPress={() => {
              setApiEndpoint(preferences.aiApiEndpoint);
              setApiKey(preferences.aiApiKey);
              setApiModel(preferences.aiModel);
              setShowAiConfigModal(true);
            }}
          />
          <View style={[styles.sep, { backgroundColor: theme.colors.borderSubtle }]} />
          <MenuRow
            icon="folder"
            title="Offline Storage & Cache"
            subtitle="Synchronized course PDFs on device"
            onPress={() => navigation.navigate('MainTabs', { screen: 'SavedTab', params: { initialTab: 'offline' } })}
            right={
              <Text style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: '700' }}>
                {formatBytes(offlineBytes)}
              </Text>
            }
          />
        </Card>

        {/* SESSION SECTION */}
        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>SESSION</Text>
        <Card style={styles.menuCard}>
          <MenuRow
            icon="logout"
            title="Log Out"
            subtitle="End current session on this device"
            danger
            onPress={() => setShowLogoutConfirm(true)}
          />
        </Card>
      </ScrollView>

      {/* Change Password Modal */}
      <Modal
        visible={showPassModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPassModal(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowPassModal(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>Change Password</Text>
            <TextField
              label="Current Password"
              secureTextEntry
              value={curPass}
              onChangeText={setCurPass}
              placeholder="Enter current password"
            />
            <TextField
              label="New Password"
              secureTextEntry
              value={newPass}
              onChangeText={setNewPass}
              placeholder="Minimum 6 characters"
            />
            <TextField
              label="Confirm New Password"
              secureTextEntry
              value={confPass}
              onChangeText={setConfPass}
              placeholder="Re-enter new password"
            />
            {passErr ? (
              <Text style={{ color: theme.colors.danger, fontSize: 12, marginBottom: 10 }}>
                {passErr}
              </Text>
            ) : null}
            <PrimaryButton title="Update Password" onPress={handleChangePassword} />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Notification Preferences Modal */}
      <Modal
        visible={showNotifModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNotifModal(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowNotifModal(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Notification Preferences
            </Text>
            {[
              { key: 'pushNotifications' as const, label: 'Study & Upload Alerts' },
              { key: 'peerUpvotesNotif' as const, label: 'Peer Upvotes & Karma' },
              { key: 'studyRemindersNotif' as const, label: 'Exam Plan Reminders' },
            ].map(item => (
              <View key={item.key} style={styles.toggleRow}>
                <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: '600' }}>
                  {item.label}
                </Text>
                <Switch
                  value={preferences[item.key]}
                  onValueChange={v => updatePreference(item.key, v)}
                  trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}
            <PrimaryButton
              title="Done"
              onPress={() => setShowNotifModal(false)}
              style={{ marginTop: 12 }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* AI API Config Modal */}
      <Modal
        visible={showAiConfigModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAiConfigModal(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowAiConfigModal(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              AI Study Copilot API
            </Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 12, marginBottom: 12 }}>
              Leave blank to use the built-in Local Study Engine. Enter an OpenAI-compatible
              endpoint and API key (stored encrypted in Android Keystore) for live AI responses.
            </Text>
            <TextField
              label="Chat Completions Endpoint"
              value={apiEndpoint}
              onChangeText={setApiEndpoint}
              autoCapitalize="none"
              placeholder="https://api.openai.com/v1/chat/completions"
            />
            <TextField
              label="API Key (Stored Encrypted)"
              value={apiKey}
              onChangeText={setApiKey}
              secureTextEntry
              autoCapitalize="none"
              placeholder="sk-..."
            />
            <TextField
              label="Model Name"
              value={apiModel}
              onChangeText={setApiModel}
              autoCapitalize="none"
              placeholder="gpt-4o-mini"
            />
            <PrimaryButton title="Save Configuration" onPress={handleSaveAiConfig} />
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmModal
        visible={showLogoutConfirm}
        title="Log Out of NoteNest?"
        message="Your saved notes, uploads, bookmarks, and offline PDFs will stay safely stored on this device."
        confirmLabel="Log Out"
        onConfirm={handleLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: Spacing.lg, paddingBottom: 100, gap: 14 },
  hero: { alignItems: 'center', gap: 6, marginBottom: 6 },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  name: { fontSize: 20, fontWeight: '800' },
  bio: { fontSize: 12, textAlign: 'center', paddingHorizontal: 16, lineHeight: 18 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 10, width: '100%' },
  statCard: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 4 },
  statVal: { fontSize: 17, fontWeight: '800' },
  statLbl: { fontSize: 9, fontWeight: '700', color: '#8E8E9E', letterSpacing: 0.5 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginTop: 4 },
  menuCard: { padding: 0, overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 14, fontWeight: '700' },
  sep: { height: 1, marginLeft: 64 },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: Spacing.xl },
  modalBox: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.xl },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
});
