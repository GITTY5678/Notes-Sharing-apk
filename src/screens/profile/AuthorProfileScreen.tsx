import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import {
  Avatar,
  Card,
  formatCount,
  Pill,
  PrimaryButton,
  ScreenHeader,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { Note, User } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'AuthorProfile'>;

export const AuthorProfileScreen: React.FC<Props> = ({ route, navigation }) => {
  const { authorId } = route.params;
  const theme = useTheme();
  const { user, bumpDataVersion } = useApp();

  const [author, setAuthor] = useState<User | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAuthor = useCallback(async () => {
    const viewerId = user?.id ?? 'user_arun';
    const [a, authoredNotes, following] = await Promise.all([
      Repository.getUserById(authorId),
      Repository.getNotesByAuthor(authorId, viewerId),
      Repository.isFollowing(viewerId, authorId),
    ]);
    setAuthor(a);
    setNotes(authoredNotes);
    setIsFollowing(following);
    setLoading(false);
  }, [authorId, user?.id]);

  useEffect(() => {
    loadAuthor();
  }, [loadAuthor]);

  const handleFollow = async () => {
    if (!user || !author) return;
    const next = await Repository.toggleFollow(user.id, author.id);
    setIsFollowing(next);
  };

  const handleTipKarma = async () => {
    if (!author) return;
    await Repository.tipAuthorKarma(author.id, 25);
    await loadAuthor();
    Alert.alert('Karma Sent! ✨', `You tipped +25 Study Karma to ${author.fullName}.`);
  };

  const handleToggleBookmark = async (noteId: string) => {
    if (!user) return;
    await Repository.toggleBookmark(user.id, noteId);
    bumpDataVersion();
    loadAuthor();
  };

  if (loading || !author) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
        <ScreenHeader title="Contributor Profile" onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const totalUpvotes = notes.reduce((acc, n) => acc + n.upvotesCount, 0);
  const uniqueSubjects = Array.from(new Set(notes.map(n => n.subjectName)));
  const filteredNotes = selectedSubject
    ? notes.filter(n => n.subjectName === selectedSubject)
    : notes;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader title="Contributor Profile" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Pill
            label="● ACTIVE CONTRIBUTOR"
            bg={theme.colors.warningSoft}
            color={theme.colors.warning}
          />
          <Avatar
            uri={author.avatarUri}
            initials={author.avatarInitials}
            color={author.avatarColor}
            size={84}
          />
          <Pill
            label={author.rankLabel}
            bg={theme.colors.warning}
            color="#FFFFFF"
            style={{ marginTop: -12 }}
          />
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: theme.colors.text }]}>{author.fullName}</Text>
            {author.isVerified && <Icon name="check-circle" size={18} color={theme.colors.primary} />}
          </View>
          <Text style={{ color: theme.colors.primary, fontSize: 13, fontWeight: '600' }}>
            {author.department} • {author.university}
          </Text>
          <Text style={[styles.bio, { color: theme.colors.textSecondary }]}>{author.bio}</Text>

          {author.id !== user?.id && (
            <View style={styles.heroActions}>
              <PrimaryButton
                title={isFollowing ? '✓ Following' : 'Follow'}
                onPress={handleFollow}
                style={{ flex: 1, minHeight: 44 }}
              />
              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    `Message ${author.fullName}`,
                    'Direct campus messaging requires a remote backend. You can tip Karma or explore their public study notes below!'
                  )
                }
                style={[
                  styles.msgBtn,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}>
                <Icon name="message" size={16} color={theme.colors.text} />
                <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 13 }}>
                  Message
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* 3-Col Stats */}
        <View style={styles.statsRow}>
          <Card style={styles.statCard}>
            <Text style={[styles.statVal, { color: theme.colors.primary }]}>{notes.length}</Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>Notes Shared</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={[styles.statVal, { color: theme.colors.accentPurple }]}>
              {formatCount(totalUpvotes)}
            </Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>Total Upvotes</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={[styles.statVal, { color: theme.colors.warning }]}>
              {author.karmaPoints.toLocaleString()}
            </Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>Karma Points</Text>
          </Card>
        </View>

        {/* Achievements */}
        <Card style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
              ACHIEVEMENTS
            </Text>
            <Text style={{ color: theme.colors.primary, fontSize: 11, fontWeight: '700' }}>
              3 Unlocked
            </Text>
          </View>
          <View style={styles.badgesWrap}>
            <Pill label="Top Contributor (Top 1%)" bg={theme.colors.warningSoft} color={theme.colors.warning} icon="award" />
            <Pill label="Verified Author" bg={theme.colors.primarySoft} color={theme.colors.primary} icon="check-circle" />
            <Pill label="High-Yield Notes" bg={theme.colors.successSoft} color={theme.colors.success} icon="star" />
          </View>
        </Card>

        {/* Subject Specializations */}
        {uniqueSubjects.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Subject Specializations
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => setSelectedSubject(null)}
                  style={[
                    styles.subChip,
                    {
                      backgroundColor: !selectedSubject ? theme.colors.primary : theme.colors.surface,
                      borderColor: !selectedSubject ? theme.colors.primary : theme.colors.border,
                    },
                  ]}>
                  <Text
                    style={{
                      color: !selectedSubject ? theme.colors.onPrimary : theme.colors.textSecondary,
                      fontWeight: '700',
                      fontSize: 12,
                    }}>
                    All ({notes.length})
                  </Text>
                </TouchableOpacity>
                {uniqueSubjects.map(sub => {
                  const active = selectedSubject === sub;
                  return (
                    <TouchableOpacity
                      key={sub}
                      onPress={() => setSelectedSubject(active ? null : sub)}
                      style={[
                        styles.subChip,
                        {
                          backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                          borderColor: active ? theme.colors.primary : theme.colors.border,
                        },
                      ]}>
                      <Text
                        style={{
                          color: active ? theme.colors.onPrimary : theme.colors.textSecondary,
                          fontWeight: '700',
                          fontSize: 12,
                        }}>
                        {sub}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Published Notes */}
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          {author.fullName.split(' ')[0]}'s Published Notes ({filteredNotes.length})
        </Text>

        <View style={{ gap: 12 }}>
          {filteredNotes.map(note => (
            <Card
              key={note.id}
              onPress={() => navigation.push('NoteDetails', { noteId: note.id })}
              style={styles.noteCard}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pill label={note.subjectName} />
                  {note.isVerified && (
                    <Pill
                      label="Verified"
                      bg={theme.colors.warningSoft}
                      color={theme.colors.warning}
                    />
                  )}
                </View>
                <TouchableOpacity onPress={() => handleToggleBookmark(note.id)}>
                  <Icon
                    name={note.isBookmarked ? 'bookmark-filled' : 'bookmark'}
                    size={18}
                    color={note.isBookmarked ? theme.colors.primary : theme.colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
              <Text style={[styles.noteTitle, { color: theme.colors.text }]} numberOfLines={2}>
                {note.title}
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }} numberOfLines={2}>
                {note.description}
              </Text>
              <View style={styles.noteMeta}>
                <Text style={{ color: theme.colors.warning, fontWeight: '700', fontSize: 12 }}>
                  ★ {note.ratingAvg}
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
                  ⬇ {formatCount(note.downloadsCount)} downloads
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
                  📄 {note.pageCount} pgs
                </Text>
              </View>
            </Card>
          ))}
        </View>

        {/* Tip Karma Banner */}
        <Card style={styles.tipCard}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.tipTitle, { color: theme.colors.text }]}>
              Support {author.fullName.split(' ')[0]}'s Work
            </Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 12, marginTop: 2 }}>
              Send a peer karma boost for finals week!
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleTipKarma}
            style={[styles.tipBtn, { backgroundColor: theme.colors.primary }]}>
            <Text style={{ color: theme.colors.onPrimary, fontWeight: '800', fontSize: 12 }}>
              Tip +25
            </Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.lg, paddingBottom: 40, gap: 14 },
  hero: { alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  name: { fontSize: 22, fontWeight: '800' },
  bio: { fontSize: 13, textAlign: 'center', lineHeight: 19, paddingHorizontal: 10 },
  heroActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 8 },
  msgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    borderWidth: 1,
    minHeight: 44,
  },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: 14, gap: 4 },
  statVal: { fontSize: 19, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  badgesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  subChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  noteCard: { gap: 8, padding: 14 },
  noteTitle: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  noteMeta: { flexDirection: 'row', gap: 14, marginTop: 2 },
  tipCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  tipTitle: { fontSize: 14, fontWeight: '800' },
  tipBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: Radius.pill },
});
