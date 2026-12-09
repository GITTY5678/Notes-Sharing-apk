import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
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
  Card,
  EmptyState,
  Pill,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  TextField,
} from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { Flashcard, FlashcardStatus, Note } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'AIFlashcards'>;

export const AIFlashcardsScreen: React.FC<Props> = ({ route, navigation }) => {
  const theme = useTheme();
  const { user } = useApp();

  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Create Flashcard Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [newFormula, setNewFormula] = useState('');

  const loadDeck = useCallback(async (noteId?: string) => {
    const uid = user?.id ?? '';
    const [allNotes, deck] = await Promise.all([
      uid ? Repository.getNotes(uid) : Promise.resolve([]),
      uid ? Repository.getFlashcards(uid, noteId) : Promise.resolve([]),
    ]);
    setNotes(allNotes);
    const chosen = (noteId ? allNotes.find(n => n.id === noteId) : allNotes[0]) ?? null;
    setSelectedNote(chosen);
    if (deck.length > 0) {
      setCards(deck);
    } else {
      const allCards = await Repository.getFlashcards(uid);
      setCards(allCards);
    }
  }, [user?.id]);

  useEffect(() => {
    loadDeck(route.params?.noteId);
  }, [loadDeck, route.params?.noteId]);

  const currentCard = cards[currentIndex] ?? null;
  const masteredCount = cards.filter(c => c.status === 'mastered').length;
  const learningCount = cards.filter(c => c.status === 'learning').length;
  const dueCount = cards.filter(c => c.status === 'due').length;

  const goCard = (nextIdx: number) => {
    setFlipped(false);
    setShowHint(false);
    setCurrentIndex(nextIdx);
  };

  const handleEvaluate = async (status: FlashcardStatus) => {
    if (!currentCard) return;
    await Repository.updateFlashcardStatus(currentCard.id, status);
    setCards(prev =>
      prev.map(c =>
        c.id === currentCard.id ? { ...c, status, reviewCount: c.reviewCount + 1 } : c
      )
    );
    if (currentIndex < cards.length - 1) {
      goCard(currentIndex + 1);
    } else {
      setFlipped(false);
      Alert.alert(
        'Deck Cycle Complete! 🎉',
        `Mastered: ${masteredCount + (status === 'mastered' ? 1 : 0)} • Learning: ${learningCount}`
      );
    }
  };

  const handleToggleCardBookmark = async () => {
    if (!currentCard) return;
    await Repository.toggleFlashcardBookmark(currentCard.id);
    setCards(prev =>
      prev.map(c => (c.id === currentCard.id ? { ...c, isBookmarked: !c.isBookmarked } : c))
    );
  };

  const handleAutoGenerate = async () => {
    if (!user || !selectedNote) return;
    try {
      const created = await Repository.generateFlashcardsFromNote(user.id, selectedNote);
      await loadDeck(selectedNote.id);
      setCurrentIndex(0);
      setFlipped(false);
      Alert.alert(
        'Flashcards Generated',
        `Created ${created.length} source-verified flashcards from "${selectedNote.title}".`
      );
    } catch (e: unknown) {
      Alert.alert(
        'Extraction Notice',
        e instanceof Error ? e.message : 'Unable to extract concepts from this note.'
      );
    }
  };

  const handleCreateCustom = async () => {
    if (!user || !selectedNote) return;
    if (!newQuestion.trim() || !newAnswer.trim()) return;
    await Repository.createFlashcard({
      userId: user.id,
      noteId: selectedNote.id,
      tag: selectedNote.subjectCode || 'CUSTOM',
      question: newQuestion,
      hint: 'Recall the core concept from your study note.',
      answer: newAnswer,
      formula: newFormula,
    });
    setNewQuestion('');
    setNewAnswer('');
    setNewFormula('');
    setShowCreateModal(false);
    await loadDeck(selectedNote.id);
    setCurrentIndex(0);
  };

  const pct = cards.length > 0 ? Math.round(((currentIndex + 1) / cards.length) * 100) : 0;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader
        title="AI Flashcards Mode"
        onBack={() => navigation.goBack()}
        rightElement={
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            style={[styles.addPill, { backgroundColor: theme.colors.primarySoft }]}>
            <Icon name="plus" size={14} color={theme.colors.primary} />
            <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '700' }}>
              New
            </Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header Metadata */}
        <View style={styles.sessionTop}>
          <Text style={[styles.sessionEyebrow, { color: theme.colors.primary }]}>
            FLASHCARD SESSION
          </Text>
          <TouchableOpacity onPress={handleAutoGenerate}>
            <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '700' }}>
              ✦ Auto-Generate from Note
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.deckTitle, { color: theme.colors.text }]} numberOfLines={2}>
          {selectedNote?.title ?? 'All Study Flashcards'}
        </Text>

        {/* Progress Bar & Live Counters */}
        <View style={styles.progRow}>
          <Text style={{ color: theme.colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
            Card {cards.length > 0 ? currentIndex + 1 : 0} of {cards.length}
          </Text>
          <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '800' }}>
            {pct}% Completed
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: theme.colors.primary }]} />
        </View>

        <View style={styles.counterRow}>
          <Text style={{ color: theme.colors.success, fontSize: 12, fontWeight: '700' }}>
            ● Mastered: {masteredCount}
          </Text>
          <Text style={{ color: theme.colors.warning, fontSize: 12, fontWeight: '700' }}>
            ● Learning: {learningCount}
          </Text>
          <Text style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: '700' }}>
            ● Due: {dueCount}
          </Text>
        </View>

        {/* Flippable Flashcard */}
        {currentCard ? (
          <>
            <TouchableOpacity activeOpacity={0.92} onPress={() => setFlipped(f => !f)}>
              <Card
                style={[
                  styles.flashcard,
                  flipped && { borderColor: theme.colors.primary, borderWidth: 1.5 },
                ]}>
                <View style={styles.cardTopRow}>
                  <Pill label={flipped ? 'ANSWER & FORMULA' : currentCard.tag} />
                  <TouchableOpacity onPress={handleToggleCardBookmark}>
                    <Icon
                      name={currentCard.isBookmarked ? 'bookmark-filled' : 'bookmark'}
                      size={18}
                      color={currentCard.isBookmarked ? theme.colors.primary : theme.colors.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.cardCenter}>
                  {!flipped ? (
                    <>
                      <Text style={[styles.questionText, { color: theme.colors.text }]}>
                        {currentCard.question}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setShowHint(h => !h)}
                        style={[styles.hintBox, { backgroundColor: theme.colors.warningSoft }]}>
                        <Icon name="sparkles" size={14} color={theme.colors.warning} />
                        <Text style={{ color: theme.colors.text, fontSize: 12, flex: 1 }}>
                          {showHint ? currentCard.hint : 'Need a quick hint? (Tap to peek)'}
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <Text style={[styles.answerText, { color: theme.colors.text }]}>
                        {currentCard.answer}
                      </Text>
                      {currentCard.formula && (
                        <View
                          style={[styles.formulaBox, { backgroundColor: theme.colors.primarySoft }]}>
                          <Text
                            style={{
                              color: theme.colors.primary,
                              fontWeight: '800',
                              fontSize: 15,
                              textAlign: 'center',
                            }}>
                            {currentCard.formula}
                          </Text>
                        </View>
                      )}
                    </>
                  )}
                </View>

                <Text style={[styles.flipHint, { color: theme.colors.textMuted }]}>
                  {flipped
                    ? 'Tap card to flip back to question'
                    : 'Tap card to flip for answer & formulation'}
                </Text>
              </Card>
            </TouchableOpacity>

            {/* Prev / Next Navigation */}
            <View style={styles.navRow}>
              <SecondaryButton
                title="← Previous"
                onPress={() => goCard(Math.max(0, currentIndex - 1))}
                style={{ flex: 1, opacity: currentIndex === 0 ? 0.45 : 1 }}
              />
              <SecondaryButton
                title={flipped ? 'Show Question' : 'Flip Card'}
                onPress={() => setFlipped(f => !f)}
                style={{ flex: 1 }}
              />
              <SecondaryButton
                title="Next →"
                onPress={() => goCard(Math.min(cards.length - 1, currentIndex + 1))}
                style={{ flex: 1, opacity: currentIndex >= cards.length - 1 ? 0.45 : 1 }}
              />
            </View>

            {/* Ask Copilot Shortcut */}
            <Card
              onPress={() =>
                navigation.navigate('AIQuizSimplifier', {
                  noteId: selectedNote?.id,
                  initialTab: 'simplifier',
                })
              }
              style={styles.copilotRow}>
              <View style={[styles.copilotIcon, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name="brain" size={18} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 13 }}>
                  Ask Copilot to simplify this
                </Text>
                <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                  Generates an intuitive plain-English analogy
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color={theme.colors.textMuted} />
            </Card>

            {/* Spaced Repetition Self-Evaluation */}
            <Text style={[styles.evalLabel, { color: theme.colors.textMuted }]}>
              SELF-EVALUATION (SPACED REPETITION)
            </Text>
            <View style={styles.evalRow}>
              {[
                { label: 'Again', sub: '< 1 min', status: 'due' as const, bg: theme.colors.dangerSoft, fg: theme.colors.danger },
                { label: 'Hard', sub: '10 min', status: 'learning' as const, bg: theme.colors.warningSoft, fg: theme.colors.warning },
                { label: 'Good', sub: '1 day', status: 'learning' as const, bg: theme.colors.primarySoft, fg: theme.colors.primary },
                { label: 'Easy', sub: '4 days', status: 'mastered' as const, bg: theme.colors.primary, fg: theme.colors.onPrimary },
              ].map(btn => (
                <TouchableOpacity
                  key={btn.label}
                  onPress={() => handleEvaluate(btn.status)}
                  style={[styles.evalBtn, { backgroundColor: btn.bg }]}>
                  <Text style={{ color: btn.fg, fontWeight: '800', fontSize: 13 }}>{btn.label}</Text>
                  <Text style={{ color: btn.fg, fontSize: 10, opacity: 0.85 }}>{btn.sub}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : (
          <EmptyState
            icon="layers"
            title="No flashcards for this note yet"
            subtitle="Auto-generate flashcards from your selected study material or add one manually."
            actionLabel="Auto-Generate Flashcards"
            onAction={handleAutoGenerate}
          />
        )}
      </ScrollView>

      {/* Create Flashcard Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCreateModal(false)}>
        <Pressable
          style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]}
          onPress={() => setShowCreateModal(false)}>
          <Pressable
            style={[
              styles.modalBox,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Create Flashcard
            </Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 12, marginBottom: 10 }}>
              Linked to: {selectedNote?.title ?? notes[0]?.title}
            </Text>
            <TextField
              label="Question"
              value={newQuestion}
              onChangeText={setNewQuestion}
              placeholder="e.g. State the Second Law of Thermodynamics"
            />
            <TextField
              label="Answer"
              value={newAnswer}
              onChangeText={setNewAnswer}
              placeholder="Clear concise answer..."
            />
            <TextField
              label="Formula (Optional)"
              value={newFormula}
              onChangeText={setNewFormula}
              placeholder="e.g. ΔS_universe ≥ 0"
            />
            <PrimaryButton title="Save Flashcard" onPress={handleCreateCustom} />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  scroll: { padding: Spacing.lg, paddingBottom: 40, gap: 12 },
  sessionTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sessionEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  deckTitle: { fontSize: 18, fontWeight: '800' },
  progRow: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 7, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  flashcard: {
    minHeight: 280,
    justifyContent: 'space-between',
    padding: Spacing.xl,
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardCenter: { paddingVertical: 18, gap: 14 },
  questionText: { fontSize: 19, fontWeight: '800', lineHeight: 27, textAlign: 'center' },
  answerText: { fontSize: 15, fontWeight: '600', lineHeight: 23, textAlign: 'center' },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
  },
  formulaBox: { padding: 14, borderRadius: Radius.md },
  flipHint: { textAlign: 'center', fontSize: 12, fontWeight: '500' },
  navRow: { flexDirection: 'row', gap: 8 },
  copilotRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  copilotIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evalLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7, marginTop: 4 },
  evalRow: { flexDirection: 'row', gap: 8 },
  evalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    gap: 2,
  },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: Spacing.xl },
  modalBox: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.xl },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
});
