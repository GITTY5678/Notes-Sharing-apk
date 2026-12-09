import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../context/AppContext';
import { Radius, Spacing } from '../theme/tokens';
import { SearchSuggestion, SearchSuggestionCategory } from '../types/models';
import { Icon, IconName } from './Icons';

interface Props {
  visible: boolean;
  loading: boolean;
  error: string | null;
  suggestions: SearchSuggestion[];
  onSelect: (item: SearchSuggestion) => void;
}

const CATEGORY_META: Record<SearchSuggestionCategory, { label: string; icon: IconName }> = {
  author: { label: 'Author', icon: 'user' },
  subject: { label: 'Subject', icon: 'book' },
  topic: { label: 'Topic', icon: 'sparkles' },
  note: { label: 'Note', icon: 'file-text' },
};

export const SearchSuggestionsDropdown: React.FC<Props> = ({
  visible,
  loading,
  error,
  suggestions,
  onSelect,
}) => {
  const theme = useTheme();
  if (!visible) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceElevated,
          borderColor: theme.colors.border,
        },
      ]}>
      {loading ? (
        <View style={styles.statusRow}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={[styles.statusText, { color: theme.colors.textMuted }]}>
            Finding suggestions...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.statusRow}>
          <Text style={[styles.statusText, { color: theme.colors.danger }]}>{error}</Text>
        </View>
      ) : suggestions.length === 0 ? (
        <View style={styles.statusRow}>
          <Text style={[styles.statusText, { color: theme.colors.textMuted }]}>
            No matching authors, topics, subjects, or notes
          </Text>
        </View>
      ) : (
        suggestions.map((item, idx) => {
          const meta = CATEGORY_META[item.category];
          return (
            <TouchableOpacity
              key={`${item.category}-${item.id}-${idx}`}
              activeOpacity={0.78}
              onPress={() => onSelect(item)}
              style={[
                styles.row,
                idx > 0 && { borderTopWidth: 1, borderTopColor: theme.colors.borderSubtle },
              ]}>
              <View style={[styles.iconWrap, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name={meta.icon} size={14} color={theme.colors.primary} />
              </View>
              <View style={styles.textCol}>
                <Text style={[styles.label, { color: theme.colors.text }]} numberOfLines={1}>
                  {item.label}
                </Text>
                {item.subtitle ? (
                  <Text style={[styles.sub, { color: theme.colors.textMuted }]} numberOfLines={1}>
                    {item.subtitle}
                  </Text>
                ) : null}
              </View>
              <View style={[styles.catBadge, { backgroundColor: theme.colors.inputBg }]}>
                <Text style={[styles.catText, { color: theme.colors.textSecondary }]}>
                  {meta.label}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 6,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  sub: {
    fontSize: 11,
    marginTop: 1,
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  catText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
