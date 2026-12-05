import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { User } from '../types/models';
import { profileService } from './profileService';

export const authService = {
  async getSession(): Promise<Session | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return data.session;
  },

  async getCurrentUser(): Promise<User | null> {
    const session = await this.getSession();
    if (!session?.user) return null;
    const profile = await profileService.getProfileById(session.user.id);
    if (profile) return profile;

    // Fallback construct if trigger hasn't flushed yet
    return profileService.ensureProfileForAuthUser(session.user);
  },

  async signUp(input: {
    fullName: string;
    email: string;
    phone?: string;
    department: string;
    password: string;
  }): Promise<{ user: User; requiresEmailVerification: boolean }> {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
          phone: input.phone?.trim() ?? '',
          department: input.department.trim(),
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }
    if (!data.user) {
      throw new Error('Account creation succeeded but no user record was returned.');
    }

    const requiresEmailVerification = !data.session;
    const profile = await profileService.ensureProfileForAuthUser(data.user, {
      fullName: input.fullName.trim(),
      phone: input.phone?.trim() ?? '',
      department: input.department.trim(),
    });

    return { user: profile, requiresEmailVerification };
  },

  async login(email: string, password: string): Promise<User> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      throw new Error(error.message);
    }
    if (!data.user) {
      throw new Error('Authentication failed.');
    }
    const profile = await profileService.getProfileById(data.user.id);
    if (profile) return profile;
    return profileService.ensureProfileForAuthUser(data.user);
  },

  async sendPasswordResetEmail(email: string): Promise<void> {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (error) {
      throw new Error(error.message);
    }
  },

  async verifyRecoveryOtp(email: string, token: string): Promise<void> {
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: 'recovery',
    });
    if (error) {
      throw new Error(error.message);
    }
  },

  async updatePassword(newPassword: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }
  },

  async logout(): Promise<void> {
    await supabase.auth.signOut();
  },
};
