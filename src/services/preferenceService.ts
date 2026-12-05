import { supabase } from '../lib/supabase';
import { ThemeMode } from '../types/models';

export interface RemotePreferences {
  theme: ThemeMode;
  notificationsEnabled: boolean;
  peerUpvotesNotif: boolean;
  studyRemindersNotif: boolean;
  offlineWifiOnly: boolean;
  customTimerPresets: number[];
}

export const preferenceService = {
  async getPreferences(userId: string): Promise<RemotePreferences | null> {
    const { data, error } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;

    return {
      theme: data.theme === 'dark' ? 'dark' : 'light',
      notificationsEnabled: data.notifications_enabled,
      peerUpvotesNotif: data.peer_upvotes_notif,
      studyRemindersNotif: data.study_reminders_notif,
      offlineWifiOnly: data.offline_wifi_only,
      customTimerPresets: Array.isArray(data.custom_timer_presets)
        ? data.custom_timer_presets
        : [15, 25, 45, 60],
    };
  },

  async upsertPreference(
    userId: string,
    patch: Partial<{
      theme: ThemeMode;
      notifications_enabled: boolean;
      peer_upvotes_notif: boolean;
      study_reminders_notif: boolean;
      offline_wifi_only: boolean;
      custom_timer_presets: number[];
    }>
  ): Promise<void> {
    await supabase
      .from('user_preferences')
      .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' });
  },
};
