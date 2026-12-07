// =============================================
// HASS - Main App Entry (APK-Safe)
// Stitch-inspired dark brutalist design
// =============================================

import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, StatusBar, Image } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { HASSProvider } from './src/context/HASSContext';
import { Colors } from './src/theme';
import { supabase } from './src/services/supabase';
import { profileService } from './src/services/profileService';
import { notificationService } from './src/services/notifications';
import { offlineQueue } from './src/services/offlineQueue';

// Ensure browser OAuth completions are handled safely
WebBrowser.maybeCompleteAuthSession();

import {
  SignInScreen,
  SignUpScreen,
  OTPScreen,
  ForgotPasswordScreen,
  HomeMainScreen,
  SOSMainScreen,
  ContactsMainScreen,
  HistoryMainScreen,
  SettingsMainScreen,
  CheckInScreen,
  SafetyMapScreen,
} from './src/screens';

const Stack = createNativeStackNavigator();

// Navigation theme (dark)
const NavTheme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.secondary,
    background: Colors.background,
    card: Colors.background,
    text: Colors.onSurface,
    border: Colors.outline,
    notification: Colors.secondary,
  },
};

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isSplashLoading, setIsSplashLoading] = useState(true);

  useEffect(() => {
    checkAuthState();
    const cleanup = setupAuthListener();

    // Show App Logo and branding for 2 seconds on app launch
    const splashTimer = setTimeout(() => {
      setIsSplashLoading(false);
    }, 2000);

    // Handle deep link OAuth callback from Google
    const handleUrl = (event: { url: string }) => {
      createSessionFromUrl(event.url);
    };
    const linkingSub = Linking.addEventListener('url', handleUrl);
    Linking.getInitialURL().then((url) => {
      if (url) createSessionFromUrl(url);
    });

    return () => {
      if (cleanup && typeof cleanup === 'function') {
        cleanup();
      }
      linkingSub.remove();
      clearTimeout(splashTimer);
    };
  }, []);

  async function createSessionFromUrl(url: string) {
    try {
      // 1. PKCE Authorization Code flow
      const codeMatch = url.match(/[?&]code=([^&#]+)/);
      if (codeMatch) {
        const code = decodeURIComponent(codeMatch[1]);
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          console.warn('OAuth exchangeCodeForSession error:', error);
        } else if (data?.session?.user) {
          await profileService.syncProfileFromAuthUser(data.session.user);
          setIsAuthenticated(true);
        }
        return;
      }

      // 2. Implicit Flow tokens in hash or query
      const accessMatch = url.match(/[?&#]access_token=([^&#]+)/);
      const refreshMatch = url.match(/[?&#]refresh_token=([^&#]+)/);

      if (accessMatch && refreshMatch) {
        const access_token = decodeURIComponent(accessMatch[1]);
        const refresh_token = decodeURIComponent(refreshMatch[1]);
        const { data, error } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });
        if (!error && data?.session?.user) {
          await profileService.syncProfileFromAuthUser(data.session.user);
          setIsAuthenticated(true);
        }
      }
    } catch (e) {
      console.warn('Deep link session parsing note:', e);
    }
  }

  async function checkAuthState() {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      setIsAuthenticated(!!session);
      if (session?.user) {
        await profileService.syncProfileFromAuthUser(session.user);
        await initializeApp();
      }
    } catch (error) {
      console.error('Auth check error:', error);
      setIsAuthenticated(false);
    }
  }

  function setupAuthListener() {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        setIsAuthenticated(true);
        await profileService.syncProfileFromAuthUser(session.user);
        await initializeApp();
      } else if (event === 'SIGNED_OUT') {
        await profileService.clearCachedProfile();
        setIsAuthenticated(false);
      }
    });
    return () => {
      subscription?.unsubscribe();
    };
  }

  async function initializeApp() {
    try {
      // Register for push notifications safely
      try {
        const fcmToken = await notificationService.registerForPushNotifications();
        if (fcmToken) {
          await notificationService.saveFCMToken(fcmToken);
        }
      } catch (fcmErr) {
        console.warn('Push notification init note:', fcmErr);
      }

      // Process offline queue safely
      try {
        await offlineQueue.processQueue();
      } catch (queueErr) {
        console.warn('Offline queue init note:', queueErr);
      }
    } catch (error) {
      console.error('App init error:', error);
    }
  }

  // Opening Splash / Branding Screen with App Logo
  if (isAuthenticated === null || isSplashLoading) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#0A0A0A" />
        <View style={styles.splashContent}>
          <View style={styles.splashLogoWrapper}>
            <Image
              source={require('./assets/icon.png')}
              style={styles.splashLogoImage}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.splashTitle}>HASS</Text>
          <Text style={styles.splashSubtitle}>PERSONAL SAFETY ENGINE</Text>
          <ActivityIndicator size="small" color="#E21E49" style={{ marginTop: 28 }} />
        </View>

        <View style={styles.splashFooter}>
          <Text style={styles.splashCopyright}>Created by AM</Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <HASSProvider>
        <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
        <NavigationContainer theme={NavTheme}>
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Colors.background },
              animation: 'slide_from_right',
            }}
          >
            {!isAuthenticated ? (
              <>
                <Stack.Screen name="SignIn" component={SignInScreen} />
                <Stack.Screen name="SignUp" component={SignUpScreen} />
                <Stack.Screen name="OTP" component={OTPScreen} />
                <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              </>
            ) : (
              <>
                <Stack.Screen name="Home" component={HomeMainScreen} />
                <Stack.Screen
                  name="SOS"
                  component={SOSMainScreen}
                  options={{ animation: 'fade' }}
                />
                <Stack.Screen name="Contacts" component={ContactsMainScreen} />
                <Stack.Screen name="History" component={HistoryMainScreen} />
                <Stack.Screen name="Settings" component={SettingsMainScreen} />
                <Stack.Screen name="CheckIn" component={CheckInScreen} />
                <Stack.Screen name="SafetyMap" component={SafetyMapScreen} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </HASSProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 48,
  },
  splashContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashLogoWrapper: {
    width: 100,
    height: 100,
    borderRadius: 24,
    backgroundColor: '#1E1E24',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#33333D',
    shadowColor: '#E21E49',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  splashLogoImage: {
    width: 72,
    height: 72,
  },
  splashTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 3,
  },
  splashSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 2,
    marginTop: 6,
  },
  splashFooter: {
    alignItems: 'center',
  },
  splashCopyright: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    letterSpacing: 0.5,
  },
});
