import React, { useEffect } from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme as NavDarkTheme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../components/Icons';
import { useApp, useTheme } from '../context/AppContext';
import { parseNoteIdFromUrl } from '../services/shareService';
import { MainTabParamList, RootStackParamList } from './types';

import { SplashScreen } from '../screens/auth/SplashScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { SignUpScreen } from '../screens/auth/SignUpScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { SearchResultsScreen } from '../screens/notes/SearchResultsScreen';
import { NoteDetailsScreen } from '../screens/notes/NoteDetailsScreen';
import { UploadNoteScreen } from '../screens/notes/UploadNoteScreen';
import { SavedOfflineScreen } from '../screens/notes/SavedOfflineScreen';
import { MyUploadsScreen } from '../screens/notes/MyUploadsScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { ProfileSettingsScreen } from '../screens/profile/ProfileSettingsScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { AuthorProfileScreen } from '../screens/profile/AuthorProfileScreen';
import { SharedNotesScreen } from '../screens/profile/SharedNotesScreen';
import { AICopilotHubScreen } from '../screens/ai/AICopilotHubScreen';
import { AIFlashcardsScreen } from '../screens/ai/AIFlashcardsScreen';
import { AIQuizSimplifierScreen } from '../screens/ai/AIQuizSimplifierScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const EmptyComponent = () => null;

const NoteNestTabBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const tabIcons: Record<string, IconName> = {
    HomeTab: 'home',
    ExploreTab: 'compass',
    SavedTab: 'bookmark',
    ProfileTab: 'user',
  };

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: theme.colors.tabBarBg,
          borderTopColor: theme.colors.tabBarBorder,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}>
      {state.routes.map((route, index) => {
        if (route.name === 'UploadPlaceholder') {
          return (
            <TouchableOpacity
              key={route.key}
              activeOpacity={0.86}
              accessibilityLabel="Upload Note"
              onPress={() => navigation.getParent()?.navigate('UploadNote')}
              style={[
                styles.fab,
                {
                  backgroundColor: theme.isDark ? '#7C3AED' : '#3A2FD0',
                  shadowColor: '#3A2FD0',
                },
              ]}>
              <Icon name="plus" size={26} color="#FFFFFF" strokeWidth={2.5} />
            </TouchableOpacity>
          );
        }

        const focused = state.index === index;
        const iconName = tabIcons[route.name] ?? 'home';
        return (
          <TouchableOpacity
            key={route.key}
            activeOpacity={0.75}
            onPress={() => navigation.navigate(route.name)}
            style={styles.tabItem}>
            <View
              style={[
                styles.tabIconWrap,
                focused && { backgroundColor: theme.colors.primarySoft },
              ]}>
              <Icon
                name={iconName}
                size={21}
                color={focused ? theme.colors.primary : theme.colors.textMuted}
              />
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const MainTabs: React.FC = () => {
  return (
    <Tab.Navigator
      tabBar={props => <NoteNestTabBar {...props} />}
      screenOptions={{ headerShown: false }}>
      <Tab.Screen name="HomeTab" component={HomeScreen} />
      <Tab.Screen name="ExploreTab" component={SearchResultsScreen} />
      <Tab.Screen name="UploadPlaceholder" component={EmptyComponent} />
      <Tab.Screen name="SavedTab" component={SavedOfflineScreen} />
      <Tab.Screen name="ProfileTab" component={ProfileSettingsScreen} />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const theme = useTheme();
  const { user, setPendingSharedNoteId } = useApp();

  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      const noteId = parseNoteIdFromUrl(url);
      if (!noteId) return;
      if (user && navigationRef.isReady()) {
        navigationRef.navigate('NoteDetails', { noteId });
      } else {
        setPendingSharedNoteId(noteId);
      }
    });
    return () => sub.remove();
  }, [user, setPendingSharedNoteId]);
  const navTheme = theme.isDark
    ? {
        ...NavDarkTheme,
        colors: {
          ...NavDarkTheme.colors,
          background: theme.colors.bg,
          card: theme.colors.surface,
          text: theme.colors.text,
          border: theme.colors.border,
          primary: theme.colors.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: theme.colors.bg,
          card: theme.colors.surface,
          text: theme.colors.text,
          border: theme.colors.border,
          primary: theme.colors.primary,
        },
      };

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}>
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="NoteDetails" component={NoteDetailsScreen} />
        <Stack.Screen name="UploadNote" component={UploadNoteScreen} />
        <Stack.Screen name="MyUploads" component={MyUploadsScreen} />
        <Stack.Screen name="SharedNotes" component={SharedNotesScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="AuthorProfile" component={AuthorProfileScreen} />
        <Stack.Screen name="AICopilotHub" component={AICopilotHubScreen} />
        <Stack.Screen name="AIFlashcards" component={AIFlashcardsScreen} />
        <Stack.Screen name="AIQuizSimplifier" component={AIQuizSimplifierScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrap: {
    width: 44,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -24,
    elevation: 6,
  },
});
