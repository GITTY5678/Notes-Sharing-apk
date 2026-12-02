import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useTheme } from './src/context/AppContext';
import { RootNavigator } from './src/navigation/RootNavigator';

const ThemedRoot: React.FC = () => {
  const theme = useTheme();
  return (
    <>
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
      />
      <RootNavigator />
    </>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <ThemedRoot />
      </AppProvider>
    </SafeAreaProvider>
  );
}
