import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Avatar, Card, EmptyState, Pill, ScreenHeader, timeAgo } from '../../components/UI';
import { useApp, useTheme } from '../../context/AppContext';
import { Repository } from '../../database/repository';
import { RootStackParamList } from '../../navigation/types';
import { Radius, Spacing } from '../../theme/tokens';
import { SharedNoteRecord } from '../../types/models';

type Props = NativeStackScreenProps<RootStackParamList, 'SharedNotes'>;

export const SharedNotesScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { user, dataVersion } = useApp();

  const [activeTab, setActiveTab] = useState<'sent' | 'received'>('sent');
  const [sentItems, setSentItems] = useState<SharedNoteRecord[]>([]);
  const [receivedItems, setReceivedItems] = useState<SharedNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [sent, received] = await Promise.all([
        Repository.getSharedNotesHistory(user.id, 'sent'),
        Repository.getSharedNotesHistory(user.id, 'received'),
      ]);
      setSentItems(sent);
      setReceivedItems(received);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory, dataVersion])
  );

  const displayed = activeTab === 'sent' ? sentItems : receivedItems;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.bg }]}>
      <ScreenHeader title="Shared Notes" onBack={() => navigation.goBack()} />

      <View style={styles.tabsRow}>
        <TouchableOpacity
          onPress={() => setActiveTab('sent')}
          style={[
            styles.tabBtn,
            {
              backgroundColor: activeTab === 'sent' ? theme.colors.primary : theme.colors.surface,
              borderColor: activeTab === 'sent' ? theme.colors.primary : theme.colors.border,
            },
          ]}>
          <Text
            style={{
              color: activeTab === 'sent' ? theme.colors.onPrimary : theme.colors.textSecondary,
              fontSize: 13,
              fontWeight: '700',
            }}>
            Sent by You ({sentItems.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('received')}
          style={[
            styles.tabBtn,
            {
              backgroundColor:
                activeTab === 'received' ? theme.colors.primary : theme.colors.surface,
              borderColor: activeTab === 'received' ? theme.colors.primary : theme.colors.border,
            },
          ]}>
          <Text
            style={{
              color:
                activeTab === 'received' ? theme.colors.onPrimary : theme.colors.textSecondary,
              fontSize: 13,
              fontWeight: '700',
            }}>
            Received ({receivedItems.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="share"
              title={
                activeTab === 'sent'
                  ? 'No shared notes sent yet'
                  : 'No notes shared with you yet'
              }
              subtitle={
                activeTab === 'sent'
                  ? 'Open any note and tap the Share icon to search for a classmate and send it directly.'
                  : 'When another student shares a note with you, it will appear here and in Notifications.'
              }
            />
          }
          renderItem={({ item }) => (
            <Card
              onPress={() => navigation.navigate('NoteDetails', { noteId: item.noteId })}
              style={styles.card}>
              <View style={styles.topRow}>
                <View style={styles.pillRow}>
                  <Pill label={item.subjectName} />
                  <Pill
                    label={item.noteFormat}
                    bg={theme.colors.inputBg}
                    color={theme.colors.textSecondary}
                  />
                </View>
                <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
                  {timeAgo(item.createdAt)}
                </Text>
              </View>

              <Text style={[styles.noteTitle, { color: theme.colors.text }]} numberOfLines={2}>
                {item.noteTitle}
              </Text>

              <View style={[styles.personRow, { backgroundColor: theme.colors.inputBg }]}>
                <Avatar
                  initials={item.recipientInitials}
                  color={item.recipientColor}
                  size={30}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: '700' }}>
                    {activeTab === 'sent' ? `Sent to ${item.recipientName}` : `From ${item.senderName}`}
                  </Text>
                  {item.recipientDepartment ? (
                    <Text style={{ color: theme.colors.textMuted, fontSize: 11 }} numberOfLines={1}>
                      {item.recipientDepartment}
                    </Text>
                  ) : null}
                </View>
              </View>
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabsRow: {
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
  list: { padding: Spacing.lg, paddingBottom: 40, gap: 12 },
  card: { gap: 10, padding: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pillRow: { flexDirection: 'row', gap: 6 },
  noteTitle: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: Radius.md,
  },
});
