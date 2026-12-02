import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { Card, Pill, PrimaryButton } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const { width } = Dimensions.get('window');

interface Slide {
  id: string;
  badgeLeft: string;
  badgeRight: string;
  cardTitle: string;
  cardSub: string;
  grade: string;
  formulaA: string;
  formulaB: string;
  tip: string;
  author: string;
  rating: string;
  saves: string;
  headline: string;
  description: string;
}

const SLIDES: Slide[] = [
  {
    id: '1',
    badgeLeft: 'TOPPER CURATED',
    badgeRight: 'Verified STEM',
    cardTitle: 'Thermodynamics II',
    cardSub: 'IIT Delhi • Prof. Vanders',
    grade: 'A+',
    formulaA: 'dQ = dU + dW',
    formulaB: 'η = 1 - (Tc / Th)',
    tip: 'Exam tip: Always convert °C to Kelvin before computing η',
    author: 'Priya Sharma',
    rating: '4.9',
    saves: '1.4k saves',
    headline: 'Find notes that actually help',
    description:
      "Handwritten toppers' notes, lecture summaries, and solved past university papers curated by subject.",
  },
  {
    id: '2',
    badgeLeft: 'OFFLINE VAULT',
    badgeRight: 'Zero-Lag PDF',
    cardTitle: 'Data Structures & Graphs',
    cardSub: 'BITS Pilani • CS204',
    grade: '99%',
    formulaA: 'O((V + E) log V)',
    formulaB: 'd[v] = min(d[u] + w)',
    tip: 'Save notes offline to revise anywhere without campus Wi-Fi',
    author: 'Karan Mehta',
    rating: '4.9',
    saves: '1.8k saves',
    headline: 'Study offline, anytime',
    description:
      'Bookmark your essential decks, download real PDFs to your device, and track your mid-sem revision plan.',
  },
  {
    id: '3',
    badgeLeft: 'AI STUDY COPILOT',
    badgeRight: 'Instant Recall',
    cardTitle: 'Flashcards & Quick Quiz',
    cardSub: 'Spaced Repetition • FSRS',
    grade: 'AI',
    formulaA: '∮ (δQ / T) ≤ 0',
    formulaB: '5-Q Mock Exam',
    tip: 'Turn any uploaded study material into flashcards & ELI5 breakdowns',
    author: 'NoteNest Copilot',
    rating: '5.0',
    saves: '18k learners',
    headline: 'Ace exams with AI Study tools',
    description:
      'Flip active-recall flashcards, take timed quizzes with step-by-step explanations, and simplify tough concepts.',
  },
];

