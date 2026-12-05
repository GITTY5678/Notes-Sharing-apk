import { supabase } from '../lib/supabase';
import { NotificationItem } from '../types/models';

export const notificationService = {
  async getNotifications(userId: string): Promise<NotificationItem[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];

    return data.map(r => ({
      id: r.id,
      userId: r.user_id,
      category: r.notification_type,
      badgeText: r.badge_text,
      title: r.title,
      body: r.message,
      noteId: r.note_id,
      isRead: r.is_read,
      createdAt: r.created_at,
    }));
  },

  async markRead(id: string): Promise<void> {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  },

  async markAllRead(userId: string): Promise<void> {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
  },

  async dismiss(id: string): Promise<void> {
    await supabase.from('notifications').delete().eq('id', id);
  },
};
