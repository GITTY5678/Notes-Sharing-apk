import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../../components/Icons';
import { Pill } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { bootReady, user, preferences, pendingSharedNoteId, setPendingSharedNoteId } = useApp();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 1300,
      useNativeDriver: false,
    }).start();
  }, [progress]);

  useEffect(() => {
    if (!bootReady) return;
    const timer = setTimeout(() => {
      if (user) {
        if (pendingSharedNoteId) {
          const targetId = pendingSharedNoteId;
          setPendingSharedNoteId(null);
          navigation.reset({
            index: 1,
            routes: [{ name: 'MainTabs' }, { name: 'NoteDetails', params: { noteId: targetId } }],
          });
        } else {
          navigation.replace('MainTabs');
        }
      } else if (!preferences.onboardingCompleted) {
        navigation.replace('Onboarding');
      } else {
        navigation.replace('Login');
      }
    }, 1350);
    return () => clearTimeout(timer);
  }, [bootReady, user, preferences.onboardingCompleted, pendingSharedNoteId, setPendingSharedNoteId, navigation]);

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['18%', '100%'],
  });

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: theme.isDark ? '#13131B' : '#F5F3FF' },
      ]}>
      {/* Top pills */}
      <View style={styles.topRow}>
        <Pill
          label="LATE-NIGHT STUDY HUB"
          bg={theme.colors.surface}
          color={theme.colors.primary}
          icon="sparkles"
        />
        <Pill
          label="v2.4 Live"
          bg={theme.colors.surface}
          color={theme.colors.textSecondary}
          icon="award"
        />
      </View>

      {/* Center brand mark */}
      <View style={styles.center}>
        <View
          style={[
            styles.logoBox,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}>
          <Icon name="book" size={44} color={theme.colors.primary} />
          <View style={[styles.sparkleBadge, { backgroundColor: theme.colors.warningSoft }]}>
            <Icon name="sparkles" size={16} color={theme.colors.warning} />
          </View>
        </View>

        <Text style={[styles.brand, { color: theme.colors.primary }]}>
          NoteNest<Text style={{ color: theme.colors.accentPurple }}>•</Text>
        </Text>
        <Text style={[styles.tagline, { color: theme.colors.textSecondary }]}>
          Your College Study Companion
        </Text>

        <View style={styles.featurePills}>
          <Pill
            label="Verified Notes"
            bg={theme.colors.surface}
            color={theme.colors.text}
            icon="check-circle"
          />
          <Pill
            label="Peer Solves"
            bg={theme.colors.surface}
            color={theme.colors.text}
            icon="zap"
          />
        </View>
      </View>

      {/* Bottom sync bar */}
      <View style={styles.bottom}>
        <View style={styles.syncRow}>
          <Text style={[styles.syncLabel, { color: theme.colors.textSecondary }]}>
            ● SYNCING CAMPUS REPOSITORIES
          </Text>
          <Text style={[styles.syncPct, { color: theme.colors.primary }]}>94%</Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
          <Animated.View
            style={[styles.fill, { backgroundColor: theme.colors.primary, width: barWidth }]}
          />
        </View>

        <View
          style={[
            styles.trustCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <View style={styles.avatarStack}>
            {['A', 'K', 'M'].map((letter, idx) => (
              <View
                key={letter}
                style={[
                  styles.miniAvatar,
                  {
                    backgroundColor: ['#3A2FD0', '#7C3AED', '#F59E0B'][idx],
                    marginLeft: idx === 0 ? 0 : -6,
                  },
                ]}>
                <Text style={styles.miniAvatarText}>{letter}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.trustText, { color: theme.colors.textSecondary }]}>
            Trusted by <Text style={{ fontWeight: '700', color: theme.colors.text }}>50,000+ students</Text> across 120+ campuses
          </Text>
        </View>
        <Text style={[styles.vaultText, { color: theme.colors.success }]}>
          ● OFFLINE STUDY VAULT READY
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
  },
  logoBox: {
    width: 108,
    height: 108,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    elevation: 4,
  },
  sparkleBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 15,
    marginTop: 6,
    fontWeight: '500',
  },
  featurePills: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  bottom: {
    gap: 10,
  },
  syncRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  syncLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  syncPct: {
    fontSize: 12,
    fontWeight: '700',
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  trustCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginTop: 4,
  },
  avatarStack: {
    flexDirection: 'row',
  },
  miniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  miniAvatarText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  trustText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  vaultText: {
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
  },
});
