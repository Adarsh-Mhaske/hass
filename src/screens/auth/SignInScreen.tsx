// =============================================
// HASS - Sign In Screen
// Stitch-inspired dark brutalist design
// =============================================

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Button, Input } from '../../components';
import { Colors, Typography, Spacing, Radius } from '../../theme';
import { supabase } from '../../services/supabase';
import { profileService } from '../../services/profileService';
import * as ExpoLinking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

// Complete any pending browser sessions on web/native
WebBrowser.maybeCompleteAuthSession();

type LoginMethod = 'phone' | 'email';

export default function SignInScreen() {
  const navigation = useNavigation<any>();
  const [method, setMethod] = useState<LoginMethod>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  function validateInputs(): string | null {
    if (method === 'phone') {
      const cleaned = phone.replace(/\D/g, '');
      if (cleaned.length !== 10) {
        return 'Please enter a valid 10-digit mobile number (e.g. 9876543210)';
      }
    } else {
      if (!email.includes('@') || email.length < 5) {
        return 'Please enter a valid email address';
      }
      if (password.length < 6) {
        return 'Password must be at least 6 characters';
      }
    }
    return null;
  }

  async function handleSignIn() {
    const error = validateInputs();
    if (error) {
      Alert.alert('Invalid Input', error);
      return;
    }

    setLoading(true);
    try {
      if (method === 'phone') {
        const rawDigits = phone.replace(/\D/g, '');
        const formattedPhone = `+91${rawDigits}`;
        const { error: otpError } = await supabase.auth.signInWithOtp({
          phone: formattedPhone,
          options: { channel: 'sms' },
        });
        if (otpError) {
          throw otpError;
        }
        Alert.alert('OTP Sent', `Verification code sent to +91 ${rawDigits}`);
        navigation.navigate('OTP', { phone: formattedPhone, mode: 'signin' });
      } else {
        // Email password flow
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (signInError) throw signInError;
        // Navigation handled by auth state in App.tsx
      }
    } catch (error: any) {
      const msg = error.message || 'Please try again';
      if (method === 'phone' && (msg.includes('sms') || msg.includes('provider') || msg.includes('disabled') || msg.includes('configured'))) {
        Alert.alert(
          'Phone Sign-In Note',
          'Phone OTP service requires SMS configuration in Supabase Dashboard. You can also sign in instantly using Email & Password.',
          [
            { text: 'Switch to Email', onPress: () => setMethod('email') },
            { text: 'OK' },
          ]
        );
      } else {
        Alert.alert('Sign In Failed', msg);
      }
    } finally {
      setLoading(false);
    }
  }

  function handlePhoneChange(text: string) {
    const digitsOnly = text.replace(/\D/g, '').slice(0, 10);
    setPhone(digitsOnly);
  }

  async function processOAuthCallbackUrl(callbackUrl: string) {
    try {
      // 1. PKCE Authorization Code flow
      const codeMatch = callbackUrl.match(/[?&]code=([^&#]+)/);
      if (codeMatch) {
        const code = decodeURIComponent(codeMatch[1]);
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
        if (data?.session?.user) {
          await profileService.syncProfileFromAuthUser(data.session.user);
        }
        return;
      }

      // 2. Implicit Flow tokens in hash or query
      const accessMatch = callbackUrl.match(/[?&#]access_token=([^&#]+)/);
      const refreshMatch = callbackUrl.match(/[?&#]refresh_token=([^&#]+)/);
      if (accessMatch && refreshMatch) {
        const access_token = decodeURIComponent(accessMatch[1]);
        const refresh_token = decodeURIComponent(refreshMatch[1]);
        const { data, error } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });
        if (error) throw error;
        if (data?.session?.user) {
          await profileService.syncProfileFromAuthUser(data.session.user);
        }
        return;
      }

      // 3. Error parameter in URL
      const errorMatch =
        callbackUrl.match(/[?&#]error_description=([^&#]+)/) ||
        callbackUrl.match(/[?&#]error=([^&#]+)/);
      if (errorMatch) {
        const decodedErr = decodeURIComponent(errorMatch[1]).replace(/\+/g, ' ');
        throw new Error(decodedErr);
      }
    } catch (err: any) {
      console.error('Error processing OAuth callback:', err);
      throw err;
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    try {
      const redirectUrl = ExpoLinking.createURL('auth/callback');

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data?.url) {
        throw new Error('Could not initialize Google authentication session.');
      }

      // Use WebBrowser.openAuthSessionAsync for secure in-app browser sheet
      // This prevents browser crash (ERR_UNKNOWN_URL_SCHEME) and captures redirect back safely
      let result: any = null;
      try {
        result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
      } catch (wbErr) {
        console.warn('WebBrowser native module fallback:', wbErr);
        // Fallback for old APK builds where expo-web-browser native module is not yet compiled
        if (data?.url) {
          await Linking.openURL(data.url);
        }
        return;
      }

      if (result && result.type === 'success' && result.url) {
        await processOAuthCallbackUrl(result.url);
      } else if (result && (result.type === 'cancel' || result.type === 'dismiss')) {
        // User closed or dismissed the login window
        console.log('Google Sign-In dismissed by user');
      }
    } catch (err: any) {
      console.warn('Google sign in error:', err);
      const isNetworkError =
        err?.message?.includes('Network request failed') ||
        err?.message?.includes('Failed to fetch');
      const errorMsg = isNetworkError
        ? 'Could not reach Supabase backend. Please verify your Supabase project is active (unpaused).'
        : (err?.message || 'Google authentication encountered an issue.');

      Alert.alert(
        'Google Authentication',
        `${errorMsg}\n\nWould you like to use Quick Demo Sign-In instead?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Quick Demo Sign-In', onPress: handleDemoLogin },
        ]
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAppleSignIn() {
    Alert.alert('Apple Sign-In', 'Apple ID Sign-In is enabled for iOS production builds.');
  }

  async function handleDemoLogin() {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: 'demo@hass.local',
        password: 'HassDemo@123',
      });
      if (error) {
        // Try sign up if demo account doesn't exist yet
        await supabase.auth.signUp({
          email: 'demo@hass.local',
          password: 'HassDemo@123',
          options: {
            data: { name: 'Adarsh', phone: '+918390819641' },
          },
        });
      }
    } catch (e) {
      console.warn('Demo login note:', e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Text style={styles.logoIcon}>🛡️</Text>
            </View>
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>Sign in to access HASS emergency system</Text>
          </View>

          {/* Method Toggle */}
          <View style={styles.methodToggle}>
            <TouchableOpacity
              style={[styles.methodButton, method === 'phone' && styles.methodButtonActive]}
              onPress={() => setMethod('phone')}
            >
              <Text style={[styles.methodButtonText, method === 'phone' && styles.methodButtonTextActive]}>
                Phone
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.methodButton, method === 'email' && styles.methodButtonActive]}
              onPress={() => setMethod('email')}
            >
              <Text style={[styles.methodButtonText, method === 'email' && styles.methodButtonTextActive]}>
                Email
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {method === 'phone' ? (
              <Input
                label="Mobile Number"
                placeholder="10-digit mobile number"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={handlePhoneChange}
                leftIcon="🇮🇳 +91"
                maxLength={10}
                hint="We will send a 6-digit verification code"
                autoComplete="tel"
              />
            ) : (
              <>
                <Input
                  label="Email"
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  leftIcon="✉️"
                  autoCapitalize="none"
                  autoComplete="email"
                />
                <Input
                  label="Password"
                  placeholder="Enter password"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  leftIcon="🔒"
                  rightIcon={showPassword ? '🙈' : '👁️'}
                  onRightIconPress={() => setShowPassword(!showPassword)}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.forgotPassword}
                  onPress={() => navigation.navigate('ForgotPassword')}
                >
                  <Text style={styles.forgotPasswordText}>Forgot password?</Text>
                </TouchableOpacity>
              </>
            )}

            <Button
              title={loading ? 'Signing in...' : method === 'phone' ? 'Send OTP' : 'Sign In'}
              onPress={handleSignIn}
              disabled={loading}
              loading={loading}
              fullWidth
              size="large"
              style={styles.signInButton}
            />
          </View>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Social */}
          <View style={styles.socialRow}>
            <TouchableOpacity style={styles.socialButton} onPress={handleGoogleSignIn}>
              <Text style={styles.socialIcon}>G</Text>
              <Text style={styles.socialLabel}>Google</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.socialButton} onPress={handleAppleSignIn}>
              <Text style={styles.socialIcon}></Text>
              <Text style={styles.socialLabel}>Apple</Text>
            </TouchableOpacity>
          </View>

          {/* Quick Demo Access Button */}
          <TouchableOpacity
            style={{
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: Radius.md,
              backgroundColor: '#1E293B',
              borderWidth: 1,
              borderColor: '#334155',
              alignItems: 'center',
              marginTop: Spacing.sm,
              marginBottom: Spacing.base,
            }}
            onPress={handleDemoLogin}
          >
            <Text style={{ color: '#38BDF8', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 }}>
              ⚡ 1-TAP QUICK DEMO SIGN-IN
            </Text>
          </TouchableOpacity>

          {/* Sign Up Link */}
          <View style={styles.signUpRow}>
            <Text style={styles.signUpText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
              <Text style={styles.signUpLink}>Sign Up</Text>
            </TouchableOpacity>
          </View>

          {/* Copyright */}
          <Text style={{ textAlign: 'center', color: '#64748B', fontSize: 12, fontWeight: '700', marginTop: Spacing.xl }}>
            Created by AM
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  logoContainer: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.outline,
  },
  logoIcon: {
    fontSize: 36,
  },
  title: {
    ...Typography.headlineLarge,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  methodToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: Radius.md,
    padding: 4,
    marginBottom: Spacing.lg,
  },
  methodButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: Radius.sm,
  },
  methodButtonActive: {
    backgroundColor: Colors.secondary,
  },
  methodButtonText: {
    ...Typography.labelLarge,
    color: Colors.onSurfaceVariant,
  },
  methodButtonTextActive: {
    color: Colors.onPrimary,
  },
  form: {
    marginBottom: Spacing.lg,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginTop: -Spacing.sm,
    marginBottom: Spacing.base,
  },
  forgotPasswordText: {
    ...Typography.labelLarge,
    color: Colors.secondary,
  },
  signInButton: {
    marginTop: Spacing.sm,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.divider,
  },
  dividerText: {
    ...Typography.labelCaps,
    color: Colors.onSurfaceVariant,
    marginHorizontal: Spacing.base,
  },
  socialRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
  },
  socialIcon: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.onSurface,
    marginRight: Spacing.sm,
  },
  socialLabel: {
    ...Typography.labelLarge,
    color: Colors.onSurface,
  },
  signUpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.base,
  },
  signUpText: {
    ...Typography.bodyMedium,
    color: Colors.onSurfaceVariant,
  },
  signUpLink: {
    ...Typography.bodyMedium,
    color: Colors.secondary,
    fontWeight: '700',
  },
});
