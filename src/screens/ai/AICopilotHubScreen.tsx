import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { Card, Pill, PrimaryButton, ScreenHeader } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { AiChatMessage, Note } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'AICopilotHub'>;

export const AICopilotHubScreen: React.FC<Props> = ({ route, navigation }) => {
  const theme = useTheme();
  const { user, preferences } = useApp();

  const [notes, setNotes] = useState<Note[]>([]);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [showNotePicker, setShowNotePicker] = useState(false);
  const [showCheatSheet, setShowCheatSheet] = useState(false);

  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [thinking, setThinking] = useState(false);

  const loadNotes = useCallback(async () => {
    const uid = user?.id ?? '';
    const all = uid ? await Repository.getNotes(uid) : [];
    setNotes(all);
    const chosen =
      (route.params?.noteId ? all.find(n => n.id === route.params?.noteId) : null) ??
      all[0] ??
      null;
    setActiveNote(chosen);
    if (chosen) {
      setMessages([
        {
          id: 'welcome',
          role: 'assistant',
          text: `Loaded "${chosen.title}" (${chosen.pageCount} pages). Ask anything grounded in these notes or launch Flashcards, Practice Quiz, or ELI5 Simplifier above.`,
          citation: preferences.aiApiKey
            ? `Live API • ${chosen.subjectCode}`
            : `Local Study Engine • ${chosen.subjectCode}`,
          timestamp: 'Just now',
        },
      ]);
    }
  }, [user?.id, route.params?.noteId, preferences.aiApiKey]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const sendPrompt = async (customText?: string) => {
    const q = (customText ?? prompt).trim();
    if (!q || !activeNote || thinking) return;
    setPrompt('');
    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: 'Now',
    };
    setMessages(prev => [...prev, userMsg]);
    setThinking(true);
    try {
      const reply = await Repository.askStudyCopilot(activeNote, q);
      setMessages(prev => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: reply.text,
          formula: reply.formula,
          citation: reply.citation,
          timestamp: 'Now',
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const isLiveApi = Boolean(preferences.aiApiEndpoint && preferences.aiApiKey);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader
        title="AI Study Copilot Hub"
        onBack={() => navigation.goBack()}
        rightElement={
          <Pill
            label={isLiveApi ? 'LIVE API' : 'LOCAL AI'}
            bg={isLiveApi ? theme.colors.successSoft : theme.colors.primarySoft}
            color={isLiveApi ? theme.colors.success : theme.colors.primary}
            icon="sparkles"
          />
        }
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Hero Copilot Card */}
          <Card style={styles.heroCard}>
            <View style={styles.heroTop}>
              <Pill
                label={isLiveApi ? 'LIVE AI ENGINE CONNECTED' : 'LOCAL STUDY ENGINE'}
                bg={theme.colors.warningSoft}
                color={theme.colors.warning}
                icon="zap"
              />
              <Text style={{ color: theme.colors.textMuted, fontSize: 11, fontWeight: '600' }}>
                {isLiveApi ? preferences.aiModel : 'Offline Ready'}
              </Text>
            </View>
            <Text style={[styles.heroTitle, { color: theme.colors.text }]}>
              AI Study Copilot
            </Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
              Synthesized comprehension & exam readiness toolkit grounded in your selected note.
            </Text>

            {/* Active Note Selector */}
            <TouchableOpacity
              onPress={() => setShowNotePicker(true)}
              style={[
                styles.notePickerBar,
                { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
              ]}>
              <View style={[styles.noteIcon, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name="book" size={16} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.textMuted, fontSize: 10, fontWeight: '800' }}>
                  ACTIVE STUDY MATERIAL • TAP TO SWITCH
                </Text>
                <Text
                  style={{ color: theme.colors.text, fontSize: 13, fontWeight: '700', marginTop: 2 }}
                  numberOfLines={1}>
                  {activeNote?.title ?? 'Select a note'}
                </Text>
              </View>
              <Icon name="chevron-down" size={18} color={theme.colors.primary} />
            </TouchableOpacity>
          </Card>

          {/* Active Accelerators 2x2 Grid */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Active Accelerators
            </Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>Instant Synthesis</Text>
          </View>

          <View style={styles.accelGrid}>
            <Card
              onPress={() => navigation.navigate('AIFlashcards', { noteId: activeNote?.id })}
              style={styles.accelCard}>
              <Pill label="High Yield" bg={theme.colors.primarySoft} color={theme.colors.primary} />
              <Text style={[styles.accelTitle, { color: theme.colors.text }]}>Flashcards</Text>
              <Text style={[styles.accelSub, { color: theme.colors.textSecondary }]}>
                Active recall deck & spaced repetition
              </Text>
              <Text style={[styles.accelLink, { color: theme.colors.primary }]}>Review deck →</Text>
            </Card>

            <Card
              onPress={() =>
                navigation.navigate('AIQuizSimplifier', {
                  noteId: activeNote?.id,
                  initialTab: 'quiz',
                })
              }
              style={styles.accelCard}>
              <Pill label="Exam Mode" bg={theme.colors.warningSoft} color={theme.colors.warning} />
              <Text style={[styles.accelTitle, { color: theme.colors.text }]}>Practice Quiz</Text>
              <Text style={[styles.accelSub, { color: theme.colors.textSecondary }]}>
                Timed MCQs with tutor explanations
              </Text>
              <Text style={[styles.accelLink, { color: theme.colors.warning }]}>Launch mock →</Text>
            </Card>

            <Card
              onPress={() =>
                navigation.navigate('AIQuizSimplifier', {
                  noteId: activeNote?.id,
                  initialTab: 'simplifier',
                })
              }
              style={styles.accelCard}>
              <Pill label="Quick Read" bg={theme.colors.successSoft} color={theme.colors.success} />
              <Text style={[styles.accelTitle, { color: theme.colors.text }]}>Simplify ELI5</Text>
              <Text style={[styles.accelSub, { color: theme.colors.textSecondary }]}>
                Plain-English analogies & takeaways
              </Text>
              <Text style={[styles.accelLink, { color: theme.colors.success }]}>
                Explain plain →
              </Text>
            </Card>

            <Card onPress={() => setShowCheatSheet(true)} style={styles.accelCard}>
              <Pill label="Summary" bg={theme.colors.inputBg} color={theme.colors.accentPurple} />
              <Text style={[styles.accelTitle, { color: theme.colors.text }]}>Cheat Sheet</Text>
              <Text style={[styles.accelSub, { color: theme.colors.textSecondary }]}>
                Extracted key formulas & exam tips
              </Text>
              <Text style={[styles.accelLink, { color: theme.colors.accentPurple }]}>
                View math →
              </Text>
            </Card>
          </View>

          {/* Copilot Note Assistant */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Copilot Note Assistant
            </Text>
            <Text style={{ color: theme.colors.primary, fontSize: 11, fontWeight: '700' }}>
              ● {isLiveApi ? 'LIVE RAG' : 'LOCAL GROUNDED'}
            </Text>
          </View>

          {/* Quick Prompt Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(activeNote
                ? [
                    `Summarize key exam tips from ${activeNote.title}`,
                    `Explain main concepts in ${activeNote.subjectName}`,
                    `List important definitions in this note`,
                  ]
                : [
                    'Summarize key exam tips from my notes',
                    'List important definitions',
                  ]
              ).map(q => (
                <TouchableOpacity
                  key={q}
                  onPress={() => sendPrompt(q)}
                  style={[
                    styles.quickChip,
                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                  ]}>
                  <Icon name="zap" size={12} color={theme.colors.primary} />
                  <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: '600' }}>
                    {q}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Chat Messages */}
          <View style={{ gap: 10 }}>
            {messages.map(m => (
              <View
                key={m.id}
                style={[
                  styles.msgBubble,
                  m.role === 'user'
                    ? {
                        alignSelf: 'flex-end',
                        backgroundColor: theme.colors.primary,
                      }
                    : {
                        alignSelf: 'stretch',
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                        borderWidth: 1,
                      },
                ]}>
                {m.role === 'assistant' && m.citation && (
                  <View style={styles.msgHeader}>
                    <Icon name="sparkles" size={14} color={theme.colors.primary} />
                    <Text style={{ color: theme.colors.primary, fontSize: 11, fontWeight: '800' }}>
                      Copilot Response • {m.citation}
                    </Text>
                  </View>
                )}
                <Text
                  style={{
                    color: m.role === 'user' ? theme.colors.onPrimary : theme.colors.text,
                    fontSize: 13,
                    lineHeight: 20,
                  }}>
                  {m.text}
                </Text>
                {m.formula && (
                  <View style={[styles.formulaBox, { backgroundColor: theme.colors.primarySoft }]}>
                    <Text
                      style={{
                        color: theme.colors.primary,
                        fontWeight: '800',
                        fontSize: 14,
                        textAlign: 'center',
                      }}>
                      {m.formula}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Bottom Chat Input Bar */}
        <View
          style={[
            styles.inputBar,
            { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border },
          ]}>
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder="Ask Copilot anything about this note..."
            placeholderTextColor={theme.colors.textMuted}
            onSubmitEditing={() => sendPrompt()}
            style={[
              styles.chatInput,
              {
                backgroundColor: theme.colors.inputBg,
                color: theme.colors.text,
              },
            ]}
          />
          <TouchableOpacity
            onPress={() => sendPrompt()}
            disabled={!prompt.trim() || thinking}
            style={[
              styles.sendBtn,
              {
                backgroundColor: theme.colors.primary,
                opacity: !prompt.trim() || thinking ? 0.5 : 1,
              },
            ]}>
            <Icon name="arrow-right" size={18} color={theme.colors.onPrimary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Switch Study Material Modal */}
      <Modal
        visible={showNotePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNotePicker(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowNotePicker(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Choose Study Material
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {notes.map(n => (
                <TouchableOpacity
                  key={n.id}
                  onPress={() => {
                    setActiveNote(n);
                    setShowNotePicker(false);
                  }}
                  style={[
                    styles.pickerItem,
                    activeNote?.id === n.id && { backgroundColor: theme.colors.primarySoft },
                  ]}>
                  <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 13 }}>
                    {n.title}
                  </Text>
                  <Text style={{ color: theme.colors.textMuted, fontSize: 11, marginTop: 2 }}>
                    {n.subjectName} • {n.semesterName} • {n.pageCount} pgs
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Cheat Sheet Modal */}
      <Modal
        visible={showCheatSheet}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCheatSheet(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowCheatSheet(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Cheat Sheet: {activeNote?.subjectCode}
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              <Text style={{ color: theme.colors.text, fontSize: 13, lineHeight: 20 }}>
                {activeNote?.contentBody || activeNote?.description}
              </Text>
            </ScrollView>
            <PrimaryButton
              title="Close"
              onPress={() => setShowCheatSheet(false)}
              style={{ marginTop: 14 }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: 24, gap: 14 },
  heroCard: { gap: 10 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroTitle: { fontSize: 20, fontWeight: '800' },
  notePickerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginTop: 4,
  },
  noteIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  accelGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  accelCard: { width: '48%', gap: 6, padding: 14 },
  accelTitle: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  accelSub: { fontSize: 12, lineHeight: 16 },
  accelLink: { fontSize: 12, fontWeight: '800', marginTop: 4 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  msgBubble: {
    borderRadius: Radius.lg,
    padding: 14,
    maxWidth: '92%',
    gap: 8,
  },
  msgHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  formulaBox: {
    padding: 12,
    borderRadius: Radius.md,
    marginTop: 4,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  chatInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: Spacing.xl },
  modalBox: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.xl },
  modalTitle: { fontSize: 17, fontWeight: '800', marginBottom: 12 },
  pickerItem: { padding: 12, borderRadius: Radius.md, marginBottom: 4 },
});
