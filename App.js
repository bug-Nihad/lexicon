import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initDb } from './src/db/database';
import WordsScreen    from './src/screens/WordsScreen';
import QuizScreen     from './src/screens/QuizScreen';
import StatsScreen    from './src/screens/StatsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { Colors, Typography } from './src/utils/theme';

const Tab = createBottomTabNavigator();

const TAB_ICONS = { Words: '📝', Quiz: '🃏', Stats: '📊', Settings: '⚙️' };

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initDb().then(() => setReady(true)).catch(console.error);
  }, []);

  if (!ready) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashTitle}>Lexicard</Text>
        <Text style={styles.splashSub}>Loading…</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerStyle: { backgroundColor: Colors.surface, elevation: 0, shadowOpacity: 0 },
            headerTitleStyle: { ...Typography.titleLarge },
            tabBarStyle: { backgroundColor: Colors.surface, borderTopColor: Colors.outlineVar, height: 62 },
            tabBarActiveTintColor: Colors.primary,
            tabBarInactiveTintColor: Colors.onSurfaceDim,
            tabBarLabelStyle: { fontSize: 11, marginBottom: 4 },
            tabBarIcon: ({ focused, size }) => (
              <Text style={{ fontSize: size - 2, opacity: focused ? 1 : 0.6 }}>
                {TAB_ICONS[route.name]}
              </Text>
            ),
          })}
        >
          <Tab.Screen name="Words"    component={WordsScreen}    options={{ title: 'My Words' }} />
          <Tab.Screen name="Quiz"     component={QuizScreen}     options={{ title: 'Quiz' }} />
          <Tab.Screen name="Stats"    component={StatsScreen}    options={{ title: 'Stats' }} />
          <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
  splashTitle: { ...Typography.displayMedium, fontSize: 36, color: Colors.primary, marginBottom: 8 },
  splashSub: { ...Typography.bodyMedium },
});
