import { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { Database } from '../types/database.types';
import { User } from '../types/models';
import { storageService } from './storageService';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

const AVATAR_COLORS = ['#3A2FD0', '#7C3AED', '#059669', '#D97706', '#2563EB'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorForId(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export function mapProfileRowToUser(row: ProfileRow): User {
  return {
    id: row.id,
    fullName: row.full_name || row.email.split('@')[0] || 'Student',
    handle: row.handle || `@${(row.email.split('@')[0] || 'student').slice(0, 14)}`,
    email: row.email,
    phone: row.phone,
    passwordHash: '', // Passwords are managed exclusively by Supabase Auth
    department: row.department,
    university: row.university,
    semester: row.semester,
    bio: row.bio,
    avatarUri: row.avatar_url,
    avatarInitials: getInitials(row.full_name || row.email),
    avatarColor: colorForId(row.id),
    githubUrl: row.github_url,
    linkedinUrl: row.linkedin_url,
    websiteUrl: row.website_url,
    isVerified: row.is_verified,
    rankLabel: row.rank_label,
    karmaPoints: row.karma_points,
    studyStreak: row.study_streak,
    createdAt: row.created_at,
  };
}

export const profileService = {
  async getProfileById(userId: string): Promise<User | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return mapProfileRowToUser(data);
  },

  async ensureProfileForAuthUser(
    authUser: SupabaseAuthUser,
    fallback?: { fullName?: string; phone?: string; department?: string }
  ): Promise<User> {
    const existing = await this.getProfileById(authUser.id);
    if (existing) return existing;

    const fullName =
      fallback?.fullName ||
      String(authUser.user_metadata?.full_name ?? '') ||
      (authUser.email ? authUser.email.split('@')[0] : 'Student');
    const handle = `@${fullName.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 14)}_${authUser.id.slice(0, 4)}`;

    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: authUser.id,
          full_name: fullName,
          handle,
          email: authUser.email ?? '',
          phone: fallback?.phone ?? String(authUser.user_metadata?.phone ?? ''),
          department:
            fallback?.department ??
            String(authUser.user_metadata?.department ?? 'Mechanical Engineering, B.Tech'),
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (error || !data) {
      return {
        id: authUser.id,
        fullName,
        handle,
        email: authUser.email ?? '',
        phone: fallback?.phone ?? '',
        passwordHash: '',
        department: fallback?.department ?? 'Mechanical Engineering, B.Tech',
        university: 'Campus University',
        semester: 'Semester 4',
        bio: '',
        avatarUri: null,
        avatarInitials: getInitials(fullName),
        avatarColor: colorForId(authUser.id),
        githubUrl: '',
        linkedinUrl: '',
        websiteUrl: '',
        isVerified: true,
        rankLabel: 'Verified Student',
        karmaPoints: 100,
        studyStreak: 1,
        createdAt: authUser.created_at ?? new Date().toISOString(),
      };
    }

    return mapProfileRowToUser(data);
  },

  async updateProfile(
    userId: string,
    updates: {
      fullName: string;
      handle: string;
      email: string;
      phone: string;
      department: string;
      semester: string;
      bio: string;
      avatarUri: string | null;
      githubUrl: string;
      linkedinUrl: string;
      websiteUrl: string;
    }
  ): Promise<User> {
    let finalAvatarUrl = updates.avatarUri;
    if (finalAvatarUrl && finalAvatarUrl.startsWith('file://')) {
      finalAvatarUrl = await storageService.uploadAvatar(userId, finalAvatarUrl);
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: updates.fullName.trim(),
        handle: updates.handle.trim(),
        email: updates.email.trim().toLowerCase(),
        phone: updates.phone.trim(),
        department: updates.department.trim(),
        semester: updates.semester.trim(),
        bio: updates.bio.trim(),
        avatar_url: finalAvatarUrl,
        github_url: updates.githubUrl.trim(),
        linkedin_url: updates.linkedinUrl.trim(),
        website_url: updates.websiteUrl.trim(),
      })
      .eq('id', userId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to update profile');
    }
    return mapProfileRowToUser(data);
  },

  async getUserStats(userId: string): Promise<{
    notesShared: number;
    totalUpvotes: number;
    totalViews: number;
    totalDownloads: number;
    avgRating: number;
  }> {
    const { data, error } = await supabase
      .from('notes')
      .select('total_upvotes, total_views, total_downloads, average_rating')
      .eq('user_id', userId);

    if (error || !data) {
      return { notesShared: 0, totalUpvotes: 0, totalViews: 0, totalDownloads: 0, avgRating: 0 };
    }

    const notesShared = data.length;
    const totalUpvotes = data.reduce((sum, r) => sum + Number(r.total_upvotes ?? 0), 0);
    const totalViews = data.reduce((sum, r) => sum + Number(r.total_views ?? 0), 0);
    const totalDownloads = data.reduce((sum, r) => sum + Number(r.total_downloads ?? 0), 0);
    const rated = data.filter(r => Number(r.average_rating ?? 0) > 0);
    const avgRating =
      rated.length > 0
        ? Number((rated.reduce((s, r) => s + Number(r.average_rating), 0) / rated.length).toFixed(1))
        : 0;

    return { notesShared, totalUpvotes, totalViews, totalDownloads, avgRating };
  },

  async isFollowing(followerId: string, authorId: string): Promise<boolean> {
    const { data } = await supabase
      .from('follows')
      .select('follower_id')
      .eq('follower_id', followerId)
      .eq('author_id', authorId)
      .maybeSingle();
    return Boolean(data);
  },

  async toggleFollow(followerId: string, authorId: string): Promise<boolean> {
    const following = await this.isFollowing(followerId, authorId);
    if (following) {
      await supabase
        .from('follows')
        .delete()
        .eq('follower_id', followerId)
        .eq('author_id', authorId);
      return false;
    }
    await supabase
      .from('follows')
      .upsert({ follower_id: followerId, author_id: authorId }, { onConflict: 'follower_id,author_id' });
    return true;
  },

  async tipAuthorKarma(authorId: string, points = 25): Promise<void> {
    await supabase.rpc('tip_author_karma', { p_author_id: authorId, p_points: points });
  },
};
