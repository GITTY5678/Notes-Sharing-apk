import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { SearchSuggestionsDropdown } from '../../components/SearchSuggestionsDropdown';
import { Avatar, Card, EmptyState, formatBytes, formatCount, Pill } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { Note, NoteFormat, SearchFilters, SearchSuggestion, Semester, Subject } from '../../types/models';

const FORMATS: NoteFormat[] = ['PDF', 'Handwritten', 'Image', 'DOC'];
const SORT_OPTIONS: Array<{ key: SearchFilters['sortBy']; label: string }> = [
  { key: 'relevant', label: 'Most Relevant' },
  { key: 'rating', label: 'Highest Rated' },
  { key: 'downloads', label: 'Most Downloaded' },
  { key: 'newest', label: 'Newest' },
];

export const SearchResultsScreen: React.FC = () => {
  const theme = useTheme();
  const { user, dataVersion, bumpDataVersion } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<MainTabParamList, 'ExploreTab'>>();

  const [query, setQuery] = useState(route.params?.initialQuery ?? '');
  const [subjectId, setSubjectId] = useState<string | null>(route.params?.initialSubjectId ?? null);
  const [semesterId, setSemesterId] = useState<string | null>(route.params?.initialSemesterId ?? null);
  const [authorId, setAuthorId] = useState<string | null>(route.params?.initialAuthorId ?? null);
  const [authorName, setAuthorName] = useState<string | null>(route.params?.initialAuthorName ?? null);
  const [format, setFormat] = useState<NoteFormat | null>(null);
  const [sortBy, setSortBy] = useState<SearchFilters['sortBy']>('relevant');
  const [showSortMenu, setShowSortMenu] = useState(false);

  // Debounced autocomplete suggestions state
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [results, setResults] = useState<Note[]>([]);

  useEffect(() => {
    if (route.params?.initialQuery !== undefined) setQuery(route.params.initialQuery);
    if (route.params?.initialSubjectId !== undefined) setSubjectId(route.params.initialSubjectId);
    if (route.params?.initialSemesterId !== undefined) setSemesterId(route.params.initialSemesterId);
    if (route.params?.initialAuthorId !== undefined) setAuthorId(route.params.initialAuthorId);
    if (route.params?.initialAuthorName !== undefined) setAuthorName(route.params.initialAuthorName);
  }, [route.params]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!searchFocused || trimmed.length < 1) {
      setSuggestions([]);
      setSuggestionsError(null);
      setSuggestionsLoading(false);
      return;
    }

    let cancelled = false;
    setSuggestionsLoading(true);
    setSuggestionsError(null);
    const timer = setTimeout(async () => {
      try {
        const items = await Repository.getSearchSuggestions(trimmed, 10);
        if (!cancelled) {
          setSuggestions(items);
        }
      } catch {
        if (!cancelled) {
          setSuggestions([]);
          setSuggestionsError('Unable to load suggestions right now.');
        }
      } finally {
        if (!cancelled) setSuggestionsLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchFocused]);

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    setSearchFocused(false);
    setSuggestions([]);
    if (item.category === 'note') {
      navigation.navigate('NoteDetails', { noteId: item.id });
    } else if (item.category === 'author') {
      setAuthorId(item.id);
      setAuthorName(item.label);
      setQuery('');
    } else if (item.category === 'subject') {
      setSubjectId(item.id);
      setQuery('');
    } else {
      setQuery(item.label);
    }
  };

  const runSearch = useCallback(async () => {
    const uid = user?.id ?? '';
    const [subs, sems, found] = await Promise.all([
      Repository.getSubjects(),
      Repository.getSemesters(),
      uid
        ? Repository.searchNotes(uid, { query, subjectId, semesterId, authorId, format, sortBy })
        : Promise.resolve([]),
    ]);
    setSubjects(subs);
    setSemesters(sems);
    setResults(found);
  }, [user?.id, query, subjectId, semesterId, authorId, format, sortBy]);

  useFocusEffect(
    useCallback(() => {
      runSearch();
    }, [runSearch, dataVersion])
  );

  const clearFilters = () => {
    setQuery('');
    setSubjectId(null);
    setSemesterId(null);
    setAuthorId(null);
    setAuthorName(null);
    setFormat(null);
    setSortBy('relevant');
    setSearchFocused(false);
  };

  const handleBookmark = async (noteId: string) => {
    if (!user) return;
    await Repository.toggleBookmark(user.id, noteId);
    bumpDataVersion();
    runSearch();
  };

  const hasFilters = Boolean(query || subjectId || semesterId || authorId || format);
  const currentSortLabel = SORT_OPTIONS.find(s => s.key === sortBy)?.label ?? 'Most Relevant';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]} edges={['top']}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Explore</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Notifications')}
          style={[styles.iconCircle, { backgroundColor: theme.colors.surface }]}>
          <Icon name="bell" size={19} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <Icon name="search" size={18} color={theme.colors.primary} />
          <TextInput
            value={query}
            onChangeText={t => {
              setQuery(t);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            onSubmitEditing={() => setSearchFocused(false)}
            placeholder="Search by title, subject, topic, or author..."
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.searchInput, { color: theme.colors.text }]}
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setQuery('');
                setSuggestions([]);
              }}>
              <Icon name="x" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <SearchSuggestionsDropdown
          visible={searchFocused && query.trim().length > 0}
          loading={suggestionsLoading}
          error={suggestionsError}
          suggestions={suggestions}
          onSelect={handleSelectSuggestion}
        />
        {authorId && authorName && (
          <View style={{ marginTop: 8, flexDirection: 'row' }}>
            <Pill
              label={`Author: ${authorName} ×`}
              icon="user"
              onPress={() => {
                setAuthorId(null);
                setAuthorName(null);
              }}
            />
          </View>
        )}
      </View>

      {/* Filter Chips: Subjects */}
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <TouchableOpacity
            onPress={() => setSubjectId(null)}
            style={[
              styles.chip,
              {
                backgroundColor: !subjectId ? theme.colors.primary : theme.colors.surface,
                borderColor: !subjectId ? theme.colors.primary : theme.colors.border,
              },
            ]}>
            <Text
              style={{
                color: !subjectId ? theme.colors.onPrimary : theme.colors.textSecondary,
                fontSize: 12,
                fontWeight: '700',
              }}>
              All Subjects
            </Text>
          </TouchableOpacity>
          {subjects.map(s => {
            const active = subjectId === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSubjectId(active ? null : s.id)}
                style={[
                  styles.chip,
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
                  {s.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Secondary Filter Chips: Semesters + Formats */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {semesters.slice(0, 6).map(sem => {
            const active = semesterId === sem.id;
            return (
              <TouchableOpacity
                key={sem.id}
                onPress={() => setSemesterId(active ? null : sem.id)}
                style={[
                  styles.chipSm,
                  {
                    backgroundColor: active ? theme.colors.primarySoft : theme.colors.inputBg,
                    borderColor: active ? theme.colors.primary : 'transparent',
                  },
                ]}>
                <Text
                  style={{
                    color: active ? theme.colors.primary : theme.colors.textSecondary,
                    fontSize: 11,
                    fontWeight: '700',
                  }}>
                  {sem.shortName}
                </Text>
              </TouchableOpacity>
            );
          })}
          {FORMATS.map(fmt => {
            const active = format === fmt;
            return (
              <TouchableOpacity
                key={fmt}
                onPress={() => setFormat(active ? null : fmt)}
                style={[
                  styles.chipSm,
                  {
                    backgroundColor: active ? theme.colors.warningSoft : theme.colors.inputBg,
                    borderColor: active ? theme.colors.warning : 'transparent',
                  },
                ]}>
                <Text
                  style={{
                    color: active ? theme.colors.warning : theme.colors.textSecondary,
                    fontSize: 11,
                    fontWeight: '700',
                  }}>
                  {fmt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Results Count + Sort Bar */}
      <View style={styles.metaBar}>
        <Text style={[styles.countText, { color: theme.colors.textSecondary }]}>
          Showing <Text style={{ fontWeight: '800', color: theme.colors.text }}>{results.length}</Text> notes
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {hasFilters && (
            <TouchableOpacity onPress={clearFilters}>
              <Text style={{ color: theme.colors.danger, fontSize: 12, fontWeight: '700' }}>
                Reset
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setShowSortMenu(v => !v)}
            style={[
              styles.sortBtn,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}>
            <Icon name="sliders" size={13} color={theme.colors.primary} />
            <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: '700' }}>
              {currentSortLabel}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {showSortMenu && (
        <View
          style={[
            styles.sortDropdown,
            { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
          ]}>
          {SORT_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt.key}
              onPress={() => {
                setSortBy(opt.key);
                setShowSortMenu(false);
              }}
              style={[
                styles.sortOption,
                sortBy === opt.key && { backgroundColor: theme.colors.primarySoft },
              ]}>
              <Text
                style={{
                  color: sortBy === opt.key ? theme.colors.primary : theme.colors.text,
                  fontWeight: sortBy === opt.key ? '700' : '500',
                  fontSize: 13,
                }}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Results List */}
      <FlatList
        data={results}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title="No matching notes found"
            subtitle="Try adjusting your search keywords, subject, semester, or file format filters."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        }
        renderItem={({ item }) => (
          <Card
            onPress={() => navigation.navigate('NoteDetails', { noteId: item.id })}
            style={styles.resultCard}>
            <View style={styles.resultTop}>
              <View style={styles.pillRow}>
                {item.isVerified && (
                  <Pill
                    label="Verified"
                    bg={theme.colors.successSoft}
                    color={theme.colors.success}
                    icon="check-circle"
                  />
                )}
                <Pill label={item.subjectName} />
                <Pill
                  label={item.format}
                  bg={theme.colors.inputBg}
                  color={theme.colors.textSecondary}
                />
              </View>
              <TouchableOpacity
                onPress={() => handleBookmark(item.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Icon
                  name={item.isBookmarked ? 'bookmark-filled' : 'bookmark'}
                  size={19}
                  color={item.isBookmarked ? theme.colors.primary : theme.colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.resultBody}>
              <View style={[styles.thumb, { backgroundColor: item.accentColor + '1E' }]}>
                <Icon name="file-text" size={24} color={item.accentColor} />
                <Text style={[styles.thumbPgs, { color: item.accentColor }]}>
                  {item.pageCount} pgs
                </Text>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.noteTitle, { color: theme.colors.text }]} numberOfLines={2}>
                  {item.title}
                </Text>
                <View style={styles.authorRow}>
                  <Avatar
                    initials={item.authorAvatarInitials}
                    color={item.authorAvatarColor}
                    size={18}
                  />
                  <Text style={[styles.authorText, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                    {item.authorName} • {item.authorUniversity}
                  </Text>
                </View>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Icon name="star" size={12} color={theme.colors.warning} />
                    <Text style={[styles.statBold, { color: theme.colors.text }]}>
                      {item.ratingAvg}
                    </Text>
                    <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                      ({item.ratingCount})
                    </Text>
                  </View>
                  <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                    {formatBytes(item.fileSizeBytes)}
                  </Text>
                  <View style={styles.statItem}>
                    <Icon name="download" size={12} color={theme.colors.textMuted} />
                    <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                      {formatCount(item.downloadsCount)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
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
  searchWrap: { paddingHorizontal: Spacing.lg, marginBottom: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  chipRow: { paddingHorizontal: Spacing.lg, gap: 8, paddingBottom: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipSm: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  metaBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
  },
  countText: { fontSize: 13 },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  sortDropdown: {
    marginHorizontal: Spacing.lg,
    marginBottom: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sortOption: { paddingHorizontal: 14, paddingVertical: 10 },
  list: { padding: Spacing.lg, paddingBottom: 100, gap: 12 },
  resultCard: { gap: 10, padding: 14 },
  resultTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pillRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 },
  resultBody: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: {
    width: 68,
    height: 78,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  thumbPgs: { fontSize: 10, fontWeight: '800' },
  noteTitle: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorText: { fontSize: 12, flex: 1 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statBold: { fontSize: 12, fontWeight: '700' },
});
