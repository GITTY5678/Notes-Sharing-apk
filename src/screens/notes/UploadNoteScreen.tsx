import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
  Card,
  formatBytes,
  Pill,
  PrimaryButton,
  ScreenHeader,
  TextField,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { NoteNestNative } from '../../native/NoteNestNative';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { NoteFormat, NoteVisibility, Semester, Subject } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'UploadNote'>;

const VISIBILITY_OPTIONS: Array<{
  key: NoteVisibility;
  title: string;
  sub: string;
}> = [
  { key: 'private', title: 'Private', sub: 'Only visible to you' },
  { key: 'study_group', title: 'Study Group', sub: 'Shared members' },
  { key: 'class', title: 'Class', sub: 'Dept & Section' },
  { key: 'public', title: 'Public', sub: 'All nest scholars' },
];

export const UploadNoteScreen: React.FC<Props> = ({ route, navigation }) => {
  const editNoteId = route.params?.editNoteId;
  const isEditing = Boolean(editNoteId);
  const theme = useTheme();
  const { user, bumpDataVersion, refreshUser } = useApp();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);

  const [fileName, setFileName] = useState('');
  const [filePath, setFilePath] = useState('');
  const [mimeType, setMimeType] = useState('application/pdf');
  const [fileSize, setFileSize] = useState(0);
  const [pageCount, setPageCount] = useState(1);

  const [title, setTitle] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedSemesterId, setSelectedSemesterId] = useState('');
  const [showSubDropdown, setShowSubDropdown] = useState(false);
  const [showSemDropdown, setShowSemDropdown] = useState(false);

  const [tags, setTags] = useState<string[]>(['Exam Ready']);
  const [tagInput, setTagInput] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<NoteVisibility>('public');

  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  // Inline create-subject modal if user needs a new subject
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [creatingSubject, setCreatingSubject] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [subs, sems] = await Promise.all([
          Repository.getSubjects(),
          Repository.getSemesters(),
        ]);
        if (!active) return;
        setSubjects(subs);
        setSemesters(sems);

        if (editNoteId && user) {
          const existing = await Repository.getNoteById(editNoteId, user.id);
          if (!active) return;
          if (existing) {
            setTitle(existing.title);
            setDescription(existing.description);
            setSelectedSubjectId(existing.subjectId || subs[0]?.id || '');
            setSelectedSemesterId(existing.semesterId || sems[0]?.id || '');
            setTags(existing.tags);
            setVisibility(existing.visibility);
            setFileName(existing.fileName);
            setFilePath(existing.filePath ?? '');
            setMimeType(existing.mimeType);
            setFileSize(existing.fileSizeBytes);
            setPageCount(existing.pageCount);
            return;
          }
        }

        if (subs.length > 0) {
          setSelectedSubjectId(prev => (subs.some(s => s.id === prev) ? prev : subs[0].id));
        }
        if (sems.length > 0) {
          setSelectedSemesterId(prev => (sems.some(s => s.id === prev) ? prev : sems[0].id));
        }
      } catch (e: unknown) {
        if (active) {
          setError(e instanceof Error ? e.message : 'Unable to load subjects and semesters.');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [editNoteId, user]);

  const handlePickFile = async (types: string[]) => {
    setError('');
    try {
      const res = await NoteNestNative.pickDocument(types);
      if (res.cancelled) return;
      if (res.localPath && res.fileName) {
        setFilePath(res.localPath);
        setFileName(res.fileName);
        setMimeType(res.mimeType ?? 'application/pdf');
        setFileSize(res.fileSize ?? 0);
        setPageCount(res.pageCount ?? 1);
        if (!title.trim()) {
          const cleanTitle = res.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          setTitle(cleanTitle);
        }
      }
    } catch (e: unknown) {
      Alert.alert('File Selection Error', e instanceof Error ? e.message : 'Unable to pick file.');
    }
  };

  const handleAddTag = () => {
    const clean = tagInput.trim();
    if (!clean || tags.length >= 5 || tags.includes(clean)) return;
    setTags(prev => [...prev, clean]);
    setTagInput('');
  };

  const handleRemoveTag = (t: string) => {
    setTags(prev => prev.filter(item => item !== t));
  };

  const handleCreateSubject = async () => {
    const name = newSubName.trim();
    if (!name) return;
    setCreatingSubject(true);
    try {
      const created = await Repository.addCustomSubject(
        name,
        newSubCode.trim() || name.slice(0, 4).toUpperCase(),
        user?.department ?? 'General'
      );
      setSubjects(prev => (prev.some(s => s.id === created.id) ? prev : [...prev, created]));
      setSelectedSubjectId(created.id);
      setError('');
      setNewSubName('');
      setNewSubCode('');
      setShowAddSubjectModal(false);
      setShowSubDropdown(false);
    } catch (e: unknown) {
      Alert.alert('Subject Error', e instanceof Error ? e.message : 'Could not create subject.');
    } finally {
      setCreatingSubject(false);
    }
  };

  const handlePublish = async () => {
    setError('');
    if (!user) {
      setError('Please sign in to publish notes.');
      return;
    }
    if (!isEditing && !filePath) {
      setError('Please select a PDF or image file from your device first.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Please enter a descriptive document title (at least 3 characters).');
      return;
    }
    if (description.trim().length < 8) {
      setError('Please enter a short description of what these notes cover.');
      return;
    }

    const sub = subjects.find(s => s.id === selectedSubjectId) ?? subjects[0];
    const sem = semesters.find(s => s.id === selectedSemesterId) ?? semesters[0];
    if (!sub) {
      setError('Please select or add a subject before publishing.');
      return;
    }
    if (!sem) {
      setError('Please select a semester before publishing.');
      return;
    }

    // Automatically include any pending typed tag text (e.g. "Maths") if user didn't tap "+ Add"
    const pendingTag = tagInput.trim();
    const finalTags =
      pendingTag && tags.length < 5 && !tags.includes(pendingTag)
        ? [...tags, pendingTag]
        : tags;
    if (pendingTag) {
      setTags(finalTags);
      setTagInput('');
    }

    setPublishing(true);
    try {
      if (isEditing && editNoteId) {
        await Repository.updateNoteMetadata(editNoteId, {
          title,
          description,
          subjectId: sub.id,
          subjectName: sub.name,
          subjectCode: sub.code,
          semesterId: sem.id,
          semesterName: sem.name,
          tags: finalTags,
          visibility,
        });
        bumpDataVersion();
        Alert.alert('Note Updated', 'Your note metadata has been updated.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        const lowerName = fileName.toLowerCase();
        const format: NoteFormat = mimeType.startsWith('image/')
          ? 'Image'
          : mimeType.includes('pdf') || lowerName.endsWith('.pdf')
            ? 'PDF'
            : mimeType.startsWith('text/') || lowerName.endsWith('.txt')
              ? 'TXT'
              : 'DOC';
        await Repository.createNote({
          authorId: user.id,
          title,
          description,
          subjectId: sub.id,
          subjectName: sub.name,
          subjectCode: sub.code,
          semesterId: sem.id,
          semesterName: sem.name,
          tags: finalTags,
          format,
          fileName,
          filePath,
          mimeType,
          fileSizeBytes: fileSize,
          pageCount,
          visibility,
        });
        await refreshUser();
        bumpDataVersion();
        Alert.alert(
          'Notes Published!',
          'Your study material has been published and added to My Uploads.',
          [{ text: 'View My Uploads', onPress: () => navigation.replace('MyUploads') }]
        );
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to publish note.');
    } finally {
      setPublishing(false);
    }
  };

  const selectedSub = subjects.find(s => s.id === selectedSubjectId);
  const selectedSem = semesters.find(s => s.id === selectedSemesterId);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader
        title={isEditing ? 'Edit Note' : 'Upload Note'}
        onBack={() => navigation.goBack()}
        rightElement={
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={{ color: theme.colors.textSecondary, fontWeight: '700', fontSize: 13 }}>
              Cancel
            </Text>
          </TouchableOpacity>
        }
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Text style={[styles.vaultBadge, { color: theme.colors.primary }]}>
            ● LATE-NIGHT KNOWLEDGE VAULT
          </Text>

          {/* File Picker Dropzone */}
          {!isEditing && (
            <Card style={styles.dropzone}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() =>
                  handlePickFile([
                    'application/pdf',
                    'text/plain',
                    'application/msword',
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    'image/png',
                    'image/jpeg',
                    'image/webp',
                  ])
                }
                style={styles.dropInner}>
                <View style={[styles.uploadCircle, { backgroundColor: theme.colors.primarySoft }]}>
                  <Icon name="upload" size={26} color={theme.colors.primary} />
                </View>
                <Text style={[styles.dropTitle, { color: theme.colors.text }]}>
                  Tap to upload PDF, Word, or TXT
                </Text>
                <Text style={[styles.dropSub, { color: theme.colors.textMuted }]}>
                  Supports PDF, Word (.doc/.docx), TXT, PNG, JPG up to 50MB
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handlePickFile(['image/png', 'image/jpeg', 'image/webp'])}
                style={[
                  styles.scanBtn,
                  { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
                ]}>
                <Icon name="camera" size={16} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.text, fontWeight: '600', fontSize: 13 }}>
                  Select handwritten page image
                </Text>
              </TouchableOpacity>
            </Card>
          )}

          {/* Selected File Card */}
          {fileName ? (
            <Card style={styles.fileCard}>
              <View style={styles.fileRow}>
                <View style={[styles.fileBadge, { backgroundColor: theme.colors.primarySoft }]}>
                  <Icon name="file-text" size={20} color={theme.colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fileName, { color: theme.colors.text }]} numberOfLines={1}>
                    {fileName}
                  </Text>
                  <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginTop: 2 }}>
                    {formatBytes(fileSize)} • {pageCount} {pageCount === 1 ? 'Page' : 'Pages'} •{' '}
                    {mimeType.includes('pdf') || fileName.toLowerCase().endsWith('.pdf')
                      ? 'PDF'
                      : mimeType.startsWith('text/') || fileName.toLowerCase().endsWith('.txt')
                        ? 'TXT'
                        : mimeType.includes('word') || /\.docx?$/i.test(fileName)
                          ? 'Word'
                          : 'Image'}
                  </Text>
                </View>
                <Icon name="check-circle" size={20} color={theme.colors.success} />
              </View>
              <View style={[styles.progressTrack, { backgroundColor: theme.colors.border }]}>
                <View style={[styles.progressFill, { backgroundColor: theme.colors.primary }]} />
              </View>
            </Card>
          ) : null}

          {/* Metadata Form */}
          <TextField
            label="DOCUMENT TITLE"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Thermodynamics Unit 3: Complete Notes"
          />

          {/* Subject Picker */}
          <Text style={[styles.label, { color: theme.colors.text }]}>SUBJECT & DEPARTMENT</Text>
          <TouchableOpacity
            onPress={() => setShowSubDropdown(v => !v)}
            style={[
              styles.pickerBtn,
              { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
            ]}>
            <Icon name="book" size={17} color={theme.colors.primary} />
            <Text style={{ flex: 1, color: theme.colors.text, fontSize: 14 }}>
              {selectedSub ? `${selectedSub.name} (${selectedSub.code})` : 'Select Subject'}
            </Text>
            <Icon name="chevron-down" size={17} color={theme.colors.textMuted} />
          </TouchableOpacity>
          {showSubDropdown && (
            <View
              style={[
                styles.dropdown,
                { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
              ]}>
              {subjects.map(s => (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => {
                    setSelectedSubjectId(s.id);
                    setError('');
                    setShowSubDropdown(false);
                  }}
                  style={[
                    styles.dropItem,
                    s.id === selectedSubjectId && { backgroundColor: theme.colors.primarySoft },
                  ]}>
                  <Text
                    style={{
                      color: s.id === selectedSubjectId ? theme.colors.primary : theme.colors.text,
                      fontWeight: s.id === selectedSubjectId ? '700' : '500',
                    }}>
                    {s.name} ({s.code})
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                onPress={() => {
                  setShowSubDropdown(false);
                  setShowAddSubjectModal(true);
                }}
                style={[
                  styles.dropItem,
                  {
                    borderTopWidth: subjects.length > 0 ? 1 : 0,
                    borderTopColor: theme.colors.borderSubtle,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  },
                ]}>
                <Icon name="plus" size={14} color={theme.colors.primary} />
                <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                  Add New Subject
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Semester Picker */}
          <Text style={[styles.label, { color: theme.colors.text }]}>ACADEMIC TERM</Text>
          <TouchableOpacity
            onPress={() => setShowSemDropdown(v => !v)}
            style={[
              styles.pickerBtn,
              { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
            ]}>
            <Icon name="clock" size={17} color={theme.colors.primary} />
            <Text style={{ flex: 1, color: theme.colors.text, fontSize: 14 }}>
              {selectedSem?.name ?? 'Select Semester'}
            </Text>
            <Icon name="chevron-down" size={17} color={theme.colors.textMuted} />
          </TouchableOpacity>
          {showSemDropdown && (
            <View
              style={[
                styles.dropdown,
                { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
              ]}>
              {semesters.map(sem => (
                <TouchableOpacity
                  key={sem.id}
                  onPress={() => {
                    setSelectedSemesterId(sem.id);
                    setError('');
                    setShowSemDropdown(false);
                  }}
                  style={[
                    styles.dropItem,
                    sem.id === selectedSemesterId && { backgroundColor: theme.colors.primarySoft },
                  ]}>
                  <Text
                    style={{
                      color:
                        sem.id === selectedSemesterId ? theme.colors.primary : theme.colors.text,
                      fontWeight: sem.id === selectedSemesterId ? '700' : '500',
                    }}>
                    {sem.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Topic Tags */}
          <View style={styles.tagHeader}>
            <Text style={[styles.label, { color: theme.colors.text, marginBottom: 0 }]}>
              TOPIC TAGS
            </Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
              {tags.length} / 5 tags
            </Text>
          </View>
          <View style={styles.tagsWrap}>
            {tags.map(t => (
              <TouchableOpacity
                key={t}
                onPress={() => handleRemoveTag(t)}
                style={[styles.tagChip, { backgroundColor: theme.colors.primarySoft }]}>
                <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '700' }}>
                  {t} ×
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {tags.length < 5 && (
            <View style={styles.addTagRow}>
              <TextInput
                value={tagInput}
                onChangeText={setTagInput}
                placeholder="Add topic tag"
                placeholderTextColor={theme.colors.textMuted}
                onSubmitEditing={handleAddTag}
                style={[
                  styles.tagInput,
                  {
                    backgroundColor: theme.colors.inputBg,
                    borderColor: theme.colors.border,
                    color: theme.colors.text,
                  },
                ]}
              />
              <TouchableOpacity
                onPress={handleAddTag}
                style={[styles.addTagBtn, { backgroundColor: theme.colors.primarySoft }]}>
                <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                  + Add
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Description */}
          <View style={styles.tagHeader}>
            <Text style={[styles.label, { color: theme.colors.text, marginBottom: 0 }]}>
              SHORT DESCRIPTION
            </Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
              {description.length} / 300
            </Text>
          </View>
          <TextInput
            value={description}
            onChangeText={t => setDescription(t.slice(0, 300))}
            multiline
            numberOfLines={4}
            placeholder="Summarize key formulas, topics, and solved questions included..."
            placeholderTextColor={theme.colors.textMuted}
            style={[
              styles.textArea,
              {
                backgroundColor: theme.colors.inputBg,
                borderColor: theme.colors.border,
                color: theme.colors.text,
              },
            ]}
          />

          {/* Sharing Visibility 2x2 Grid */}
          <Text style={[styles.label, { color: theme.colors.text }]}>SHARING VISIBILITY</Text>
          <View style={styles.visGrid}>
            {VISIBILITY_OPTIONS.map(opt => {
              const active = visibility === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => setVisibility(opt.key)}
                  style={[
                    styles.visCard,
                    {
                      backgroundColor: active ? theme.colors.primarySoft : theme.colors.surface,
                      borderColor: active ? theme.colors.primary : theme.colors.border,
                    },
                  ]}>
                  <Text
                    style={{
                      color: active ? theme.colors.primary : theme.colors.text,
                      fontWeight: '700',
                      fontSize: 13,
                    }}>
                    {opt.title} {active ? '●' : ''}
                  </Text>
                  <Text style={{ color: theme.colors.textMuted, fontSize: 11, marginTop: 2 }}>
                    {opt.sub}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Karma Callout */}
          <View style={[styles.karmaBanner, { backgroundColor: theme.colors.warningSoft }]}>
            <Icon name="award" size={18} color={theme.colors.warning} />
            <Text style={{ color: theme.colors.text, fontSize: 12, flex: 1, lineHeight: 17 }}>
              Publishing verified notes grants you{' '}
              <Text style={{ fontWeight: '800', color: theme.colors.warning }}>+50 Nest Karma</Text>{' '}
              & unlocks peer-review badges.
            </Text>
          </View>

          {error ? (
            <View style={[styles.errBox, { backgroundColor: theme.colors.dangerSoft }]}>
              <Text style={{ color: theme.colors.danger, fontSize: 12, fontWeight: '600' }}>
                {error}
              </Text>
            </View>
          ) : null}

          <PrimaryButton
            title={isEditing ? 'Save Changes' : 'Publish Notes'}
            icon="sparkles"
            iconRight="arrow-right"
            loading={publishing}
            onPress={handlePublish}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Inline Add Subject Modal */}
      <Modal
        visible={showAddSubjectModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddSubjectModal(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowAddSubjectModal(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Add New Subject
            </Text>
            <TextField
              label="Subject Name"
              value={newSubName}
              onChangeText={setNewSubName}
              placeholder="e.g. Mathematics"
            />
            <TextField
              label="Course Code"
              value={newSubCode}
              onChangeText={setNewSubCode}
              placeholder="e.g. MA101"
            />
            <PrimaryButton
              title="Save Subject"
              loading={creatingSubject}
              onPress={handleCreateSubject}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: 44, gap: 12 },
  vaultBadge: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  dropzone: { alignItems: 'center', gap: 14, borderStyle: 'dashed' },
  dropInner: { alignItems: 'center', gap: 8, width: '100%', paddingVertical: 8 },
  uploadCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropTitle: { fontSize: 16, fontWeight: '700' },
  dropSub: { fontSize: 12, textAlign: 'center' },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  fileCard: { gap: 10, padding: 14 },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fileBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileName: { fontSize: 14, fontWeight: '700' },
  progressTrack: { height: 5, borderRadius: 3, overflow: 'hidden' },
  progressFill: { width: '100%', height: '100%' },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, marginBottom: 4 },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  dropdown: {
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dropItem: { paddingHorizontal: 14, paddingVertical: 11 },
  tagHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.pill },
  addTagRow: { flexDirection: 'row', gap: 8 },
  tagInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  addTagBtn: {
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textArea: {
    minHeight: 96,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  visGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  visCard: {
    width: '48%',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  karmaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radius.md,
  },
  errBox: { padding: 10, borderRadius: Radius.md },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: Spacing.xl },
  modalBox: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.xl },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
});