export const OnboardingScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { updatePreference } = useApp();
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<Slide>>(null);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null }> }) => {
      if (viewableItems[0]?.index != null) {
        setActiveIndex(viewableItems[0].index);
      }
    }
  ).current;

  const finishOnboarding = async (target: 'Login' | 'SignUp') => {
    await updatePreference('onboardingCompleted', true);
    navigation.replace(target);
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      finishOnboarding('SignUp');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Icon name="sparkles" size={18} color={theme.colors.primary} />
          <Text style={[styles.brandName, { color: theme.colors.primary }]}>NOTENEST</Text>
        </View>
        <TouchableOpacity
          onPress={() => finishOnboarding('Login')}
          style={[styles.skipBtn, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.skipText, { color: theme.colors.textSecondary }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Swipeable Carousel */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={item => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <Card style={styles.previewCard}>
              <View style={styles.badgeRow}>
                <Pill
                  label={item.badgeLeft}
                  bg={theme.colors.warningSoft}
                  color={theme.colors.warning}
                  icon="award"
                />
                <Pill
                  label={item.badgeRight}
                  bg={theme.colors.primarySoft}
                  color={theme.colors.primary}
                  icon="check-circle"
                />
              </View>

              <View
                style={[
                  styles.innerNoteCard,
                  { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
                ]}>
                <View style={styles.noteHeader}>
                  <View style={[styles.subjectIcon, { backgroundColor: theme.colors.primarySoft }]}>
                    <Icon name="book" size={18} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{item.cardTitle}</Text>
                    <Text style={[styles.cardSub, { color: theme.colors.textMuted }]}>{item.cardSub}</Text>
                  </View>
                  <View style={[styles.gradePill, { backgroundColor: theme.colors.warning }]}>
                    <Text style={styles.gradeText}>{item.grade}</Text>
                  </View>
                </View>

                <View style={styles.formulaRow}>
                  <View style={[styles.formulaBox, { backgroundColor: theme.colors.primarySoft }]}>
                    <Text style={[styles.formulaText, { color: theme.colors.primary }]}>{item.formulaA}</Text>
                  </View>
                  <View style={[styles.formulaBox, { backgroundColor: theme.colors.warningSoft }]}>
                    <Text style={[styles.formulaText, { color: theme.colors.warning }]}>{item.formulaB}</Text>
                  </View>
                </View>

                <View style={[styles.tipBox, { backgroundColor: theme.colors.surface }]}>
                  <Icon name="sparkles" size={14} color={theme.colors.warning} />
                  <Text style={[styles.tipText, { color: theme.colors.textSecondary }]} numberOfLines={2}>
                    {item.tip}
                  </Text>
                </View>

                <View style={styles.cardFooter}>
                  <Text style={[styles.authorText, { color: theme.colors.text }]}>{item.author}</Text>
                  <View style={styles.statsRow}>
                    <Icon name="star" size={13} color={theme.colors.warning} />
                    <Text style={[styles.statVal, { color: theme.colors.text }]}>{item.rating}</Text>
                    <Text style={[styles.statMuted, { color: theme.colors.textMuted }]}>• {item.saves}</Text>
                  </View>
                </View>
              </View>

              <Text style={[styles.headline, { color: theme.colors.text }]}>{item.headline}</Text>
              <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                {item.description}
              </Text>

              {/* Pagination Dots */}
              <View style={styles.dots}>
                {SLIDES.map((s, idx) => (
                  <View
                    key={s.id}
                    style={[
                      styles.dot,
                      {
                        width: idx === activeIndex ? 24 : 8,
                        backgroundColor: idx === activeIndex ? theme.colors.primary : theme.colors.border,
                      },
                    ]}
                  />
                ))}
              </View>
            </Card>
          </View>
        )}
      />

      {/* Bottom CTA */}
      <View style={styles.bottomArea}>
        <Text style={[styles.socialProof, { color: theme.colors.textSecondary }]}>
          Joined by <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>18,400+ university toppers</Text> this week
        </Text>
        <PrimaryButton
          title={activeIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          iconRight="arrow-right"
          onPress={handleNext}
        />
        <TouchableOpacity onPress={() => finishOnboarding('Login')} style={styles.loginLink}>
          <Text style={[styles.loginLinkText, { color: theme.colors.textSecondary }]}>
            Already have an account?{' '}
            <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Log in</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandName: { fontSize: 16, fontWeight: '800', letterSpacing: 0.8 },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  skipText: { fontSize: 13, fontWeight: '600' },
  slide: {
    paddingHorizontal: Spacing.xl,
    justifyContent: 'center',
  },
  previewCard: {
    padding: Spacing.lg,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  innerNoteCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: 14,
    marginBottom: 20,
    gap: 12,
  },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  subjectIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  cardSub: { fontSize: 11, marginTop: 2 },
  gradePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  gradeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  formulaRow: { flexDirection: 'row', gap: 8 },
  formulaBox: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  formulaText: { fontSize: 12, fontWeight: '700' },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  tipText: { flex: 1, fontSize: 11, lineHeight: 15 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  authorText: { fontSize: 12, fontWeight: '700' },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statVal: { fontSize: 12, fontWeight: '700' },
  statMuted: { fontSize: 11 },
  headline: {
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 30,
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
  },
  dot: { height: 7, borderRadius: 4 },
  bottomArea: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    gap: 12,
  },
  socialProof: { textAlign: 'center', fontSize: 12 },
  loginLink: { alignItems: 'center', paddingVertical: 4 },
  loginLinkText: { fontSize: 14 },
});
