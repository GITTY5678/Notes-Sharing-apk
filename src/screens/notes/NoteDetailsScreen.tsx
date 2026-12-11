import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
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
  EmptyState,
  formatBytes,
  formatCount,
  Pill,
  PrimaryButton,
  ScreenHeader,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { NoteNestNative } from '../../native/NoteNestNative';
import { RootStackParamList } from '../../navigation/types';
import { shareService } from '../../services/shareService';
import { Radius, Spacing } from '../../theme/tokens';
import { Note, SharedUserSummary } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'NoteDetails'>;

export const NoteDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { noteId } = route.params;
  const theme = useTheme();
  const { user, bumpDataVersion } = useApp();

  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [isFollowingAuthor, setIsFollowingAuthor] = useState(false);

  // Preview pagination, zoom & full-screen mode
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [renderedPdfUri, setRenderedPdfUri] = useState<string | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState<number | null>(null);

  // Rating modal
  const [showRateModal, setShowRateModal] = useState(false);
  const [selectedStars, setSelectedStars] = useState(5);

  // Share to user modal
  const [showShareModal, setShowShareModal] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [matchingUsers, setMatchingUsers] = useState<SharedUserSummary[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [sendingToUserId, setSendingToUserId] = useState<string | null>(null);
  const [sentUserIds, setSentUserIds] = useState<string[]>([]);

  const loadNote = useCallback(async () => {
    setLoadError(null);
    if (!shareService.isValidNoteId(noteId)) {
      setNote(null);
      setLoadError('The shared note link is invalid.');
      setLoading(false);
      return;
    }
    try {
      const uid = user?.id ?? '';
      const loaded = await Repository.getNoteById(noteId, uid);
      setNote(loaded);
      if (loaded) {
        setSelectedStars(loaded.userRating ?? 5);
        const following = uid ? await Repository.isFollowing(uid, loaded.authorId) : false;
        setIsFollowingAuthor(following);
      } else {
        setLoadError(
          'This note may have been deleted, set to private, or you do not have permission to view it.'
        );
      }
    } catch {
      setNote(null);
      setLoadError('Unable to load this note right now. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [noteId, user?.id]);

  useEffect(() => {
    if (shareService.isValidNoteId(noteId)) {
      Repository.incrementNoteViews(noteId).catch(() => {});
    }
    loadNote();
  }, [noteId, loadNote]);

  // Render real PDF page if file exists on disk (uploaded PDF or downloaded offline PDF)
  useEffect(() => {
    let active = true;
    const pathToRender = note?.offlinePath || note?.filePath;
    if (!pathToRender) {
      setRenderedPdfUri(null);
      return;
    }
    const isImage =
      note?.mimeType?.startsWith('image/') ||
      /\.(png|jpg|jpeg|webp)$/i.test(pathToRender);
    if (isImage) {
      setRenderedPdfUri(`file://${pathToRender}`);
      setPdfPageCount(1);
      return;
    }
    if (pathToRender.toLowerCase().endsWith('.pdf')) {
      NoteNestNative.renderPdfPage(pathToRender, currentPage - 1)
        .then(res => {
          if (!active) return;
          setRenderedPdfUri(res.uri);
          setPdfPageCount(res.pageCount);
        })
        .catch(() => {
          if (active) setRenderedPdfUri(null);
        });
    }
    return () => {
      active = false;
    };
  }, [note?.offlinePath, note?.filePath, note?.mimeType, currentPage]);

  const handleToggleBookmark = async () => {
    if (!user || !note) return;
    await Repository.toggleBookmark(user.id, note.id);
    bumpDataVersion();
    loadNote();
  };

  const handleUpvote = async () => {
    if (!user || !note) return;
    await Repository.toggleUpvote(user.id, note.id);
    bumpDataVersion();
    loadNote();
  };

  const handleSubmitRating = async () => {
    if (!user || !note) return;
    await Repository.rateNote(user.id, note.id, selectedStars);
    setShowRateModal(false);
    bumpDataVersion();
    loadNote();
  };

  const handleDownload = async () => {
    if (!user || !note) return;
    setDownloading(true);
    try {
      await Repository.downloadNoteOffline(user.id, note);
      bumpDataVersion();
      await loadNote();
      Alert.alert(
        'Saved for Offline Reading',
        `"${note.title}" has been saved to your device as a real offline PDF. Access it anytime from Saved & Offline.`
      );
    } catch (e: unknown) {
      Alert.alert('Download Failed', e instanceof Error ? e.message : 'Unable to save file.');
    } finally {
      setDownloading(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!user || !note) return;
    const next = await Repository.toggleFollow(user.id, note.authorId);
    setIsFollowingAuthor(next);
  };

  const handleShareNote = () => {
    if (!note) return;
    setUserSearchQuery('');
    setShowShareModal(true);
  };

  useEffect(() => {
    if (!showShareModal || !user) return;
    let cancelled = false;
    setSearchingUsers(true);
    const timer = setTimeout(async () => {
      try {
        const list = await Repository.searchUsersForShare(userSearchQuery, user.id);
        if (!cancelled) setMatchingUsers(list);
      } catch {
        if (!cancelled) setMatchingUsers([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [showShareModal, userSearchQuery, user]);

  const handleSendToUser = async (recipient: SharedUserSummary) => {
    if (!note || !user) return;
    setSendingToUserId(recipient.id);
    try {
      await Repository.shareNoteDirectly(note.id, recipient.id);
      setSentUserIds(prev => (prev.includes(recipient.id) ? prev : [...prev, recipient.id]));
      bumpDataVersion();
      Alert.alert(
        'Note Sent!',
        `"${note.title}" has been sent to ${recipient.fullName}. They will receive a notification.`
      );
    } catch (e: unknown) {
      Alert.alert(
        'Share Failed',
        e instanceof Error ? e.message : 'Unable to send note to this user.'
      );
    } finally {
      setSendingToUserId(null);
    }
  };

  const handleShareExternalLink = async () => {
    if (!note) return;
    setShowShareModal(false);
    try {
      const res = await shareService.shareNote(note);
      if (res.blockedReason) {
        Alert.alert('Cannot Share Private Note', res.blockedReason);
      }
    } catch (e: unknown) {
      Alert.alert(
        'Share Failed',
        e instanceof Error ? e.message : 'Unable to open the share sheet right now.'
      );
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
        <ScreenHeader title="Note Detail" onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!note) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
        <ScreenHeader title="Note Detail" onBack={() => navigation.goBack()} />
        <View style={[styles.center, { padding: Spacing.xl }]}>
          <EmptyState
            icon="file-text"
            title="Note Unavailable"
            subtitle={
              loadError ??
              'This note may have been deleted, set to private, or the link is invalid.'
            }
            actionLabel="Go Back"
            onAction={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.replace('MainTabs');
              }
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  // Split text content into simulated study pages when no binary PDF is rendered yet
  const sections = (note.contentBody || note.description)
    .split('## ')
    .map(s => s.trim())
    .filter(Boolean);
  const totalPages = pdfPageCount ?? Math.max(sections.length, 1);
  const currentSection = sections[Math.min(currentPage - 1, sections.length - 1)] ?? note.description;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader
        title="Note Detail"
        onBack={() => navigation.goBack()}
        rightElement={
          <View style={styles.headerActionsRow}>
            <TouchableOpacity
              accessibilityLabel="Share Note Link"
              onPress={handleShareNote}
              style={styles.headerAction}>
              <Icon name="share" size={20} color={theme.colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel="Bookmark Note"
              onPress={handleToggleBookmark}
              style={styles.headerAction}>
              <Icon
                name={note.isBookmarked ? 'bookmark-filled' : 'bookmark'}
                size={20}
                color={note.isBookmarked ? theme.colors.primary : theme.colors.text}
              />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Document Preview Stage */}
        <Card style={styles.previewCard}>
          <View style={styles.previewToolbar}>
            <Pill
              label={`Page ${currentPage} / ${totalPages}`}
              bg={theme.colors.surfaceElevated}
              color={theme.colors.text}
              icon="file-text"
            />
            <View style={styles.zoomRow}>
              <TouchableOpacity
                onPress={() => setZoom(z => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                style={[styles.zoomBtn, { backgroundColor: theme.colors.inputBg }]}>
                <Icon name="zoom-out" size={16} color={theme.colors.text} />
              </TouchableOpacity>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                {Math.round(zoom * 100)}%
              </Text>
              <TouchableOpacity
                onPress={() => setZoom(z => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                style={[styles.zoomBtn, { backgroundColor: theme.colors.inputBg }]}>
                <Icon name="zoom-in" size={16} color={theme.colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityLabel="Open full screen reader"
                onPress={() => setIsFullScreen(true)}
                style={[styles.zoomBtn, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name="maximize" size={15} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <View
            style={[
              styles.pageStage,
              {
                backgroundColor: theme.isDark ? '#12121A' : '#FFFFFF',
                borderColor: theme.colors.border,
              },
            ]}>
            {renderedPdfUri ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Image
                  source={{ uri: renderedPdfUri }}
                  resizeMode="contain"
                  style={{
                    width: 290 * zoom,
                    height: 360 * zoom,
                    borderRadius: 8,
                  }}
                />
              </ScrollView>
            ) : (
              <ScrollView nestedScrollEnabled style={{ maxHeight: 240 }}>
                <Text
                  style={[
                    styles.pageTitle,
                    { color: theme.colors.primary, fontSize: Math.round(14 * zoom) },
                  ]}>
                  {currentSection.split('\n')[0]}
                </Text>
                <Text
                  style={[
                    styles.pageBody,
                    {
                      color: theme.colors.text,
                      fontSize: Math.round(13 * zoom),
                      lineHeight: Math.round(20 * zoom),
                    },
                  ]}>
                  {currentSection.split('\n').slice(1).join('\n') || note.description}
                </Text>
              </ScrollView>
            )}
          </View>

          <View style={styles.pagerRow}>
            <TouchableOpacity
              disabled={currentPage <= 1}
              onPress={() => setCurrentPage(p => Math.max(1, p - 1))}
              style={[styles.pagerBtn, { opacity: currentPage <= 1 ? 0.4 : 1 }]}>
              <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                ‹ Prev
              </Text>
            </TouchableOpacity>
            <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
              {note.isDownloaded ? 'Offline PDF Ready' : 'Interactive Study Preview'}
            </Text>
            <TouchableOpacity
              disabled={currentPage >= totalPages}
              onPress={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              style={[styles.pagerBtn, { opacity: currentPage >= totalPages ? 0.4 : 1 }]}>
              <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                Next ›
              </Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Title & Tags */}
        <Text style={[styles.title, { color: theme.colors.text }]}>{note.title}</Text>
        <View style={styles.tagRow}>
          <Pill label={note.subjectName} />
          <Pill
            label={note.semesterName}
            bg={theme.colors.inputBg}
            color={theme.colors.textSecondary}
          />
          <Pill
            label={note.format}
            bg={theme.colors.inputBg}
            color={theme.colors.textSecondary}
          />
          {note.verifiedBy && (
            <Pill
              label={note.verifiedBy}
              bg={theme.colors.successSoft}
              color={theme.colors.success}
              icon="check-circle"
            />
          )}
        </View>

        <Text style={[styles.desc, { color: theme.colors.textSecondary }]}>{note.description}</Text>

        {/* Verified Audit Banner */}
        <Card style={styles.verifyCard}>
          <View style={[styles.verifyIcon, { backgroundColor: theme.colors.successSoft }]}>
            <Icon name="shield" size={20} color={theme.colors.success} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.verifyTitle, { color: theme.colors.text }]}>
              Verified by Department
            </Text>
            <Text style={[styles.verifySub, { color: theme.colors.textSecondary }]}>
              Audited for syllabus accuracy • {note.pageCount} pages
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleUpvote}
            style={[
              styles.confirmBtn,
              {
                backgroundColor: note.userUpvoted
                  ? theme.colors.primary
                  : theme.colors.primarySoft,
              },
            ]}>
            <Icon
              name="thumbs-up"
              size={14}
              color={note.userUpvoted ? theme.colors.onPrimary : theme.colors.primary}
            />
            <Text
              style={{
                color: note.userUpvoted ? theme.colors.onPrimary : theme.colors.primary,
                fontSize: 12,
                fontWeight: '700',
              }}>
              {note.userUpvoted ? 'Upvoted' : 'Upvote'}
            </Text>
          </TouchableOpacity>
        </Card>

        {/* Author Row -> Tap to open Author Profile */}
        <Card
          onPress={() => navigation.navigate('AuthorProfile', { authorId: note.authorId })}
          style={styles.authorCard}>
          <Avatar
            initials={note.authorAvatarInitials}
            color={note.authorAvatarColor}
            size={44}
          />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={[styles.authorName, { color: theme.colors.text }]}>
                {note.authorName}
              </Text>
              {note.authorVerified && (
                <Icon name="check-circle" size={14} color={theme.colors.success} />
              )}
            </View>
            <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
              {note.authorUniversity} • Tap to view contributor profile
            </Text>
          </View>
          {note.authorId !== user?.id && (
            <TouchableOpacity
              onPress={handleToggleFollow}
              style={[
                styles.followBtn,
                {
                  backgroundColor: isFollowingAuthor
                    ? theme.colors.primarySoft
                    : theme.colors.primary,
                },
              ]}>
              <Text
                style={{
                  color: isFollowingAuthor ? theme.colors.primary : theme.colors.onPrimary,
                  fontSize: 12,
                  fontWeight: '700',
                }}>
                {isFollowingAuthor ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
          )}
        </Card>

        {/* 3-Column Metrics */}
        <View style={styles.statsGrid}>
          <Card onPress={handleUpvote} style={styles.statBox}>
            <Icon name="thumbs-up" size={16} color={theme.colors.primary} />
            <Text style={[styles.statVal, { color: theme.colors.text }]}>
              {formatCount(note.upvotesCount)}
            </Text>
            <Text style={[styles.statLbl, { color: theme.colors.textMuted }]}>Upvotes</Text>
          </Card>
          <Card onPress={() => setShowRateModal(true)} style={styles.statBox}>
            <Icon name="star" size={16} color={theme.colors.warning} />
            <Text style={[styles.statVal, { color: theme.colors.text }]}>{note.ratingAvg}</Text>
            <Text style={[styles.statLbl, { color: theme.colors.textMuted }]}>
              {note.ratingCount} ratings • Rate
            </Text>
          </Card>
          <Card style={styles.statBox}>
            <Icon name="download" size={16} color={theme.colors.success} />
            <Text style={[styles.statVal, { color: theme.colors.text }]}>
              {formatCount(note.downloadsCount)}
            </Text>
            <Text style={[styles.statLbl, { color: theme.colors.textMuted }]}>Downloads</Text>
          </Card>
        </View>

        {/* AI Study Copilot Quick Launch */}
        <Card style={styles.aiCard}>
          <View style={styles.aiHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="sparkles" size={16} color={theme.colors.primary} />
              <Text style={[styles.aiLabel, { color: theme.colors.text }]}>AI STUDY COPILOT</Text>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('AICopilotHub', { noteId: note.id })}>
              <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '700' }}>
                Open Hub →
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.aiBtnRow}>
            <TouchableOpacity
              onPress={() => navigation.navigate('AIFlashcards', { noteId: note.id })}
              style={[styles.aiAction, { backgroundColor: theme.colors.primarySoft }]}>
              <Icon name="layers" size={16} color={theme.colors.primary} />
              <Text style={[styles.aiActionText, { color: theme.colors.primary }]}>
                Generate Flashcards
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('AIQuizSimplifier', { noteId: note.id, initialTab: 'quiz' })
              }
              style={[styles.aiAction, { backgroundColor: theme.colors.warningSoft }]}>
              <Icon name="zap" size={16} color={theme.colors.warning} />
              <Text style={[styles.aiActionText, { color: theme.colors.warning }]}>
                Quick Quiz
              </Text>
            </TouchableOpacity>
          </View>
        </Card>
      </ScrollView>

      {/* Sticky Bottom Bar */}
      <View
        style={[
          styles.bottomBar,
          { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border },
        ]}>
        <TouchableOpacity
          onPress={handleToggleBookmark}
          style={[
            styles.bookmarkSq,
            { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
          ]}>
          <Icon
            name={note.isBookmarked ? 'bookmark-filled' : 'bookmark'}
            size={20}
            color={note.isBookmarked ? theme.colors.primary : theme.colors.text}
          />
        </TouchableOpacity>
        <PrimaryButton
          title={
            note.isDownloaded
              ? 'Available Offline ✓ (Re-sync)'
              : `Download PDF (${formatBytes(note.fileSizeBytes)})`
          }
          icon="download"
          loading={downloading}
          onPress={handleDownload}
          style={{ flex: 1 }}
        />
      </View>

      {/* Full-Screen Note Reader Modal */}
      <Modal
        visible={isFullScreen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIsFullScreen(false)}>
        <SafeAreaView style={[styles.fullScreenWrap, { backgroundColor: theme.colors.bg }]}>
          <View
            style={[
              styles.fullScreenHeader,
              { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border },
            ]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fullScreenTitle, { color: theme.colors.text }]} numberOfLines={1}>
                {note.title}
              </Text>
              <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                Page {currentPage} of {totalPages} • {Math.round(zoom * 100)}%
              </Text>
            </View>
            <View style={styles.zoomRow}>
              <TouchableOpacity
                onPress={() => setZoom(z => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                style={[styles.zoomBtn, { backgroundColor: theme.colors.inputBg }]}>
                <Icon name="zoom-out" size={16} color={theme.colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setZoom(z => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                style={[styles.zoomBtn, { backgroundColor: theme.colors.inputBg }]}>
                <Icon name="zoom-in" size={16} color={theme.colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityLabel="Exit full screen"
                onPress={() => setIsFullScreen(false)}
                style={[styles.exitFullBtn, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name="minimize" size={15} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '700' }}>
                  Exit
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.fullScreenBody}>
            {renderedPdfUri ? (
              <ScrollView
                contentContainerStyle={styles.fullScreenImgScroll}
                showsVerticalScrollIndicator={false}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Image
                    source={{ uri: renderedPdfUri }}
                    resizeMode="contain"
                    style={{
                      width: 340 * zoom,
                      height: 520 * zoom,
                      borderRadius: 10,
                    }}
                  />
                </ScrollView>
              </ScrollView>
            ) : (
              <ScrollView
                contentContainerStyle={styles.fullScreenTextScroll}
                showsVerticalScrollIndicator={false}>
                <Text
                  style={[
                    styles.pageTitle,
                    { color: theme.colors.primary, fontSize: Math.round(18 * zoom), marginBottom: 12 },
                  ]}>
                  {currentSection.split('\n')[0]}
                </Text>
                <Text
                  style={[
                    styles.pageBody,
                    {
                      color: theme.colors.text,
                      fontSize: Math.round(15 * zoom),
                      lineHeight: Math.round(24 * zoom),
                    },
                  ]}>
                  {currentSection.split('\n').slice(1).join('\n') || note.description}
                </Text>
              </ScrollView>
            )}
          </View>

          <View
            style={[
              styles.fullScreenFooter,
              { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border },
            ]}>
            <TouchableOpacity
              disabled={currentPage <= 1}
              onPress={() => setCurrentPage(p => Math.max(1, p - 1))}
              style={[
                styles.fullPagerBtn,
                { backgroundColor: theme.colors.inputBg, opacity: currentPage <= 1 ? 0.4 : 1 },
              ]}>
              <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                ‹ Previous Page
              </Text>
            </TouchableOpacity>
            <Text style={{ color: theme.colors.textSecondary, fontWeight: '700', fontSize: 12 }}>
              {currentPage} / {totalPages}
            </Text>
            <TouchableOpacity
              disabled={currentPage >= totalPages}
              onPress={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              style={[
                styles.fullPagerBtn,
                { backgroundColor: theme.colors.inputBg, opacity: currentPage >= totalPages ? 0.4 : 1 },
              ]}>
              <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                Next Page ›
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Share to User Modal */}
      <Modal
        visible={showShareModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowShareModal(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowShareModal(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <View style={styles.shareModalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text, textAlign: 'left' }]}>
                Share Note
              </Text>
              <TouchableOpacity onPress={() => setShowShareModal(false)}>
                <Icon name="x" size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.shareSearchBox,
                { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
              ]}>
              <Icon name="search" size={16} color={theme.colors.primary} />
              <TextInput
                value={userSearchQuery}
                onChangeText={setUserSearchQuery}
                placeholder="Search user by name..."
                placeholderTextColor={theme.colors.textMuted}
                style={{ flex: 1, color: theme.colors.text, fontSize: 14, paddingVertical: 8 }}
              />
              {userSearchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setUserSearchQuery('')}>
                  <Icon name="x" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={{ maxHeight: 240 }} showsVerticalScrollIndicator={false}>
              {searchingUsers ? (
                <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                </View>
              ) : matchingUsers.length === 0 ? (
                <Text
                  style={{
                    color: theme.colors.textMuted,
                    fontSize: 13,
                    textAlign: 'center',
                    paddingVertical: 18,
                  }}>
                  No users found matching "{userSearchQuery}"
                </Text>
              ) : (
                matchingUsers.map(person => {
                  const alreadySent = sentUserIds.includes(person.id);
                  const isSending = sendingToUserId === person.id;
                  return (
                    <View
                      key={person.id}
                      style={[styles.shareUserRow, { borderBottomColor: theme.colors.borderSubtle }]}>
                      <Avatar
                        uri={person.avatarUri}
                        initials={person.avatarInitials}
                        color={person.avatarColor}
                        size={36}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{ color: theme.colors.text, fontSize: 14, fontWeight: '700' }}
                          numberOfLines={1}>
                          {person.fullName}
                        </Text>
                        <Text
                          style={{ color: theme.colors.textMuted, fontSize: 11 }}
                          numberOfLines={1}>
                          {person.department || person.university || person.handle}
                        </Text>
                      </View>
                      <TouchableOpacity
                        disabled={alreadySent || isSending}
                        onPress={() => handleSendToUser(person)}
                        style={[
                          styles.sendUserBtn,
                          {
                            backgroundColor: alreadySent
                              ? theme.colors.successSoft
                              : theme.colors.primary,
                          },
                        ]}>
                        {isSending ? (
                          <ActivityIndicator size="small" color={theme.colors.onPrimary} />
                        ) : (
                          <Text
                            style={{
                              color: alreadySent
                                ? theme.colors.success
                                : theme.colors.onPrimary,
                              fontSize: 12,
                              fontWeight: '700',
                            }}>
                            {alreadySent ? 'Sent ✓' : 'Send'}
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </ScrollView>

            <TouchableOpacity
              onPress={handleShareExternalLink}
              style={[
                styles.externalShareBtn,
                { backgroundColor: theme.colors.primarySoft },
              ]}>
              <Icon name="share" size={15} color={theme.colors.primary} />
              <Text style={{ color: theme.colors.primary, fontSize: 13, fontWeight: '700' }}>
                Share via External Link (WhatsApp, Teams...)
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Rating Modal */}
      <Modal
        visible={showRateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRateModal(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowRateModal(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>Rate this Note</Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
              Help peers discover high-clarity study material
            </Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map(st => (
                <TouchableOpacity key={st} onPress={() => setSelectedStars(st)}>
                  <Icon
                    name="star"
                    size={34}
                    color={st <= selectedStars ? theme.colors.warning : theme.colors.border}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <PrimaryButton title={`Submit ${selectedStars}-Star Rating`} onPress={handleSubmitRating} />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerAction: { padding: 6 },
  scroll: { padding: Spacing.lg, paddingBottom: 110, gap: 14 },
  previewCard: { padding: 12, gap: 10 },
  previewToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  zoomRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  zoomBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageStage: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 14,
    minHeight: 190,
  },
  pageTitle: { fontWeight: '800', marginBottom: 8 },
  pageBody: { fontWeight: '400' },
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  pagerBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  title: { fontSize: 21, fontWeight: '800', lineHeight: 28 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  desc: { fontSize: 14, lineHeight: 21 },
  verifyCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  verifyIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyTitle: { fontSize: 14, fontWeight: '700' },
  verifySub: { fontSize: 12, marginTop: 2 },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  authorCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  authorName: { fontSize: 15, fontWeight: '700' },
  followBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  statsGrid: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14, paddingHorizontal: 6 },
  statVal: { fontSize: 17, fontWeight: '800' },
  statLbl: { fontSize: 11, textAlign: 'center' },
  aiCard: { gap: 12 },
  aiHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  aiLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  aiBtnRow: { flexDirection: 'row', gap: 10 },
  aiAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  aiActionText: { fontSize: 12, fontWeight: '700' },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  bookmarkSq: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: Spacing.xl },
  modalBox: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.xl, gap: 14 },
  modalTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  shareModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shareSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  shareUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  sendUserBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    minWidth: 64,
    alignItems: 'center',
  },
  externalShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: Radius.pill,
    marginTop: 4,
  },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingVertical: 8 },
  fullScreenWrap: { flex: 1 },
  fullScreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  fullScreenTitle: { fontSize: 15, fontWeight: '800' },
  exitFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  fullScreenBody: { flex: 1 },
  fullScreenImgScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  fullScreenTextScroll: {
    padding: Spacing.xl,
    paddingBottom: 40,
  },
  fullScreenFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  fullPagerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
});
