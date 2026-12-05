import { isSupabaseConfigured } from '../lib/supabase';
import { authService } from '../services/authService';
import { User } from '../types/models';

export const authRepository = {
  isRemoteEnabled(): boolean {
    return isSupabaseConfigured;
  },

  async getSessionUser(): Promise<User | null> {
    if (!isSupabaseConfigured) return null;
    return authService.getCurrentUser();
  },

  async login(email: string, password: string): Promise<User> {
    return authService.login(email, password);
  },

  async signUp(input: {
    fullName: string;
    email: string;
    phone?: string;
    department: string;
    password: string;
  }): Promise<{ user: User; requiresEmailVerification: boolean }> {
    return authService.signUp(input);
  },

  async sendPasswordResetEmail(email: string): Promise<void> {
    return authService.sendPasswordResetEmail(email);
  },

  async verifyRecoveryOtp(email: string, token: string): Promise<void> {
    return authService.verifyRecoveryOtp(email, token);
  },

  async updatePassword(newPassword: string): Promise<void> {
    return authService.updatePassword(newPassword);
  },

  async logout(): Promise<void> {
    if (!isSupabaseConfigured) return;
    await authService.logout();
  },
};
