import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { SearchSuggestionsDropdown } from '../../components/SearchSuggestionsDropdown';
import { Avatar, Card, EmptyState, formatCount, Pill, PrimaryButton, TextField, timeAgo } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { Note, SearchSuggestion, Semester, Subject } from '../../types/models';

const DEFAULT_PRESETS = [15, 25, 45, 60];
const RING_SIZE = 148;
const RING_STROKE = 7;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const HomeScreen: React.FC = () => {
  const theme = useTheme();
  const { user, unreadNotifCount, bookmarkCount, dataVersion, bumpDataVersion } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchSuggestions, setSearchSuggestions] = useState<SearchSuggestion[]>([]);
  const [searchSuggestionsLoading, setSearchSuggestionsLoading] = useState(false);
  const [searchSuggestionsError, setSearchSuggestionsError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Pomodoro state
  const [presets, setPresets] = useState<number[]>(DEFAULT_PRESETS);
  const [selectedMins, setSelectedMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionsDone, setSessionsDone] = useState(0);
  const progressAnim = useRef(new Animated.Value(1)).current;

  // Custom timer modal
  const [showCustomTimer, setShowCustomTimer] = useState(false);
  const [customMinsInput, setCustomMinsInput] = useState('');
  const [saveCustomPreset, setSaveCustomPreset] = useState(true);
  const [customTimerError, setCustomTimerError] = useState('');

  // Add subject modal
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');

  const loadData = useCallback(async () => {
    const uid = user?.id ?? '';
    const [subs, sems, allNotes] = await Promise.all([
      Repository.getSubjects(),
      Repository.getSemesters(),
      uid ? Repository.getNotes(uid) : Promise.resolve([]),
    ]);
    setSubjects(subs);
    setSemesters(sems);
    setNotes(allNotes);
  }, [user?.id]);

  useEffect(() => {
    (async () => {
      try {
        const rows = await import('../../native/NoteNestNative').then(m =>
          m.NoteNestNative.dbQuery<{ value: string }>(
            'SELECT value FROM user_preferences WHERE key = ?',
            ['customTimerPresets']
          )
        );
        if (rows[0]?.value) {
          const parsed = JSON.parse(rows[0].value);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const valid = parsed.filter((n: unknown) => typeof n === 'number' && n >= 1 && n <= 180);
            if (valid.length > 0) setPresets(valid);
          }
        }
      } catch {
        // keep default presets
      }
    })();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData, dataVersion])
  );

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!searchFocused || trimmed.length < 1) {
      setSearchSuggestions([]);
      setSearchSuggestionsError(null);
      setSearchSuggestionsLoading(false);
      return;
    }
    let cancelled = false;
    setSearchSuggestionsLoading(true);
    setSearchSuggestionsError(null);
    const timer = setTimeout(async () => {
      try {
        const items = await Repository.getSearchSuggestions(trimmed, 8);
        if (!cancelled) setSearchSuggestions(items);
      } catch {
        if (!cancelled) {
          setSearchSuggestions([]);
          setSearchSuggestionsError('Unable to load suggestions right now.');
        }
      } finally {
        if (!cancelled) setSearchSuggestionsLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, searchFocused]);

  const handleSelectHomeSuggestion = (item: SearchSuggestion) => {
    setSearchFocused(false);
    setSearchSuggestions([]);
    if (item.category === 'note') {
      navigation.navigate('NoteDetails', { noteId: item.id });
    } else if (item.category === 'author') {
      setSearchQuery('');
      navigation.navigate('MainTabs', {
        screen: 'ExploreTab',
        params: { initialAuthorId: item.id, initialAuthorName: item.label, initialQuery: '' },
      });
    } else if (item.category === 'subject') {
      setSearchQuery('');
      navigation.navigate('MainTabs', {
        screen: 'ExploreTab',
        params: { initialSubjectId: item.id, initialQuery: '' },
      });
    } else {
      setSearchQuery('');
      navigation.navigate('MainTabs', {
        screen: 'ExploreTab',
        params: { initialQuery: item.label },
      });
    }
  };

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

  useEffect(() => {
    const totalSeconds = Math.max(1, selectedMins * 60);
    const ratio = Math.max(0, Math.min(1, secondsLeft / totalSeconds));
    Animated.timing(progressAnim, {
      toValue: ratio,
      duration: timerRunning ? 950 : 280,
      easing: timerRunning ? Easing.linear : Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [secondsLeft, selectedMins, timerRunning, progressAnim]);

  const selectPreset = (m: number) => {
    setTimerRunning(false);
    setSelectedMins(m);
    setSecondsLeft(m * 60);
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setSecondsLeft(selectedMins * 60);
  };

  const handleApplyCustomTimer = async () => {
    setCustomTimerError('');
    const mins = parseInt(customMinsInput.trim(), 10);
    if (isNaN(mins) || mins < 1 || mins > 180) {
      setCustomTimerError('Please enter a duration between 1 and 180 minutes.');
      return;
    }
    if (saveCustomPreset && !presets.includes(mins)) {
      const updated = [...presets, mins].sort((a, b) => a - b);
      setPresets(updated);
      await Repository.setPreference('customTimerPresets', JSON.stringify(updated)).catch(() => {});
    }
    setTimerRunning(false);
    setSelectedMins(mins);
    setSecondsLeft(mins * 60);
    setCustomMinsInput('');
    setShowCustomTimer(false);
  };

  const ringStrokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [RING_CIRCUMFERENCE, 0],
  });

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

  const trendingNotes = notes.filter(n => n.isTrending);
  const displayedTrending = trendingNotes.length > 0 ? trendingNotes : notes.slice(0, 3);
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
              initials={user?.avatarInitials ?? 'U'}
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
        {/* Quick Search Bar */}
        <View>
          <View
            style={[
              styles.searchBar,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}>
            <Icon name="search" size={18} color={theme.colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={t => {
                setSearchQuery(t);
                setSearchFocused(true);
              }}
              onFocus={() => setSearchFocused(true)}
              placeholder="Search notes, subjects, topics, or authors..."
              placeholderTextColor={theme.colors.textMuted}
              returnKeyType="search"
              onSubmitEditing={() => {
                setSearchFocused(false);
                navigation.navigate('MainTabs', {
                  screen: 'ExploreTab',
                  params: { initialQuery: searchQuery },
                });
              }}
              style={[styles.searchInput, { color: theme.colors.text }]}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setSearchFocused(false);
                  navigation.navigate('MainTabs', {
                    screen: 'ExploreTab',
                    params: { initialQuery: searchQuery },
                  });
                }}
                style={[styles.searchGoBtn, { backgroundColor: theme.colors.primary }]}>
                <Icon name="arrow-right" size={15} color={theme.colors.onPrimary} />
              </TouchableOpacity>
            )}
          </View>
          <SearchSuggestionsDropdown
            visible={searchFocused && searchQuery.trim().length > 0}
            loading={searchSuggestionsLoading}
            error={searchSuggestionsError}
            suggestions={searchSuggestions}
            onSelect={handleSelectHomeSuggestion}
          />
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
            <View style={styles.pomoHeaderRight}>
              <Pill
                label={`${sessionsDone} Sessions Done`}
                bg={theme.colors.successSoft}
                color={theme.colors.success}
              />
              <TouchableOpacity
                accessibilityLabel="Custom timer duration"
                onPress={() => {
                  setCustomTimerError('');
                  setCustomMinsInput(String(selectedMins));
                  setShowCustomTimer(true);
                }}
                style={[styles.pomoPlusBtn, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name="plus" size={16} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.timerCenter}>
            <View style={styles.timerRingWrap}>
              <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={theme.colors.border}
                  strokeWidth={RING_STROKE}
                  fill="none"
                />
                <AnimatedCircle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={theme.colors.primary}
                  strokeWidth={RING_STROKE}
                  fill="none"
                  strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                  strokeDashoffset={ringStrokeDashoffset}
                  strokeLinecap="round"
                  rotation="-90"
                  origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                />
              </Svg>
              <View style={styles.timerOverlayText}>
                <Text style={[styles.timerDigits, { color: theme.colors.text }]}>
                  {formatTimer(secondsLeft)}
                </Text>
                <Text style={[styles.timerLabel, { color: theme.colors.textMuted }]}>
                  {timerRunning ? 'Deep Focus Active' : `${selectedMins}m Focus`}
                </Text>
              </View>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.presetRow}>
              {presets.map(m => {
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
              <TouchableOpacity
                onPress={() => {
                  setCustomTimerError('');
                  setCustomMinsInput('');
                  setShowCustomTimer(true);
                }}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: theme.colors.primarySoft,
                    flexDirection: 'row',
                    gap: 4,
                  },
                ]}>
                <Icon name="plus" size={13} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 12 }}>
                  Custom
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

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
          {displayedTrending.length === 0 ? (
            <EmptyState
              icon="file-text"
              title="No trending notes yet"
              subtitle="Upload your first PDF or image note to start building your study library."
              actionLabel="Upload Note"
              onAction={() => navigation.navigate('UploadNote')}
            />
          ) : (
            displayedTrending.map(note => (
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
            ))
          )}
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
          {recentNotes.length === 0 ? (
            <EmptyState
              icon="upload"
              title="No recent uploads"
              subtitle="Notes uploaded by you and your classmates will appear here."
            />
          ) : (
            recentNotes.map(note => (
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
            ))
          )}
        </View>
      </ScrollView>

      {/* Custom Timer Modal */}
      <Modal
        visible={showCustomTimer}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCustomTimer(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowCustomTimer(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Custom Focus Duration
            </Text>
            <TextField
              label="Duration (Minutes)"
              value={customMinsInput}
              onChangeText={t => setCustomMinsInput(t.replace(/[^0-9]/g, '').slice(0, 3))}
              keyboardType="number-pad"
              placeholder="e.g. 30, 50, 90"
              error={customTimerError}
            />
            <View style={styles.customSaveRow}>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13, fontWeight: '600' }}>
                Save as preset chip
              </Text>
              <Switch
                value={saveCustomPreset}
                onValueChange={setSaveCustomPreset}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
            <PrimaryButton title="Set Focus Timer" onPress={handleApplyCustomTimer} />
          </Pressable>
        </Pressable>
      </Modal>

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
  pomoHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pomoPlusBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pomoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pomoTitle: { fontSize: 14, fontWeight: '700' },
  timerCenter: { alignItems: 'center', paddingVertical: 4 },
  timerRingWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerOverlayText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerDigits: { fontSize: 28, fontWeight: '800', letterSpacing: 1 },
  timerLabel: { fontSize: 11, marginTop: 2 },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetChip: {
    minWidth: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customSaveRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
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
