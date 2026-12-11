export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          handle: string;
          email: string;
          phone: string;
          avatar_url: string | null;
          bio: string;
          department: string;
          university: string;
          semester: string;
          github_url: string;
          linkedin_url: string;
          website_url: string;
          is_verified: boolean;
          rank_label: string;
          karma_points: number;
          study_streak: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          handle?: string;
          email?: string;
          phone?: string;
          avatar_url?: string | null;
          bio?: string;
          department?: string;
          university?: string;
          semester?: string;
          github_url?: string;
          linkedin_url?: string;
          website_url?: string;
          is_verified?: boolean;
          rank_label?: string;
          karma_points?: number;
          study_streak?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          name: string;
          code: string;
          description: string;
          department: string;
          icon: string;
          color: string;
          is_custom: boolean;
          topic_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code?: string;
          description?: string;
          department?: string;
          icon?: string;
          color?: string;
          is_custom?: boolean;
          topic_count?: number;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['subjects']['Insert']>;
        Relationships: [];
      };
      semesters: {
        Row: {
          id: string;
          semester_number: number;
          name: string;
          short_name: string;
        };
        Insert: {
          id?: string;
          semester_number: number;
          name: string;
          short_name: string;
        };
        Update: Partial<Database['public']['Tables']['semesters']['Insert']>;
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string;
          content_body: string;
          subject_id: string | null;
          semester_id: string | null;
          file_name: string;
          file_path: string;
          file_type: 'PDF' | 'Handwritten' | 'Image' | 'DOC' | 'TXT';
          mime_type: string;
          file_size: number;
          page_count: number;
          topic_tags: string[];
          visibility: 'private' | 'study_group' | 'class' | 'public';
          is_verified: boolean;
          verified_by: string | null;
          is_trending: boolean;
          accent_color: string;
          average_rating: number;
          rating_count: number;
          total_views: number;
          total_downloads: number;
          total_upvotes: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string;
          content_body?: string;
          subject_id?: string | null;
          semester_id?: string | null;
          file_name: string;
          file_path: string;
          file_type?: 'PDF' | 'Handwritten' | 'Image' | 'DOC' | 'TXT';
          mime_type?: string;
          file_size?: number;
          page_count?: number;
          topic_tags?: string[];
          visibility?: 'private' | 'study_group' | 'class' | 'public';
          is_verified?: boolean;
          verified_by?: string | null;
          is_trending?: boolean;
          accent_color?: string;
          average_rating?: number;
          rating_count?: number;
          total_views?: number;
          total_downloads?: number;
          total_upvotes?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['notes']['Insert']>;
        Relationships: [];
      };
      bookmarks: {
        Row: {
          id: string;
          user_id: string;
          note_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          note_id: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['bookmarks']['Insert']>;
        Relationships: [];
      };
      downloads: {
        Row: {
          id: string;
          user_id: string;
          note_id: string;
          local_file_path: string;
          file_size: number;
          downloaded_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          note_id: string;
          local_file_path?: string;
          file_size?: number;
          downloaded_at?: string;
        };
        Update: Partial<Database['public']['Tables']['downloads']['Insert']>;
        Relationships: [];
      };
      ratings: {
        Row: {
          id: string;
          user_id: string;
          note_id: string;
          rating: number;
          upvoted: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          note_id: string;
          rating?: number;
          upvoted?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['ratings']['Insert']>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          message: string;
          notification_type: 'verification' | 'reputation' | 'collaboration' | 'system';
          badge_text: string;
          note_id: string | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          message?: string;
          notification_type?: 'verification' | 'reputation' | 'collaboration' | 'system';
          badge_text?: string;
          note_id?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['notifications']['Insert']>;
        Relationships: [];
      };
      flashcards: {
        Row: {
          id: string;
          user_id: string;
          note_id: string;
          tag: string;
          question: string;
          hint: string;
          answer: string;
          formula: string | null;
          status: 'due' | 'learning' | 'mastered';
          review_count: number;
          is_bookmarked: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          note_id: string;
          tag?: string;
          question: string;
          hint?: string;
          answer: string;
          formula?: string | null;
          status?: 'due' | 'learning' | 'mastered';
          review_count?: number;
          is_bookmarked?: boolean;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['flashcards']['Insert']>;
        Relationships: [];
      };
      quiz_results: {
        Row: {
          id: string;
          user_id: string;
          note_id: string;
          note_title: string;
          total_questions: number;
          correct_answers: number;
          score: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          note_id: string;
          note_title?: string;
          total_questions: number;
          correct_answers: number;
          score: number;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['quiz_results']['Insert']>;
        Relationships: [];
      };
      user_preferences: {
        Row: {
          id: string;
          user_id: string;
          theme: 'light' | 'dark';
          notifications_enabled: boolean;
          peer_upvotes_notif: boolean;
          study_reminders_notif: boolean;
          offline_wifi_only: boolean;
          custom_timer_presets: number[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          theme?: 'light' | 'dark';
          notifications_enabled?: boolean;
          peer_upvotes_notif?: boolean;
          study_reminders_notif?: boolean;
          offline_wifi_only?: boolean;
          custom_timer_presets?: number[];
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['user_preferences']['Insert']>;
        Relationships: [];
      };
      follows: {
        Row: {
          follower_id: string;
          author_id: string;
          created_at: string;
        };
        Insert: {
          follower_id: string;
          author_id: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['follows']['Insert']>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      increment_note_views: {
        Args: { p_note_id: string };
        Returns: undefined;
      };
      increment_note_downloads: {
        Args: { p_note_id: string };
        Returns: undefined;
      };
      tip_author_karma: {
        Args: { p_author_id: string; p_points?: number };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
