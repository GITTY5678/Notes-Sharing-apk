import React, { useCallback, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon, IconName } from '../../components/Icons';
import { Card, EmptyState, Pill, ScreenHeader, timeAgo } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { NotificationItem } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

type FilterType = 'all' | 'verification' | 'reputation' | 'collaboration' | 'system';

export const NotificationsScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { user, bumpDataVersion } = useApp();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');

  const loadNotifs = useCallback(async () => {
    if (!user) return;
    const data = await Repository.getNotifications(user.id);
    setItems(data);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadNotifs();
    }, [loadNotifs])
  );

  const handleMarkAllRead = async () => {
    if (!user) return;
    await Repository.markAllNotificationsRead(user.id);
    bumpDataVersion();
    loadNotifs();
  };

  const handleTapItem = async (item: NotificationItem) => {
    if (!item.isRead) {
      await Repository.markNotificationRead(item.id);
      bumpDataVersion();
      loadNotifs();
    }
    if (item.noteId) {
      navigation.navigate('NoteDetails', { noteId: item.noteId });
    }
  };

  const handleDismiss = async (id: string) => {
    await Repository.dismissNotification(id);
    bumpDataVersion();
    loadNotifs();
  };

  const filtered = filter === 'all' ? items : items.filter(i => i.category === filter);
  const unreadCount = items.filter(i => !i.isRead).length;

  const getIcon = (cat: NotificationItem['category']): { name: IconName; color: string; bg: string } => {
    if (cat === 'verification')
      return { name: 'check-circle', color: theme.colors.primary, bg: theme.colors.primarySoft };
    if (cat === 'reputation')
      return { name: 'star', color: theme.colors.warning, bg: theme.colors.warningSoft };
    if (cat === 'collaboration')
      return { name: 'edit', color: theme.colors.accentPurple, bg: theme.colors.primarySoft };
    return { name: 'zap', color: theme.colors.success, bg: theme.colors.successSoft };
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader
        title="Notifications"
        onBack={() => navigation.goBack()}
        rightElement={
          unreadCount > 0 ? (
            <TouchableOpacity
              onPress={handleMarkAllRead}
              style={[styles.markAllBtn, { backgroundColor: theme.colors.primarySoft }]}>
              <Text style={{ color: theme.colors.primary, fontSize: 11, fontWeight: '700' }}>
                Mark all read
              </Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        {[
          { key: 'all' as const, label: `All (${items.length})` },
          { key: 'verification' as const, label: 'Notes' },
          { key: 'collaboration' as const, label: 'Suggestions' },
          { key: 'system' as const, label: 'System' },
        ].map(f => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.filterChip,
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
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon="bell"
            title="You're all caught up! 🎉"
            subtitle="No pending study alerts. You are completely synchronized with your classmates and course decks."
            actionLabel="Explore Recommended Notes"
            onAction={() => navigation.navigate('MainTabs', { screen: 'ExploreTab' })}
          />
        }
        renderItem={({ item }) => {
          const ico = getIcon(item.category);
          return (
            <Card
              onPress={() => handleTapItem(item)}
              style={[
                styles.notifCard,
                !item.isRead && { borderColor: theme.colors.primary },
              ]}>
              <View style={styles.rowTop}>
                <View style={[styles.iconBox, { backgroundColor: ico.bg }]}>
                  <Icon name={ico.name} size={18} color={ico.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeRow}>
                    <Text style={[styles.catBadge, { color: ico.color }]}>{item.badgeText}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                        {timeAgo(item.createdAt)}
                      </Text>
                      {!item.isRead && (
                        <View style={[styles.unreadDot, { backgroundColor: theme.colors.danger }]} />
                      )}
                    </View>
                  </View>
                  <Text style={[styles.notifTitle, { color: theme.colors.text }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.notifBody, { color: theme.colors.textSecondary }]}>
                    {item.body}
                  </Text>
                </View>
              </View>

              <View style={styles.actions}>
                {item.noteId && (
                  <Pill
                    label="Review →"
                    bg={theme.colors.primary}
                    color={theme.colors.onPrimary}
                    onPress={() => handleTapItem(item)}
                  />
                )}
                <TouchableOpacity onPress={() => handleDismiss(item.id)}>
                  <Text style={{ color: theme.colors.textMuted, fontSize: 12, fontWeight: '600' }}>
                    Dismiss
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  markAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  list: { padding: Spacing.lg, paddingBottom: 40, gap: 12 },
  notifCard: { gap: 10, padding: 14 },
  rowTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  catBadge: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  notifTitle: { fontSize: 14, fontWeight: '700', lineHeight: 19 },
  notifBody: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginLeft: 50,
  },
});
