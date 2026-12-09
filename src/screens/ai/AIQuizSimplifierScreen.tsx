import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { Card, EmptyState, Pill, PrimaryButton, ScreenHeader, SecondaryButton } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { Note, QuizQuestion } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'AIQuizSimplifier'>;

const LETTERS = ['A', 'B', 'C', 'D'];

export const AIQuizSimplifierScreen: React.FC<Props> = ({ route, navigation }) => {
  const theme = useTheme();
  const { user } = useApp();

  const [activeTab, setActiveTab] = useState<'quiz' | 'simplifier'>(
    route.params?.initialTab ?? 'quiz'
  );
  const [note, setNote] = useState<Note | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loadingQuiz, setLoadingQuiz] = useState(true);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizNotice, setQuizNotice] = useState<string | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [showEli5, setShowEli5] = useState(false);

  // Concept Simplifier state
  const [simplifyMode, setSimplifyMode] = useState<'eli5' | 'bullets' | 'formulas'>('eli5');

  const loadQuiz = useCallback(async () => {
    setLoadingQuiz(true);
    setQuizError(null);
    setQuizNotice(null);
    setQIndex(0);
    setSelectedOption(null);
    setSubmitted(false);
    setScore(0);
    setStreak(0);
    setFinished(false);
    try {
      const uid = user?.id ?? '';
      const all = uid ? await Repository.getNotes(uid) : [];
      const chosen =
        (route.params?.noteId ? all.find(n => n.id === route.params?.noteId) : null) ??
        all[0] ??
        null;
      setNote(chosen);
      if (!chosen) {
        setQuestions([]);
        setQuizError('Upload or select a study note first to generate a contextual quiz.');
        return;
      }
      const res = await Repository.generateQuizForNote(chosen, 10);
      if (!res.ok) {
        setQuestions([]);
        setQuizError(res.errorMessage ?? 'Unable to generate quiz from this note.');
      } else {
        setQuestions(res.questions);
        setQuizNotice(res.notice ?? null);
      }
    } catch (e: unknown) {
      setQuestions([]);
      setQuizError(e instanceof Error ? e.message : 'Failed to process selected note.');
    } finally {
      setLoadingQuiz(false);
    }
  }, [user?.id, route.params?.noteId]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const currentQ = questions[qIndex] ?? null;

  const handleSubmitAnswer = () => {
    if (selectedOption === null || !currentQ || submitted) return;
    setSubmitted(true);
    if (selectedOption === currentQ.correctIndex) {
      setScore(s => s + 1);
      setStreak(st => st + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = async () => {
    if (qIndex < questions.length - 1) {
      setQIndex(i => i + 1);
      setSelectedOption(null);
      setSubmitted(false);
      setShowEli5(false);
    } else {
      setFinished(true);
      if (user && note) {
        await Repository.saveQuizResult(user.id, note.id, note.title, score, questions.length);
      }
    }
  };

  const handleRestart = () => {
    setQIndex(0);
    setSelectedOption(null);
    setSubmitted(false);
    setScore(0);
    setStreak(0);
    setFinished(false);
    setShowEli5(false);
  };

  const pct = questions.length > 0 ? Math.round(((qIndex + 1) / questions.length) * 100) : 0;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader
        title="AI Quiz & Simplifier"
        onBack={() => navigation.goBack()}
        rightElement={
          <Pill label="COPILOT" icon="sparkles" />
        }
      />

      {/* Top Segmented Switcher */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          onPress={() => setActiveTab('quiz')}
          style={[
            styles.tabBtn,
            {
              backgroundColor: activeTab === 'quiz' ? theme.colors.primary : theme.colors.surface,
              borderColor: activeTab === 'quiz' ? theme.colors.primary : theme.colors.border,
            },
          ]}>
          <Text
            style={{
              color: activeTab === 'quiz' ? theme.colors.onPrimary : theme.colors.textSecondary,
              fontWeight: '700',
              fontSize: 13,
            }}>
            Practice Quiz ({questions.length} Qs)
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('simplifier')}
          style={[
            styles.tabBtn,
            {
              backgroundColor:
                activeTab === 'simplifier' ? theme.colors.primary : theme.colors.surface,
              borderColor: activeTab === 'simplifier' ? theme.colors.primary : theme.colors.border,
            },
          ]}>
          <Text
            style={{
              color:
                activeTab === 'simplifier' ? theme.colors.onPrimary : theme.colors.textSecondary,
              fontWeight: '700',
              fontSize: 13,
            }}>
            Concept Simplifier
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {activeTab === 'quiz' ? (
          loadingQuiz ? (
            <Card style={styles.resultCard}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                Extracting concepts from your selected note...
              </Text>
            </Card>
          ) : quizError ? (
            <EmptyState
              icon="file-text"
              title="Cannot Generate Quiz From This Note"
              subtitle={quizError}
              actionLabel="Retry Extraction"
              onAction={loadQuiz}
            />
          ) : finished ? (
            <Card style={styles.resultCard}>
              <View style={[styles.trophyCircle, { backgroundColor: theme.colors.warningSoft }]}>
                <Icon name="award" size={34} color={theme.colors.warning} />
              </View>
              <Text style={[styles.resultTitle, { color: theme.colors.text }]}>
                Quiz Complete! 🎉
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 14, textAlign: 'center' }}>
                You scored{' '}
                <Text style={{ color: theme.colors.primary, fontWeight: '800' }}>
                  {score} / {questions.length}
                </Text>{' '}
                ({Math.round((score / Math.max(1, questions.length)) * 100)}%) on {note?.title}
              </Text>
              <Pill
                label="Result Saved to Local History"
                bg={theme.colors.successSoft}
                color={theme.colors.success}
                icon="check-circle"
              />
              <View style={styles.resultActions}>
                <PrimaryButton title="Retake Quiz" onPress={handleRestart} style={{ width: '100%' }} />
                <SecondaryButton
                  title="Open Concept Simplifier"
                  onPress={() => setActiveTab('simplifier')}
                  style={{ width: '100%' }}
                />
              </View>
            </Card>
          ) : currentQ ? (
            <>
              {/* Status Strip */}
              {quizNotice && (
                <View style={[styles.takeawayBox, { backgroundColor: theme.colors.primarySoft }]}>
                  <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '600' }}>
                    {quizNotice}
                  </Text>
                </View>
              )}
              <View style={styles.quizMeta}>
                <Text style={{ color: theme.colors.primary, fontSize: 11, fontWeight: '800' }}>
                  {note?.subjectName.toUpperCase()}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pill
                    label={`${streak} Streak`}
                    bg={theme.colors.warningSoft}
                    color={theme.colors.warning}
                    icon="flame"
                  />
                  <Pill
                    label={`Score ${score}`}
                    bg={theme.colors.successSoft}
                    color={theme.colors.success}
                  />
                </View>
              </View>

              <View style={styles.progRow}>
                <Text style={{ color: theme.colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                  Question {qIndex + 1} of {questions.length}
                </Text>
                <Text style={{ color: theme.colors.primary, fontSize: 12, fontWeight: '800' }}>
                  {pct}% completed
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
                <View
                  style={[styles.fill, { width: `${pct}%`, backgroundColor: theme.colors.primary }]}
                />
              </View>

              {/* Question Card */}
              <Card style={styles.qCard}>
                <Pill label={currentQ.topicTag} />
                <Text style={[styles.qText, { color: theme.colors.text }]}>
                  {currentQ.question}
                </Text>
                {currentQ.diagramLabel && (
                  <View style={[styles.diagramBox, { backgroundColor: theme.colors.inputBg }]}>
                    <Icon name="layers" size={16} color={theme.colors.primary} />
                    <Text style={{ color: theme.colors.textSecondary, fontSize: 12, flex: 1 }}>
                      {currentQ.diagramLabel}
                    </Text>
                  </View>
                )}
              </Card>

              {/* Options */}
              <View style={{ gap: 10 }}>
                {currentQ.options.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const isCorrect = idx === currentQ.correctIndex;
                  let borderColor = theme.colors.border;
                  let bg = theme.colors.surface;
                  if (submitted) {
                    if (isCorrect) {
                      borderColor = theme.colors.success;
                      bg = theme.colors.successSoft;
                    } else if (isSelected && !isCorrect) {
                      borderColor = theme.colors.danger;
                      bg = theme.colors.dangerSoft;
                    }
                  } else if (isSelected) {
                    borderColor = theme.colors.primary;
                    bg = theme.colors.primarySoft;
                  }

                  return (
                    <TouchableOpacity
                      key={opt}
                      disabled={submitted}
                      onPress={() => setSelectedOption(idx)}
                      style={[styles.optionBtn, { backgroundColor: bg, borderColor }]}>
                      <View
                        style={[
                          styles.letterBadge,
                          {
                            backgroundColor:
                              submitted && isCorrect
                                ? theme.colors.success
                                : isSelected
                                  ? theme.colors.primary
                                  : theme.colors.inputBg,
                          },
                        ]}>
                        <Text
                          style={{
                            color:
                              (submitted && isCorrect) || isSelected
                                ? '#FFFFFF'
                                : theme.colors.text,
                            fontWeight: '800',
                            fontSize: 12,
                          }}>
                          {LETTERS[idx]}
                        </Text>
                      </View>
                      <Text style={[styles.optionText, { color: theme.colors.text }]}>{opt}</Text>
                      {submitted && isCorrect && (
                        <Icon name="check-circle" size={18} color={theme.colors.success} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* AI Tutor Breakdown after Submit */}
              {submitted && (
                <Card style={styles.breakdownCard}>
                  <Pill label="AI TUTOR BREAKDOWN" icon="sparkles" />
                  <View style={[styles.formulaBox, { backgroundColor: theme.colors.primarySoft }]}>
                    <Text
                      style={{
                        color: theme.colors.primary,
                        fontWeight: '800',
                        fontSize: 13,
                        textAlign: 'center',
                      }}>
                      {currentQ.formula}
                    </Text>
                  </View>
                  <Text style={{ color: theme.colors.text, fontSize: 13, lineHeight: 20 }}>
                    {currentQ.explanation}
                  </Text>
                  <View style={[styles.takeawayBox, { backgroundColor: theme.colors.inputBg }]}>
                    <Text style={{ color: theme.colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
                      <Text style={{ fontWeight: '800', color: theme.colors.text }}>
                        Key Takeaway:{' '}
                      </Text>
                      {currentQ.keyTakeaway}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setShowEli5(e => !e)}
                    style={[styles.eli5Btn, { backgroundColor: theme.colors.warningSoft }]}>
                    <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 12 }}>
                      💡 ELI5 Concept Breakdown {showEli5 ? '▲' : '▼'}
                    </Text>
                    {showEli5 && (
                      <Text style={{ color: theme.colors.textSecondary, fontSize: 12, marginTop: 6 }}>
                        {currentQ.eli5Analogy}
                      </Text>
                    )}
                  </TouchableOpacity>
                </Card>
              )}

              {!submitted ? (
                <PrimaryButton
                  title="Submit Answer"
                  disabled={selectedOption === null}
                  onPress={handleSubmitAnswer}
                />
              ) : (
                <PrimaryButton
                  title={qIndex < questions.length - 1 ? 'Next Question' : 'Finish & Save Score'}
                  iconRight="arrow-right"
                  onPress={handleNext}
                />
              )}
            </>
          ) : null
        ) : (
          /* CONCEPT SIMPLIFIER TAB */
          <View style={{ gap: 14 }}>
            <Card style={{ gap: 10 }}>
              <Pill label="CONCEPT SIMPLIFIER" icon="brain" />
              <Text style={[styles.qText, { color: theme.colors.text }]}>
                {note?.title ?? 'Study Material'}
              </Text>
              <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                Choose how you want this note broken down for rapid late-night revision:
              </Text>
              <View style={styles.modeRow}>
                {[
                  { key: 'eli5' as const, label: 'ELI5 Analogy' },
                  { key: 'bullets' as const, label: 'Exam Bullets' },
                  { key: 'formulas' as const, label: 'Key Formulas' },
                ].map(m => {
                  const active = simplifyMode === m.key;
                  return (
                    <TouchableOpacity
                      key={m.key}
                      onPress={() => setSimplifyMode(m.key)}
                      style={[
                        styles.modeChip,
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
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            <Card style={{ gap: 12 }}>
              <Text style={{ color: theme.colors.primary, fontWeight: '800', fontSize: 13 }}>
                {simplifyMode === 'eli5'
                  ? '💡 Plain-English Analogy'
                  : simplifyMode === 'bullets'
                    ? '📝 High-Yield Exam Bullet Points'
                    : '📐 Core Formulas & Equations'}
              </Text>

              {simplifyMode === 'eli5' && (
                <View style={{ gap: 10 }}>
                  {questions.map(q => (
                    <View
                      key={q.id}
                      style={[styles.simpItem, { backgroundColor: theme.colors.inputBg }]}>
                      <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 13 }}>
                        {q.topicTag}
                      </Text>
                      <Text style={{ color: theme.colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
                        {q.eli5Analogy}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {simplifyMode === 'bullets' && (
                <View style={{ gap: 8 }}>
                  {(note?.contentBody || note?.description || '')
                    .split('\n')
                    .filter(l => l.trim().length > 0)
                    .map((line, i) => (
                      <Text
                        key={i}
                        style={{
                          color: line.startsWith('## ')
                            ? theme.colors.primary
                            : theme.colors.text,
                          fontWeight: line.startsWith('## ') ? '800' : '400',
                          fontSize: line.startsWith('## ') ? 14 : 13,
                          lineHeight: 20,
                        }}>
                        {line.startsWith('## ') ? line.replace('## ', '▸ ') : `• ${line}`}
                      </Text>
                    ))}
                </View>
              )}

              {simplifyMode === 'formulas' && (
                <View style={{ gap: 10 }}>
                  {questions.map(q => (
                    <View
                      key={q.id}
                      style={[styles.formulaBox, { backgroundColor: theme.colors.primarySoft }]}>
                      <Text style={{ color: theme.colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                        {q.topicTag}
                      </Text>
                      <Text
                        style={{
                          color: theme.colors.primary,
                          fontWeight: '800',
                          fontSize: 14,
                          marginTop: 4,
                        }}>
                        {q.formula}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  scroll: { padding: Spacing.lg, paddingBottom: 40, gap: 12 },
  quizMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progRow: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 7, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  qCard: { gap: 10 },
  qText: { fontSize: 17, fontWeight: '800', lineHeight: 24 },
  diagramBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radius.md,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
  },
  letterBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, fontSize: 14, fontWeight: '600' },
  breakdownCard: { gap: 10 },
  formulaBox: { padding: 12, borderRadius: Radius.md },
  takeawayBox: { padding: 12, borderRadius: Radius.md },
  eli5Btn: { padding: 12, borderRadius: Radius.md },
  resultCard: { alignItems: 'center', gap: 14, padding: Spacing.xxl },
  trophyCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: { fontSize: 22, fontWeight: '800' },
  resultActions: { width: '100%', gap: 10, marginTop: 8 },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  simpItem: { padding: 12, borderRadius: Radius.md, gap: 4 },
});
