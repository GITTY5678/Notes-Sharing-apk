import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { Repository } from '../database/repository';
import { isSupabaseConfigured, registerSupabaseAutoRefresh, supabase } from '../lib/supabase';
import { parseNoteIdFromUrl } from '../services/shareService';
import { AppTheme, DarkTheme, LightTheme } from '../theme/tokens';
import { ThemeMode, User, UserPreferences } from '../types/models';

interface AppContextValue {
  theme: AppTheme;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
  user: User | null;
  setUser: (u: User | null) => void;
  refreshUser: () => Promise<void>;
  preferences: UserPreferences;
  updatePreference: <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => Promise<void>;
  unreadNotifCount: number;
  bookmarkCount: number;
  dataVersion: number;
  bumpDataVersion: () => void;
  bootReady: boolean;
  logout: () => Promise<void>;
  pendingSharedNoteId: string | null;
  setPendingSharedNoteId: (id: string | null) => void;
}

const defaultPrefs: UserPreferences = {
  themeMode: 'light',
  onboardingCompleted: false,
  pushNotifications: true,
  peerUpvotesNotif: true,
  studyRemindersNotif: true,
  offlineWifiOnly: false,
  aiApiEndpoint: '',
  aiApiKey: '',
  aiModel: 'gpt-4o-mini',
};

const AppContext = createContext<AppContextValue>({
  theme: LightTheme,
  themeMode: 'light',
  setThemeMode: async () => {},
  toggleTheme: async () => {},
  user: null,
  setUser: () => {},
  refreshUser: async () => {},
  preferences: defaultPrefs,
  updatePreference: async () => {},
  unreadNotifCount: 0,
  bookmarkCount: 0,
  dataVersion: 0,
  bumpDataVersion: () => {},
  bootReady: false,
  logout: async () => {},
  pendingSharedNoteId: null,
  setPendingSharedNoteId: () => {},
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const [user, setUser] = useState<User | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(defaultPrefs);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [dataVersion, setDataVersion] = useState(0);
  const [bootReady, setBootReady] = useState(false);
  const [pendingSharedNoteId, setPendingSharedNoteId] = useState<string | null>(null);

  const loadBadges = useCallback(async (u: User | null) => {
    if (!u) {
      setUnreadNotifCount(0);
      setBookmarkCount(0);
      return;
    }
    try {
      const [notifs, bms] = await Promise.all([
        Repository.getNotifications(u.id),
        Repository.getBookmarkedNotes(u.id),
      ]);
      setUnreadNotifCount(notifs.filter(n => !n.isRead).length);
      setBookmarkCount(bms.length);
    } catch {
      // ignore badge errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    registerSupabaseAutoRefresh();
    (async () => {
      try {
        const initialUrl = await Linking.getInitialURL().catch(() => null);
        const initialNoteId = parseNoteIdFromUrl(initialUrl);
        if (active && initialNoteId) {
          setPendingSharedNoteId(initialNoteId);
        }
        await Repository.init();
        const [prefs, sessionUser] = await Promise.all([
          Repository.getPreferences(),
          Repository.getCurrentSessionUser(),
        ]);
        if (!active) return;
        setPreferences(prefs);
        setThemeModeState(prefs.themeMode);
        setUser(sessionUser);
        await loadBadges(sessionUser);
      } finally {
        if (active) setBootReady(true);
      }
    })();

    let unsubscribe: (() => void) | undefined;
    if (isSupabaseConfigured) {
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!active) return;
        if (event === 'SIGNED_OUT' || !session) {
          setUser(null);
          setUnreadNotifCount(0);
          setBookmarkCount(0);
        } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const current = await Repository.getCurrentSessionUser().catch(() => null);
          if (active && current) {
            setUser(current);
            setDataVersion(v => v + 1);
          }
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [loadBadges]);

  useEffect(() => {
    if (bootReady) {
      loadBadges(user);
    }
  }, [user, dataVersion, bootReady, loadBadges]);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    setPreferences(prev => ({ ...prev, themeMode: mode }));
    await Repository.setPreference('themeMode', mode);
  }, []);

  const toggleTheme = useCallback(async () => {
    const next: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    await setThemeMode(next);
  }, [themeMode, setThemeMode]);

  const updatePreference = useCallback(
    async <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
      setPreferences(prev => ({ ...prev, [key]: value }));
      if (key === 'themeMode') {
        setThemeModeState(value as ThemeMode);
      }
      await Repository.setPreference(key, String(value));
    },
    []
  );

  const refreshUser = useCallback(async () => {
    const current = await Repository.getCurrentSessionUser();
    setUser(current);
    setDataVersion(v => v + 1);
  }, []);

  const bumpDataVersion = useCallback(() => {
    setDataVersion(v => v + 1);
  }, []);

  const logout = useCallback(async () => {
    await Repository.logout();
    setUser(null);
    setUnreadNotifCount(0);
    setBookmarkCount(0);
  }, []);

  const theme = themeMode === 'dark' ? DarkTheme : LightTheme;

  return (
    <AppContext.Provider
      value={{
        theme,
        themeMode,
        setThemeMode,
        toggleTheme,
        user,
        setUser,
        refreshUser,
        preferences,
        updatePreference,
        unreadNotifCount,
        bookmarkCount,
        dataVersion,
        bumpDataVersion,
        bootReady,
        logout,
        pendingSharedNoteId,
        setPendingSharedNoteId,
      }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
export const useTheme = () => useContext(AppContext).theme;
