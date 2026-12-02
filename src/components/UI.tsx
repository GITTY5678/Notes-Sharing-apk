import React from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../context/AppContext';
import { Radius, Spacing } from '../theme/tokens';
import { Icon, IconName } from './Icons';

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diff / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

export const Card: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}> = ({ children, style, onPress }) => {
  const theme = useTheme();
  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
    },
    style,
  ];
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={cardStyle}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={cardStyle}>{children}</View>;
};

export const PrimaryButton: React.FC<{
  title: string;
  onPress: () => void;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ title, onPress, icon, iconRight, loading, disabled, style }) => {
  const theme = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.primaryBtn,
        {
          backgroundColor: theme.colors.primary,
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={theme.colors.onPrimary} size="small" />
      ) : (
        <View style={styles.btnInner}>
          {icon && <Icon name={icon} size={18} color={theme.colors.onPrimary} />}
          <Text style={[styles.primaryBtnText, { color: theme.colors.onPrimary }]}>{title}</Text>
          {iconRight && <Icon name={iconRight} size={18} color={theme.colors.onPrimary} />}
        </View>
      )}
    </TouchableOpacity>
  );
};

export const SecondaryButton: React.FC<{
  title: string;
  onPress: () => void;
  icon?: IconName;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ title, onPress, icon, danger, style }) => {
  const theme = useTheme();
  const fg = danger ? theme.colors.danger : theme.colors.primary;
  const bg = danger ? theme.colors.dangerSoft : theme.colors.primarySoft;
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[styles.secondaryBtn, { backgroundColor: bg }, style]}>
      <View style={styles.btnInner}>
        {icon && <Icon name={icon} size={17} color={fg} />}
        <Text style={[styles.secondaryBtnText, { color: fg }]}>{title}</Text>
      </View>
    </TouchableOpacity>
  );
};

export const Pill: React.FC<{
  label: string;
  bg?: string;
  color?: string;
  icon?: IconName;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({ label, bg, color, icon, onPress, style }) => {
  const theme = useTheme();
  const pillBg = bg ?? theme.colors.primarySoft;
  const pillFg = color ?? theme.colors.primary;
  const content = (
    <View style={[styles.pill, { backgroundColor: pillBg }, style]}>
      {icon && <Icon name={icon} size={12} color={pillFg} />}
      <Text style={[styles.pillText, { color: pillFg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.78} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
};

export const Avatar: React.FC<{
  uri?: string | null;
  initials: string;
  color: string;
  size?: number;
}> = ({ uri, initials, color, size = 40 }) => {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: Math.round(size * 0.38) }}>
        {initials}
      </Text>
    </View>
  );
};

export const TextField: React.FC<
  TextInputProps & {
    label?: string;
    rightBadge?: string;
    leftIcon?: IconName;
    rightElement?: React.ReactNode;
    error?: string;
  }
> = ({ label, rightBadge, leftIcon, rightElement, error, style, ...rest }) => {
  const theme = useTheme();
  return (
    <View style={styles.fieldWrap}>
      {(label || rightBadge) && (
        <View style={styles.fieldHeader}>
          {label ? <Text style={[styles.fieldLabel, { color: theme.colors.text }]}>{label}</Text> : <View />}
          {rightBadge ? (
            <Text style={[styles.fieldRightBadge, { color: theme.colors.primary }]}>{rightBadge}</Text>
          ) : null}
        </View>
      )}
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: theme.colors.inputBg,
            borderColor: error ? theme.colors.danger : theme.colors.border,
          },
        ]}>
        {leftIcon && <Icon name={leftIcon} size={18} color={theme.colors.textMuted} />}
        <TextInput
          placeholderTextColor={theme.colors.textMuted}
          style={[styles.input, { color: theme.colors.text }, style]}
          {...rest}
        />
        {rightElement}
      </View>
      {error ? <Text style={[styles.errorText, { color: theme.colors.danger }]}>{error}</Text> : null}
    </View>
  );
};

export const ScreenHeader: React.FC<{
  title: string;
  onBack?: () => void;
  rightElement?: React.ReactNode;
}> = ({ title, onBack, rightElement }) => {
  const theme = useTheme();
  return (
    <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
      {onBack ? (
        <TouchableOpacity
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={[styles.iconBtn, { backgroundColor: theme.colors.surface }]}>
          <Icon name="arrow-left" size={20} color={theme.colors.text} />
        </TouchableOpacity>
      ) : (
        <View style={{ width: 38 }} />
      )}
      <Text style={[styles.headerTitle, { color: theme.colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.headerRight}>{rightElement ?? <View style={{ width: 38 }} />}</View>
    </View>
  );
};

export const EmptyState: React.FC<{
  icon: IconName;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, subtitle, actionLabel, onAction }) => {
  const theme = useTheme();
  return (
    <View style={[styles.emptyWrap, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.colors.primarySoft }]}>
        <Icon name={icon} size={28} color={theme.colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.emptySub, { color: theme.colors.textSecondary }]}>{subtitle}</Text>
      {actionLabel && onAction && (
        <SecondaryButton title={actionLabel} onPress={onAction} style={{ marginTop: 14 }} />
      )}
    </View>
  );
};

export const ConfirmModal: React.FC<{
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={[styles.modalBackdrop, { backgroundColor: theme.colors.overlay }]} onPress={onCancel}>
        <Pressable
          style={[styles.modalCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          onPress={() => {}}>
          <Text style={[styles.modalTitle, { color: theme.colors.text }]}>{title}</Text>
          <Text style={[styles.modalMsg, { color: theme.colors.textSecondary }]}>{message}</Text>
          <View style={styles.modalActions}>
            <TouchableOpacity
              onPress={onCancel}
              style={[styles.modalBtn, { backgroundColor: theme.colors.inputBg }]}>
              <Text style={[styles.modalBtnText, { color: theme.colors.text }]}>{cancelLabel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              style={[
                styles.modalBtn,
                { backgroundColor: danger ? theme.colors.danger : theme.colors.primary },
              ]}>
              <Text style={[styles.modalBtnText, { color: danger ? '#FFFFFF' : theme.colors.onPrimary }]}>
                {confirmLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: 42,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  fieldWrap: {
    marginBottom: Spacing.md,
  },
  fieldHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  fieldRightBadge: {
    fontSize: 11,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    marginHorizontal: 8,
  },
  headerRight: {
    minWidth: 38,
    alignItems: 'flex-end',
  },
  emptyWrap: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.xxl,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.xl,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalMsg: {
    fontSize: 14,
    marginTop: 8,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: Spacing.xl,
  },
  modalBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
