import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { Avatar, Card, formatCount, Pill, PrimaryButton, TextField, timeAgo } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { Note, Semester, Subject } from '../../types/models';

const PRESETS = [15, 25, 45, 60];

export const HomeScreen: React.FC = () => {
  const theme = useTheme();
  const { user, unreadNotifCount, bookmarkCount, dataVersion, bumpDataVersion } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Pomodoro state
  const [selectedMins, setSelectedMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionsDone, setSessionsDone] = useState(0);

  // Add subject modal
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');

  const loadData = useCallback(async () => {
    const uid = user?.id ?? 'user_arun';
    const [subs, sems, allNotes] = await Promise.all([
      Repository.getSubjects(),
      Repository.getSemesters(),
      Repository.getNotes(uid),
    ]);
    setSubjects(subs);
    setSemesters(sems);
    setNotes(allNotes);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData, dataVersion])
  );

  useEffect(() => {
    if (!timerRunning) return;
    const t = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setTimerRunning(false);
          setSessionsDone(s => s + 1);
          return selectedMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [timerRunning, selectedMins]);

  const selectPreset = (m: number) => {
    setTimerRunning(false);
    setSelectedMins(m);
    setSecondsLeft(m * 60);
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setSecondsLeft(selectedMins * 60);
  };

  const formatTimer = (sec: number) => {
    const mm = Math.floor(sec / 60);
    const ss = sec % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  };

  const handleToggleBookmark = async (noteId: string) => {
    if (!user) return;
    await Repository.toggleBookmark(user.id, noteId);
    bumpDataVersion();
    loadData();
  };

  const handleAddSubject = async () => {
    if (!newSubName.trim()) return;
    await Repository.addCustomSubject(newSubName, newSubCode || 'SUB', user?.department ?? 'General');
    setNewSubName('');
    setNewSubCode('');
    setShowAddSubject(false);
    loadData();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const firstName = (user?.fullName ?? 'Student').split(' ')[0];
  const trendingNotes = notes.filter(n => n.isTrending);
  const recentNotes = notes.slice(0, 6);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]} edges={['top']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={[styles.brandTitle, { color: theme.colors.text }]}>NoteNest</Text>
        <View style={styles.topRight}>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'SavedTab' })}
            style={[styles.badgeBtn, { backgroundColor: theme.colors.primarySoft }]}>
            <Icon name="bookmark-filled" size={14} color={theme.colors.primary} />
            <Text style={[styles.badgeCount, { color: theme.colors.primary }]}>{bookmarkCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Notifications')}
            style={[styles.iconCircle, { backgroundColor: theme.colors.surface }]}>
            <Icon name="bell" size={19} color={theme.colors.text} />
            {unreadNotifCount > 0 && (
              <View style={[styles.unreadDot, { backgroundColor: theme.colors.danger }]} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'ProfileTab' })}>
            <Avatar
              uri={user?.avatarUri}
              initials={user?.avatarInitials ?? 'AK'}
              color={user?.avatarColor ?? theme.colors.primary}
              size={36}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {/* Greeting + Streak */}
        <View style={styles.greetingRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greetingTitle, { color: theme.colors.text }]}>
              Hi {firstName} 👋
            </Text>
            <Text style={[styles.greetingSub, { color: theme.colors.textSecondary }]}>
              Ready to conquer your revision today?
            </Text>
          </View>
          <View style={[styles.streakPill, { backgroundColor: theme.colors.warningSoft }]}>
            <Icon name="flame" size={16} color={theme.colors.warning} />
            <Text style={[styles.streakText, { color: theme.colors.warning }]}>
              {user?.studyStreak ?? 6} Days Streak
            </Text>
          </View>
        </View>

        {/* Quick Search Bar */}
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <Icon name="search" size={18} color={theme.colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search notes, subjects, topics, or authors..."
            placeholderTextColor={theme.colors.textMuted}
            returnKeyType="search"
            onSubmitEditing={() =>
              navigation.navigate('MainTabs', {
                screen: 'ExploreTab',
                params: { initialQuery: searchQuery },
              })
            }
            style={[styles.searchInput, { color: theme.colors.text }]}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('MainTabs', {
                  screen: 'ExploreTab',
                  params: { initialQuery: searchQuery },
                })
              }
              style={[styles.searchGoBtn, { backgroundColor: theme.colors.primary }]}>
              <Icon name="arrow-right" size={15} color={theme.colors.onPrimary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Pomodoro Focus Timer Card */}
        <Card style={styles.pomoCard}>
          <View style={styles.pomoHeader}>
            <View style={styles.pomoTitleRow}>
              <Icon name="clock" size={16} color={theme.colors.primary} />
              <Text style={[styles.pomoTitle, { color: theme.colors.text }]}>
                Focus Study Timer
              </Text>
            </View>
            <Pill
              label={`${sessionsDone} Sessions Done`}
              bg={theme.colors.successSoft}
              color={theme.colors.success}
            />
          </View>

          <View style={styles.timerCenter}>
            <View style={[styles.timerRing, { borderColor: theme.colors.primary }]}>
              <Text style={[styles.timerDigits, { color: theme.colors.text }]}>
                {formatTimer(secondsLeft)}
              </Text>
              <Text style={[styles.timerLabel, { color: theme.colors.textMuted }]}>
                {timerRunning ? 'Deep Focus Active' : 'Pomodoro Interval'}
              </Text>
            </View>
          </View>

          <View style={styles.presetRow}>
            {PRESETS.map(m => {
              const active = selectedMins === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => selectPreset(m)}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: active ? theme.colors.primary : theme.colors.inputBg,
                    },
                  ]}>
                  <Text
                    style={{
                      color: active ? theme.colors.onPrimary : theme.colors.textSecondary,
                      fontWeight: '700',
                      fontSize: 12,
                    }}>
                    {m}m
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.pomoActions}>
            <PrimaryButton
              title={timerRunning ? 'Pause Focus' : 'Start Focus'}
              onPress={() => setTimerRunning(r => !r)}
              style={{ flex: 1 }}
            />
            <TouchableOpacity
              onPress={resetTimer}
              style={[
                styles.resetBtn,
                { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
              ]}>
              <Icon name="refresh" size={18} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </Card>

        {/* AI Study Copilot / Exam Cram Banner */}
        <TouchableOpacity
          activeOpacity={0.86}
          onPress={() => navigation.navigate('AICopilotHub', { noteId: notes[0]?.id })}
          style={[
            styles.copilotBanner,
            {
              backgroundColor: theme.isDark ? '#251E42' : '#3A2FD0',
              borderColor: theme.isDark ? '#43357A' : '#3A2FD0',
            },
          ]}>
          <View style={[styles.copilotIcon, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
            <Icon name="sparkles" size={22} color="#FFB95F" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.copilotTitle}>AI Study Copilot & Exam Cram</Text>
            <Text style={styles.copilotSub}>
              Flashcards, 5-Q Practice Quizzes & ELI5 Concept Simplifier
            </Text>
          </View>
          <View style={styles.copilotCta}>
            <Text style={styles.copilotCtaText}>Open</Text>
          </View>
        </TouchableOpacity>

        {/* My Study Subjects */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              My Study Subjects
            </Text>
            <Text style={[styles.sectionSub, { color: theme.colors.textMuted }]}>
              Tap any subject to filter verified notes
            </Text>
          </View>
          <TouchableOpacity onPress={() => setShowAddSubject(true)}>
            <Text style={[styles.sectionLink, { color: theme.colors.primary }]}>+ Add Subject</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizScroll}>
          <View style={styles.horizRow}>
            {subjects.map(sub => (
              <TouchableOpacity
                key={sub.id}
                activeOpacity={0.82}
                onPress={() =>
                  navigation.navigate('MainTabs', {
                    screen: 'ExploreTab',
                    params: { initialSubjectId: sub.id },
                  })
                }
                style={[
                  styles.subjectCard,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}>
                <View style={[styles.subjectDot, { backgroundColor: sub.color + '22' }]}>
                  <Icon name="book" size={18} color={sub.color} />
                </View>
                <Text style={[styles.subjectName, { color: theme.colors.text }]} numberOfLines={1}>
                  {sub.name}
                </Text>
                <Text style={[styles.subjectMeta, { color: theme.colors.textMuted }]}>
                  {sub.code} • {sub.topicCount} topics
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Semester Filter Strip */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizScroll}>
          <View style={styles.horizRow}>
            {semesters.map(sem => (
              <TouchableOpacity
                key={sem.id}
                onPress={() =>
                  navigation.navigate('MainTabs', {
                    screen: 'ExploreTab',
                    params: { initialSemesterId: sem.id },
                  })
                }
                style={[
                  styles.semChip,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}>
                <Text style={[styles.semChipText, { color: theme.colors.textSecondary }]}>
                  {sem.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Trending on Campus */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Trending on Campus
            </Text>
            <Text style={[styles.sectionSub, { color: theme.colors.textMuted }]}>
              Most downloaded by peers this week
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'ExploreTab' })}>
            <Text style={[styles.sectionLink, { color: theme.colors.primary }]}>View All →</Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 12 }}>
          {trendingNotes.map(note => (
            <Card
              key={note.id}
              onPress={() => navigation.navigate('NoteDetails', { noteId: note.id })}
              style={styles.noteCard}>
              <View style={styles.noteTopRow}>
                <View style={styles.pillGroup}>
                  <Pill label={note.subjectName.toUpperCase()} />
                  <Pill
                    label={note.semesterName}
                    bg={theme.colors.inputBg}
                    color={theme.colors.textSecondary}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => handleToggleBookmark(note.id)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Icon
                    name={note.isBookmarked ? 'bookmark-filled' : 'bookmark'}
                    size={19}
                    color={note.isBookmarked ? theme.colors.primary : theme.colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
              <Text style={[styles.noteTitle, { color: theme.colors.text }]} numberOfLines={2}>
                {note.title}
              </Text>
              <Text
                style={[styles.noteDesc, { color: theme.colors.textSecondary }]}
                numberOfLines={2}>
                {note.description}
              </Text>
              <View style={styles.noteFooter}>
                <View style={styles.authorMini}>
                  <Avatar
                    initials={note.authorAvatarInitials}
                    color={note.authorAvatarColor}
                    size={22}
                  />
                  <Text style={[styles.authorName, { color: theme.colors.textSecondary }]}>
                    {note.authorName} • {note.authorUniversity}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Icon name="download" size={13} color={theme.colors.textMuted} />
                  <Text style={[styles.metaText, { color: theme.colors.textMuted }]}>
                    {formatCount(note.downloadsCount)}
                  </Text>
                  <Icon name="star" size={13} color={theme.colors.warning} />
                  <Text style={[styles.metaText, { color: theme.colors.text, fontWeight: '700' }]}>
                    {note.ratingAvg}
                  </Text>
                </View>
              </View>
            </Card>
          ))}
        </View>

        {/* Recently Added */}
        <View style={[styles.sectionHeader, { marginTop: 8 }]}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Recently Added</Text>
            <Text style={[styles.sectionSub, { color: theme.colors.textMuted }]}>
              Fresh uploads from your peer network
            </Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('MyUploads')}>
            <Text style={[styles.sectionLink, { color: theme.colors.primary }]}>My Uploads</Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 10 }}>
          {recentNotes.map(note => (
            <Card
              key={note.id}
              onPress={() => navigation.navigate('NoteDetails', { noteId: note.id })}
              style={styles.recentCard}>
              <View style={[styles.recentIcon, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name="file-text" size={20} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.recentTitleRow}>
                  <Text
                    style={[styles.recentTitle, { color: theme.colors.text }]}
                    numberOfLines={1}>
                    {note.title}
                  </Text>
                  <Pill label={note.subjectCode} style={{ paddingVertical: 2, paddingHorizontal: 7 }} />
                </View>
                <Text style={[styles.recentMeta, { color: theme.colors.textMuted }]} numberOfLines={1}>
                  {note.format} • {note.pageCount} pgs • By {note.authorName} • {timeAgo(note.createdAt)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleToggleBookmark(note.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Icon
                  name={note.isBookmarked ? 'bookmark-filled' : 'bookmark'}
                  size={18}
                  color={note.isBookmarked ? theme.colors.primary : theme.colors.textMuted}
                />
              </TouchableOpacity>
            </Card>
          ))}
        </View>
      </ScrollView>

      {/* Add Subject Modal */}
      <Modal
        visible={showAddSubject}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddSubject(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowAddSubject(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Create Study Subject
            </Text>
            <TextField
              label="Subject Name"
              value={newSubName}
              onChangeText={setNewSubName}
              placeholder="e.g. Control Systems"
            />
            <TextField
              label="Course Code"
              value={newSubCode}
              onChangeText={setNewSubCode}
              placeholder="e.g. EE304"
            />
            <PrimaryButton title="Add Subject" onPress={handleAddSubject} />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  brandTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  badgeCount: { fontSize: 12, fontWeight: '800' },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  scroll: { padding: Spacing.lg, paddingBottom: 100, gap: 16 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  greetingTitle: { fontSize: 22, fontWeight: '800' },
  greetingSub: { fontSize: 13, marginTop: 2 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  streakText: { fontSize: 12, fontWeight: '800' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  searchGoBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pomoCard: { gap: 14 },
  pomoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pomoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pomoTitle: { fontSize: 14, fontWeight: '700' },
  timerCenter: { alignItems: 'center', paddingVertical: 4 },
  timerRing: {
    width: 134,
    height: 134,
    borderRadius: 67,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerDigits: { fontSize: 28, fontWeight: '800', letterSpacing: 1 },
  timerLabel: { fontSize: 11, marginTop: 2 },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  pomoActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  resetBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copilotBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    borderWidth: 1,
  },
  copilotIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copilotTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  copilotSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, marginTop: 2 },
  copilotCta: {
    backgroundColor: '#FFB95F',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  copilotCtaText: { color: '#1F1300', fontWeight: '800', fontSize: 12 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  sectionSub: { fontSize: 12, marginTop: 2 },
  sectionLink: { fontSize: 13, fontWeight: '700' },
  horizScroll: { marginHorizontal: -Spacing.lg },
  horizRow: { flexDirection: 'row', gap: 10, paddingHorizontal: Spacing.lg },
  subjectCard: {
    width: 142,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 8,
  },
  subjectDot: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectName: { fontSize: 14, fontWeight: '700' },
  subjectMeta: { fontSize: 11 },
  semChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  semChipText: { fontSize: 12, fontWeight: '600' },
  noteCard: { gap: 8 },
  noteTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pillGroup: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  noteTitle: { fontSize: 16, fontWeight: '700', lineHeight: 22 },
  noteDesc: { fontSize: 13, lineHeight: 18 },
  noteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  authorMini: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  authorName: { fontSize: 12, fontWeight: '500' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12 },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  recentIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recentTitle: { flex: 1, fontSize: 14, fontWeight: '700' },
  recentMeta: { fontSize: 11, marginTop: 4 },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: Spacing.xl },
  modalBox: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.xl },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
});
