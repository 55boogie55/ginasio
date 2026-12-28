import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import HojeScreen from './src/screens/HojeScreen';
import TreinoScreen from './src/screens/TreinoScreen';
import NutricaoScreen from './src/screens/NutricaoScreen';
import ProgressoScreen from './src/screens/ProgressoScreen';
import PerfilScreen from './src/screens/PerfilScreen';

const Tab = createBottomTabNavigator();

const appTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0F172A',
    card: '#0F172A',
    border: '#1E293B',
    text: '#F8FAFC',
    primary: '#22C55E',
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <NavigationContainer theme={appTheme}>
        <Tab.Navigator
          initialRouteName="Treino"
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: '#22C55E',
            tabBarInactiveTintColor: '#94A3B8',
            tabBarStyle: {
              backgroundColor: '#0F172A',
              borderTopColor: '#1E293B',
            },
            tabBarIcon: ({ focused, color, size }) => {
              let iconName = 'ellipse';
              if (route.name === 'Hoje') {
                iconName = focused ? 'home' : 'home-outline';
              } else if (route.name === 'Treino') {
                iconName = focused ? 'barbell' : 'barbell-outline';
              } else if (route.name === 'Nutricao') {
                iconName = focused ? 'restaurant' : 'restaurant-outline';
              } else if (route.name === 'Progresso') {
                iconName = focused ? 'trending-up' : 'trending-up-outline';
              } else if (route.name === 'Perfil') {
                iconName = focused ? 'person' : 'person-outline';
              }
              return <Ionicons name={iconName} size={size} color={color} />;
            },
          })}
        >
          <Tab.Screen name="Hoje" component={HojeScreen} />
          <Tab.Screen name="Treino" component={TreinoScreen} />
          <Tab.Screen
            name="Nutricao"
            component={NutricaoScreen}
            options={{ title: 'Nutrição' }}
          />
          <Tab.Screen name="Progresso" component={ProgressoScreen} />
          <Tab.Screen name="Perfil" component={PerfilScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
