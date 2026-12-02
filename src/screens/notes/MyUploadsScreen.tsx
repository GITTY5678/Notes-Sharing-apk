import React, { useCallback, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import {
  Card,
  ConfirmModal,
  EmptyState,
  formatCount,
  Pill,
  ScreenHeader,
  timeAgo,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { Note } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'MyUploads'>;

export const MyUploadsScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { user, dataVersion, bumpDataVersion } = useApp();

  const [uploads, setUploads] = useState<Note[]>([]);
  const [sortByViews, setSortByViews] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [stats, setStats] = useState({
    totalViews: 0,
    totalDownloads: 0,
    avgRating: 0,
  });

  const loadUploads = useCallback(async () => {
    if (!user) return;
    const [notes, st] = await Promise.all([
      Repository.getNotesByAuthor(user.id, user.id),
      Repository.getUserStats(user.id),
    ]);
    setUploads(
      sortByViews ? [...notes].sort((a, b) => b.viewsCount - a.viewsCount) : notes
    );
    setStats({
      totalViews: st.totalViews,
      totalDownloads: st.totalDownloads,
      avgRating: st.avgRating,
    });
  }, [user, sortByViews]);

  useFocusEffect(
    useCallback(() => {
      loadUploads();
    }, [loadUploads, dataVersion])
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await Repository.deleteNote(deleteTarget.id);
    setDeleteTarget(null);
    bumpDataVersion();
    loadUploads();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader
        title="My Uploads"
        onBack={() => navigation.goBack()}
        rightElement={
          <TouchableOpacity
            onPress={() => navigation.navigate('UploadNote')}
            style={[styles.uploadPill, { backgroundColor: theme.colors.primary }]}>
            <Icon name="plus" size={14} color={theme.colors.onPrimary} />
            <Text style={{ color: theme.colors.onPrimary, fontSize: 12, fontWeight: '700' }}>
              Upload
            </Text>
          </TouchableOpacity>
        }
      />

      <FlatList
        data={uploads}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 6 }}>
            <View style={styles.hubRow}>
              <Text style={[styles.hubText, { color: theme.colors.text }]}>
                Repository Hub • {uploads.length} {uploads.length === 1 ? 'file' : 'files'} total
              </Text>
              <TouchableOpacity
                onPress={() => setSortByViews(v => !v)}
                style={[
                  styles.sortPill,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}>
                <Icon name="sliders" size={13} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: '600' }}>
                  {sortByViews ? 'Most Viewed' : 'Recent First'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* 3-Col Stats */}
            <View style={styles.statsRow}>
              <Card style={styles.statCard}>
                <Icon name="eye" size={16} color={theme.colors.primary} />
                <Text style={[styles.statVal, { color: theme.colors.text }]}>
                  {formatCount(stats.totalViews)}
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>Total Views</Text>
              </Card>
              <Card style={styles.statCard}>
                <Icon name="download" size={16} color={theme.colors.success} />
                <Text style={[styles.statVal, { color: theme.colors.text }]}>
                  {formatCount(stats.totalDownloads)}
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>Downloads</Text>
              </Card>
              <Card style={styles.statCard}>
                <Icon name="star" size={16} color={theme.colors.warning} />
                <Text style={[styles.statVal, { color: theme.colors.text }]}>
                  {stats.avgRating || '—'}
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>Avg. Rating</Text>
              </Card>
            </View>

            <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
              PUBLISHED NOTES
            </Text>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="upload"
            title="You haven't uploaded any notes yet"
            subtitle="Share your handwritten notes, formula sheets, or lab manuals to earn Nest Karma."
            actionLabel="Upload Your First Note"
            onAction={() => navigation.navigate('UploadNote')}
          />
        }
        renderItem={({ item }) => (
          <Card
            onPress={() => navigation.navigate('NoteDetails', { noteId: item.id })}
            style={styles.uploadCard}>
            <View style={styles.cardTop}>
              <View style={[styles.thumb, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name="file-text" size={22} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.primary, fontSize: 10, fontWeight: '800' }}>
                  {item.format}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pill label={item.subjectCode} />
                  <Pill
                    label={item.semesterName}
                    bg={theme.colors.inputBg}
                    color={theme.colors.textSecondary}
                  />
                </View>
                <Text style={[styles.noteTitle, { color: theme.colors.text }]} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                  Uploaded {timeAgo(item.createdAt)} • {item.visibility}
                </Text>
                <View style={styles.metricsRow}>
                  <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                    👁 {formatCount(item.viewsCount)}
                  </Text>
                  <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                    ⬇ {formatCount(item.downloadsCount)}
                  </Text>
                  <Text style={{ color: theme.colors.warning, fontSize: 12, fontWeight: '700' }}>
                    ★ {item.ratingAvg}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.colors.borderSubtle }]} />

            <View style={styles.actionsRow}>
              <Text style={{ color: theme.colors.success, fontSize: 11, fontWeight: '600' }}>
                ✓ Auto-indexed
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('UploadNote', { editNoteId: item.id })}
                  style={[styles.actionBtn, { backgroundColor: theme.colors.primarySoft }]}>
                  <Icon name="edit" size={14} color={theme.colors.primary} />
                  <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '700' }}>
                    Edit
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setDeleteTarget(item)}
                  style={[styles.actionBtn, { backgroundColor: theme.colors.dangerSoft }]}>
                  <Icon name="trash" size={14} color={theme.colors.danger} />
                  <Text style={{ color: theme.colors.danger, fontSize: 12, fontWeight: '700' }}>
                    Delete
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        )}
      />

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title ?? 'Note'}"?`}
        message="This action cannot be undone and removes the note from your repository, bookmarks, and offline downloads."
        confirmLabel="Delete Note"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  uploadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  list: { padding: Spacing.lg, paddingBottom: 40, gap: 12 },
  hubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hubText: { fontSize: 14, fontWeight: '700' },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14 },
  statVal: { fontSize: 18, fontWeight: '800' },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  uploadCard: { gap: 12, padding: 14 },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumb: {
    width: 62,
    height: 76,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  noteTitle: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  metricsRow: { flexDirection: 'row', gap: 14, marginTop: 2 },
  divider: { height: 1 },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
});
