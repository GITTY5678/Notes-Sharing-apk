import { ThemeMode } from '../types/models';

export interface AppTheme {
  mode: ThemeMode;
  isDark: boolean;
  colors: {
    bg: string;
    bgSecondary: string;
    surface: string;
    surfaceElevated: string;
    inputBg: string;
    border: string;
    borderSubtle: string;
    primary: string;
    primaryAlt: string;
    primarySoft: string;
    onPrimary: string;
    accentPurple: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    success: string;
    successSoft: string;
    warning: string;
    warningSoft: string;
    danger: string;
    dangerSoft: string;
    tabBarBg: string;
    tabBarBorder: string;
    cardShadow: string;
    overlay: string;
    badgeBg: string;
    badgeText: string;
  };
}

export const LightTheme: AppTheme = {
  mode: 'light',
  isDark: false,
  colors: {
    bg: '#F7F7FD',
    bgSecondary: '#F3F3F9',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    inputBg: '#F3F3F9',
    border: '#E6E8F5',
    borderSubtle: '#EFEFF8',
    primary: '#3A2FD0',
    primaryAlt: '#4F46E5',
    primarySoft: '#EDEFFD',
    onPrimary: '#FFFFFF',
    accentPurple: '#8127CF',
    text: '#111827',
    textSecondary: '#4B5563',
    textMuted: '#6B7280',
    success: '#059669',
    successSoft: '#ECFDF5',
    warning: '#F59E0B',
    warningSoft: '#FEF3C7',
    danger: '#DC2626',
    dangerSoft: '#FEE2E2',
    tabBarBg: '#FFFFFF',
    tabBarBorder: '#E6E8F5',
    cardShadow: 'rgba(58, 47, 208, 0.08)',
    overlay: 'rgba(17, 24, 39, 0.48)',
    badgeBg: '#EDEFFD',
    badgeText: '#3A2FD0',
  },
};

export const DarkTheme: AppTheme = {
  mode: 'dark',
  isDark: true,
  colors: {
    bg: '#13131B',
    bgSecondary: '#0D0D15',
    surface: '#1B1B23',
    surfaceElevated: '#24242F',
    inputBg: '#292932',
    border: '#34343D',
    borderSubtle: '#262630',
    primary: '#D0BCFF',
    primaryAlt: '#A078FF',
    primarySoft: '#2A2342',
    onPrimary: '#23005C',
    accentPurple: '#C0C1FF',
    text: '#E4E1ED',
    textSecondary: '#CBC3D7',
    textMuted: '#958EA0',
    success: '#34D399',
    successSoft: '#132E27',
    warning: '#FFB95F',
    warningSoft: '#332714',
    danger: '#F87171',
    dangerSoft: '#381B1E',
    tabBarBg: '#191922',
    tabBarBorder: '#2D2D38',
    cardShadow: 'rgba(0, 0, 0, 0.4)',
    overlay: 'rgba(0, 0, 0, 0.72)',
    badgeBg: '#292932',
    badgeText: '#D0BCFF',
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
};
