import { profileService } from '../services/profileService';
import { User } from '../types/models';

export const profileRepository = {
  async getById(userId: string): Promise<User | null> {
    return profileService.getProfileById(userId);
  },

  async update(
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
    return profileService.updateProfile(userId, updates);
  },

  async getStats(userId: string) {
    return profileService.getUserStats(userId);
  },

  async isFollowing(followerId: string, authorId: string): Promise<boolean> {
    return profileService.isFollowing(followerId, authorId);
  },

  async toggleFollow(followerId: string, authorId: string): Promise<boolean> {
    return profileService.toggleFollow(followerId, authorId);
  },

  async tipKarma(authorId: string, points = 25): Promise<void> {
    return profileService.tipAuthorKarma(authorId, points);
  },
};
