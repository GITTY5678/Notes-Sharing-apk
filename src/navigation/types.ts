import { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  HomeTab: undefined;
  ExploreTab:
    | {
        initialQuery?: string;
        initialSubjectId?: string;
        initialSemesterId?: string;
        initialAuthorId?: string;
        initialAuthorName?: string;
      }
    | undefined;
  UploadPlaceholder: undefined;
  SavedTab: { initialTab?: 'bookmarked' | 'offline' | 'plan' } | undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  NoteDetails: { noteId: string };
  UploadNote: { editNoteId?: string } | undefined;
  MyUploads: undefined;
  SharedNotes: undefined;
  Notifications: undefined;
  EditProfile: undefined;
  AuthorProfile: { authorId: string };
  AICopilotHub: { noteId?: string } | undefined;
  AIFlashcards: { noteId?: string } | undefined;
  AIQuizSimplifier: { noteId?: string; initialTab?: 'quiz' | 'simplifier' } | undefined;
};
