import React, { useCallback, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import {
  Card,
  ConfirmModal,
  EmptyState,
  formatBytes,
  Pill,
  PrimaryButton,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { NoteNestNative } from '../../native/NoteNestNative';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { ExamPlanItem, Note } from '../../types/models';

export const SavedOfflineScreen: React.FC = () => {
  const theme = useTheme();
  const { user, preferences, updatePreference, dataVersion, bumpDataVersion } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<MainTabParamList, 'SavedTab'>>();

  const [activeTab, setActiveTab] = useState<'bookmarked' | 'offline' | 'plan'>(
    route.params?.initialTab ?? 'offline'
  );
  const [bookmarked, setBookmarked] = useState<Note[]>([]);
  const [offlineNotes, setOfflineNotes] = useState<Note[]>([]);
  const [examPlan, setExamPlan] = useState<ExamPlanItem[]>([]);
  const [freeBytes, setFreeBytes] = useState(1_288_490_188);
  const [deleteTarget, setDeleteTarget] = useState<{ note: Note; mode: 'bookmark' | 'offline' } | null>(null);

  const loadData = useCallback(async () => {
    const uid = user?.id ?? '';
    const [bms, offs, plan, storage] = await Promise.all([
      uid ? Repository.getBookmarkedNotes(uid) : Promise.resolve([]),
      uid ? Repository.getOfflineNotes(uid) : Promise.resolve([]),
      Repository.getExamPlan(),
      NoteNestNative.getStorageInfo().catch(() => ({ freeBytes: 0, offlineBytes: 0, offlineCount: 0 })),
    ]);
    setBookmarked(bms);
    setOfflineNotes(offs);
    setExamPlan(plan);
    setFreeBytes(storage.freeBytes);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData, dataVersion])
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !user) return;
    if (deleteTarget.mode === 'offline') {
      await Repository.removeOfflineDownload(user.id, deleteTarget.note.id);
    } else {
      await Repository.toggleBookmark(user.id, deleteTarget.note.id);
    }
    setDeleteTarget(null);
    bumpDataVersion();
    loadData();
  };

  const handleTogglePlan = async (id: string) => {
    await Repository.toggleExamPlanStatus(id);
    loadData();
  };

  const displayedList = activeTab === 'bookmarked' ? bookmarked : offlineNotes;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]} edges={['top']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.title, { color: theme.colors.text }]}>Saved Library</Text>
          <Text style={{ color: theme.colors.success, fontSize: 12, fontWeight: '600' }}>
            ● Device storage synchronized
          </Text>
        </View>
        <View style={[styles.storagePill, { backgroundColor: theme.colors.warningSoft }]}>
          <Icon name="folder" size={14} color={theme.colors.warning} />
          <Text style={{ color: theme.colors.warning, fontSize: 11, fontWeight: '800' }}>
            {formatBytes(freeBytes)} free
          </Text>
        </View>
      </View>

      {/* Segmented Tabs */}
      <View style={styles.tabsRow}>
        {[
          { key: 'bookmarked' as const, label: `Bookmarked (${bookmarked.length})` },
          { key: 'offline' as const, label: `Offline (${offlineNotes.length})` },
          { key: 'plan' as const, label: 'Exam Plan' },
        ].map(t => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                },
              ]}>
              <Text
                style={{
                  color: active ? theme.colors.onPrimary : theme.colors.textSecondary,
                  fontSize: 12,
                  fontWeight: '700',
                }}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Offline status card */}
        <Card style={styles.offlineBanner}>
          <View style={[styles.offlineIcon, { backgroundColor: theme.colors.primarySoft }]}>
            <Icon name="wifi-off" size={20} color={theme.colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.offlineTitle, { color: theme.colors.text }]}>
              {offlineNotes.length} {offlineNotes.length === 1 ? 'note' : 'notes'} on device
            </Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
              Read anytime without cellular data (Wi-Fi only sync)
            </Text>
          </View>
          <Switch
            value={preferences.offlineWifiOnly}
            onValueChange={val => updatePreference('offlineWifiOnly', val)}
            trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
            thumbColor="#FFFFFF"
          />
        </Card>

        {activeTab !== 'plan' ? (
          displayedList.length === 0 ? (
            <EmptyState
              icon={activeTab === 'offline' ? 'download' : 'bookmark'}
              title={
                activeTab === 'offline'
                  ? 'No offline downloads yet'
                  : 'No bookmarked notes yet'
              }
              subtitle={
                activeTab === 'offline'
                  ? 'Open any note and tap "Download PDF" to save a real offline copy on your device.'
                  : 'Tap the bookmark icon on any note to save it here for quick revision.'
              }
              actionLabel="Explore Notes"
              onAction={() => navigation.navigate('MainTabs', { screen: 'ExploreTab' })}
            />
          ) : (
            <View style={{ gap: 12 }}>
              {displayedList.map(note => (
                <Card key={note.id} style={styles.noteCard}>
                  <View style={styles.noteHeader}>
                    <Pill label={note.subjectName} />
                    <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
                      • {note.pageCount} Pages
                    </Text>
                  </View>
                  <Text style={[styles.noteTitle, { color: theme.colors.text }]}>{note.title}</Text>
                  <View style={styles.statusRow}>
                    {note.isDownloaded ? (
                      <Pill
                        label={`Available Offline (${formatBytes(note.fileSizeBytes)})`}
                        bg={theme.colors.successSoft}
                        color={theme.colors.success}
                        icon="check-circle"
                      />
                    ) : (
                      <Pill
                        label="Bookmarked • Tap Quick Open to download"
                        bg={theme.colors.inputBg}
                        color={theme.colors.textSecondary}
                      />
                    )}
                  </View>

                  <View style={styles.cardActions}>
                    <PrimaryButton
                      title="Quick Open"
                      icon="book"
                      onPress={() => navigation.navigate('NoteDetails', { noteId: note.id })}
                      style={{ flex: 1, minHeight: 42 }}
                    />
                    <TouchableOpacity
                      onPress={() =>
                        setDeleteTarget({
                          note,
                          mode: activeTab === 'offline' ? 'offline' : 'bookmark',
                        })
                      }
                      style={[
                        styles.trashBtn,
                        { backgroundColor: theme.colors.dangerSoft },
                      ]}>
                      <Icon name="trash" size={18} color={theme.colors.danger} />
                    </TouchableOpacity>
                  </View>
                </Card>
              ))}
            </View>
          )
        ) : null}

        {/* Mid-Sem Exam Plan Card */}
        {examPlan.length > 0 && (
          <Card style={styles.planCard}>
            <View style={styles.planHeader}>
              <View>
                <Text style={[styles.planBadge, { color: theme.colors.warning }]}>
                  TARGETED REVISION
                </Text>
                <Text style={[styles.planTitle, { color: theme.colors.text }]}>
                  Study Plan
                </Text>
              </View>
            </View>

            {examPlan.map(item => {
              const done = item.status === 'done';
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => handleTogglePlan(item.id)}
                  style={[
                    styles.planItem,
                    {
                      backgroundColor: theme.colors.bg,
                      borderColor: item.status === 'today' ? theme.colors.primary : theme.colors.border,
                    },
                  ]}>
                  <Icon
                    name={done ? 'check-circle' : 'clock'}
                    size={18}
                    color={done ? theme.colors.success : theme.colors.primary}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: theme.colors.text,
                        fontWeight: '700',
                        fontSize: 13,
                        textDecorationLine: done ? 'line-through' : 'none',
                      }}>
                      {item.dayLabel}: {item.title}
                    </Text>
                    <Text style={{ color: theme.colors.textMuted, fontSize: 11, marginTop: 2 }}>
                      {item.subtitle}
                    </Text>
                  </View>
                  <Pill
                    label={done ? 'Done' : item.status === 'today' ? 'Today' : 'Queued'}
                    bg={done ? theme.colors.successSoft : theme.colors.primarySoft}
                    color={done ? theme.colors.success : theme.colors.primary}
                  />
                </TouchableOpacity>
              );
            })}
          </Card>
        )}
      </ScrollView>

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title={
          deleteTarget?.mode === 'offline' ? 'Delete Offline Copy?' : 'Remove Bookmark?'
        }
        message={
          deleteTarget?.mode === 'offline'
            ? `Remove the downloaded PDF copy of "${deleteTarget?.note.title}" from device storage?`
            : `Remove "${deleteTarget?.note.title}" from your Bookmarked Notes?`
        }
        confirmLabel={deleteTarget?.mode === 'offline' ? 'Delete Copy' : 'Remove'}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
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
    paddingVertical: 12,
  },
  title: { fontSize: 22, fontWeight: '800' },
  storagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  scroll: { padding: Spacing.lg, paddingBottom: 100, gap: 14 },
  offlineBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  offlineIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineTitle: { fontSize: 14, fontWeight: '700' },
  noteCard: { gap: 10, padding: 14 },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteTitle: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  statusRow: { flexDirection: 'row' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  trashBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planCard: { gap: 10 },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planBadge: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  planTitle: { fontSize: 16, fontWeight: '800', marginTop: 2 },
  planItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
});
