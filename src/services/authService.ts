import { Session } from '@supabase/supabase-js';
import { assertSupabaseConfigured, getSupabaseConfigStatus, supabase } from '../lib/supabase';
import { User } from '../types/models';
import { profileService } from './profileService';

declare const __DEV__: boolean;

function logDevAuthError(action: string, error: { message?: string; status?: number; name?: string }): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const { url } = getSupabaseConfigStatus();
    console.warn(`[NoteNest Auth] ${action} failed`, {
      endpointBase: url,
      status: error.status,
      name: error.name,
      message: error.message,
    });
  }
}

function formatAuthError(error: { message?: string }): string {
  const msg = (error.message ?? '').trim();
  if (!msg) return 'Authentication failed. Please try again.';
  if (msg.toLowerCase().includes('invalid path')) {
    return 'Unable to reach authentication service (invalid server URL configuration).';
  }
  if (msg.toLowerCase().includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (msg.toLowerCase().includes('email not confirmed')) {
    return 'Please verify your email address from the confirmation link before signing in.';
  }
  return msg;
}

export const authService = {
  async getSession(): Promise<Session | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      logDevAuthError('getSession', error);
      return null;
    }
    return data.session;
  },

  async getCurrentUser(): Promise<User | null> {
    const session = await this.getSession();
    if (!session?.user) return null;
    const profile = await profileService.getProfileById(session.user.id);
    if (profile) return profile;

    return profileService.ensureProfileForAuthUser(session.user);
  },

  async signUp(input: {
    fullName: string;
    email: string;
    phone?: string;
    department: string;
    password: string;
  }): Promise<{ user: User; requiresEmailVerification: boolean }> {
    assertSupabaseConfigured();
    const email = input.email.trim().toLowerCase();
    if (!email.includes('@')) {
      throw new Error('Please enter a valid college email address.');
    }

    const { data, error } = await supabase.auth.signUp({
      email,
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
      logDevAuthError('signUp', error);
      throw new Error(formatAuthError(error));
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

  async login(identifier: string, password: string): Promise<User> {
    assertSupabaseConfigured();
    const cleaned = identifier.trim().toLowerCase();
    if (!cleaned.includes('@')) {
      throw new Error('Please sign in using your registered college email address.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleaned,
      password,
    });
    if (error) {
      logDevAuthError('signInWithPassword', error);
      throw new Error(formatAuthError(error));
    }
    if (!data.user) {
      throw new Error('Authentication failed.');
    }
    const profile = await profileService.getProfileById(data.user.id);
    if (profile) return profile;
    return profileService.ensureProfileForAuthUser(data.user);
  },

  async sendPasswordResetEmail(email: string): Promise<void> {
    assertSupabaseConfigured();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (error) {
      logDevAuthError('resetPasswordForEmail', error);
      throw new Error(formatAuthError(error));
    }
  },

  async verifyRecoveryOtp(email: string, token: string): Promise<void> {
    assertSupabaseConfigured();
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: 'recovery',
    });
    if (error) {
      logDevAuthError('verifyRecoveryOtp', error);
      throw new Error(formatAuthError(error));
    }
  },

  async updatePassword(newPassword: string): Promise<void> {
    assertSupabaseConfigured();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      logDevAuthError('updatePassword', error);
      throw new Error(formatAuthError(error));
    }
  },

  async logout(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) {
      logDevAuthError('signOut', error);
    }
  },
};
