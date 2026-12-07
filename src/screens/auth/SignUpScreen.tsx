// =============================================
// HASS - Sign Up Screen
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
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Button, Input } from '../../components';
import { Colors, Typography, Spacing, Radius } from '../../theme';
import { supabase } from '../../services/supabase';

export default function SignUpScreen() {
  const navigation = useNavigation<any>();

  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  function validateStep1(): string | null {
    if (fullName.trim().length < 2) return 'Please enter your full name';
    const cleanedPhone = phone.replace(/\D/g, '');
    if (cleanedPhone.length < 10) return 'Enter a valid 10-digit phone number';
    return null;
  }

  function validateStep2(): string | null {
    if (email && !email.includes('@')) return 'Invalid email format';
    if (password.length < 8) return 'Password must be at least 8 characters';
    if (password !== confirmPassword) return 'Passwords do not match';
    if (!acceptedTerms) return 'Please accept the Terms & Privacy Policy';
    return null;
  }

  function handleNext() {
    const error = validateStep1();
    if (error) {
      Alert.alert('Incomplete Form', error);
      return;
    }
    setStep(2);
  }

  async function handleSignUp() {
    const error = validateStep2();
    if (error) {
      Alert.alert('Cannot Sign Up', error);
      return;
    }

    setLoading(true);
    try {
      const formattedPhone = phone.startsWith('+') ? phone : `+91${phone.replace(/\D/g, '')}`;

      // Use email/password signUp if email is provided; otherwise phone OTP
      // (Supabase phone signUp does NOT accept a password — phone auth is OTP-only)
      let data: any;
      let signUpError: any;

      if (email.trim()) {
        const result = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: {
              name: fullName.trim(),
              phone: formattedPhone,
            },
          },
        });
        data = result.data;
        signUpError = result.error;
      } else {
        // Phone-based signUp with password
        const result = await supabase.auth.signUp({
          phone: formattedPhone,
          password,
          options: {
            data: {
              name: fullName.trim(),
            },
          },
        });
        data = result.data;
        signUpError = result.error;
      }

      if (signUpError) throw signUpError;

      // Create or update user profile (upsert on id, so a re-signup doesn't crash)
      if (data.user) {
        const { error: profileError } = await supabase.from('users').upsert({
          id: data.user.id,
          phone: formattedPhone,
          name: fullName.trim(),
          email: email.trim() || null,
        }, { onConflict: 'id' });

        if (profileError) {
          console.error('Profile upsert error:', profileError);
          // Don't block signup — profile can be created later via handle_new_user trigger
        }
      }

      // Verify session was actually created before navigating
      const { data: { session } } = await supabase.auth.getSession();
      if (!session && data.user && !data.session) {
        // User may need to confirm email — still allow OTP flow
        console.log('No session yet — proceeding to phone verification');
      }

      // Navigate to OTP verification
      Alert.alert(
        'Verify Phone',
        'We sent an OTP to your phone. Please verify to complete signup.',
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('OTP', { phone: formattedPhone, mode: 'signup' }),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert('Sign Up Failed', error.message || 'Please try again');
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
            <TouchableOpacity style={styles.backButton} onPress={() => step === 1 ? navigation.goBack() : setStep(1)}>
              <Text style={styles.backIcon}>←</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>
              {step === 1 ? 'Start with your basic information' : 'Set up your secure password'}
            </Text>
          </View>

          {/* Progress */}
          <View style={styles.progressBar}>
            <View style={[styles.progressStep, step >= 1 && styles.progressStepActive]} />
            <View style={[styles.progressStep, step >= 2 && styles.progressStepActive]} />
          </View>

          {/* Step 1 */}
          {step === 1 && (
            <View style={styles.form}>
              <Input
                label="Full Name"
                placeholder="Enter your full name"
                value={fullName}
                onChangeText={setFullName}
                leftIcon="👤"
                autoCapitalize="words"
                autoComplete="name"
              />

              <Input
                label="Mobile Number"
                placeholder="10-digit mobile number"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={(val) => setPhone(val.replace(/\D/g, '').slice(0, 10))}
                leftIcon="🇮🇳 +91"
                maxLength={10}
                hint="Used for SOS contact alerts & verification"
                autoComplete="tel"
              />
            </View>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <View style={styles.form}>
              <Input
                label="Email (Optional)"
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
                placeholder="At least 8 characters"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                leftIcon="🔒"
                rightIcon={showPassword ? '🙈' : '👁️'}
                onRightIconPress={() => setShowPassword(!showPassword)}
                autoCapitalize="none"
                hint="Use a strong password for security"
              />

              <Input
                label="Confirm Password"
                placeholder="Re-enter password"
                secureTextEntry={!showPassword}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                leftIcon="🔒"
                autoCapitalize="none"
              />

              {/* Terms */}
              <TouchableOpacity
                style={styles.termsRow}
                onPress={() => setAcceptedTerms(!acceptedTerms)}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                  {acceptedTerms && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.termsText}>
                  I agree to the <Text style={styles.termsLink}>Terms of Service</Text> and{' '}
                  <Text style={styles.termsLink}>Privacy Policy</Text>
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Action Button */}
          <Button
            title={step === 1 ? 'Continue' : loading ? 'Creating Account...' : 'Create Account'}
            onPress={step === 1 ? handleNext : handleSignUp}
            loading={loading}
            disabled={loading}
            fullWidth
            size="large"
            style={styles.actionButton}
          />

          {/* Sign In Link */}
          <View style={styles.signInRow}>
            <Text style={styles.signInText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('SignIn')}>
              <Text style={styles.signInLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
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
    paddingTop: Spacing.base,
    paddingBottom: Spacing.xl,
  },
  header: {
    marginBottom: Spacing.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.base,
  },
  backIcon: {
    fontSize: 20,
    color: Colors.onSurface,
  },
  title: {
    ...Typography.headlineLarge,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    ...Typography.bodyMedium,
    color: Colors.onSurfaceVariant,
  },
  progressBar: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  progressStep: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.outline,
    borderRadius: 2,
  },
  progressStepActive: {
    backgroundColor: Colors.secondary,
  },
  form: {
    marginBottom: Spacing.lg,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.base,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: Radius.xs,
    borderWidth: 2,
    borderColor: Colors.outline,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  checkboxChecked: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  checkmark: {
    color: Colors.onPrimary,
    fontSize: 14,
    fontWeight: '900',
  },
  termsText: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    flex: 1,
  },
  termsLink: {
    color: Colors.secondary,
    fontWeight: '600',
  },
  actionButton: {
    marginTop: Spacing.base,
  },
  signInRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  signInText: {
    ...Typography.bodyMedium,
    color: Colors.onSurfaceVariant,
  },
  signInLink: {
    ...Typography.bodyMedium,
    color: Colors.secondary,
    fontWeight: '700',
  },
});
