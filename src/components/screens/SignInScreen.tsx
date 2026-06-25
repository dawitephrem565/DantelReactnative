import { Shapes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { WebView } from 'react-native-webview';

import {
  AntDesign,
  FontAwesome,
  Ionicons,
  MaterialCommunityIcons
} from '@expo/vector-icons';

export default function SignInScreen() {
  const authContext = useAuth();

  // Safely extract properties to protect against unexpected type mappings
  const signIn = authContext?.signIn;
  const signInWithGoogle = authContext?.signInWithGoogle;
  const signInWithApple = authContext?.signInWithApple;
  const signInWithTelegram = authContext?.signInWithTelegram;

  // Explicitly cast or enforce a boolean layout comparison metric
  const loading = !!authContext?.loading;

  const theme = useTheme();
  const { t } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [showTelegramModal, setShowTelegramModal] = useState(false);

  const handleTelegramAuth = (event: any) => {
    const data = event.nativeEvent.data;
    console.log("Telegram Auth Data:", data);
    setShowTelegramModal(false);
    // Proceed with auth using data...
  };

  const handleSignIn = async () => {
    if (!email || !password) {
      alert('Please fill in all fields');
      return;
    }
    try {
      // Defensive Type Guard: Verify signIn is callable before invoking
      if (typeof signIn === 'function') {
        await signIn(email, password);
      } else {
        console.error("Authentication context method 'signIn' is unassigned or corrupted.");
      }
    } catch (error: any) {
      alert(error.message || 'Failed to sign in');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.keyboardView, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.contentContainer}>

          {/* Logo Frame */}
          <View style={styles.logoFrame}>
            <Image
              source={require('@/assets/images/android-icon-foreground-new.png')}
              style={styles.logoImage}
              resizeMode="contain"
              onError={(e) => console.log('Image failed to load: ', e.nativeEvent.error)}
            />
          </View>

          <View style={styles.headerSubtitleRow}>
            <Ionicons name="lock-closed" color={theme.primary} size={14} />
            <Text style={[styles.headerSubtitle, { color: theme.onBackground }]}>{t('precision_checkout')}</Text>
          </View>

          <Text style={[styles.title, { color: theme.onBackground }]}>{t('sign_in')}</Text>
          <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>{t('use_precision_account')}</Text>

          <View style={styles.inputSection}>
            <View style={[
              styles.inputContainer,
              { backgroundColor: theme.surfaceVariant, borderColor: emailFocused ? theme.primary : theme.outlineVariant }
            ]}>
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder={t('email_or_phone')}
                placeholderTextColor={theme.onSurfaceVariant}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!loading}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
              />
            </View>

            <View style={[
              styles.inputContainer,
              { backgroundColor: theme.surfaceVariant, borderColor: passwordFocused ? theme.primary : theme.outlineVariant }
            ]}>
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder={t('enter_password')}
                placeholderTextColor={theme.onSurfaceVariant}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!loading}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}>
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  color={theme.onSurfaceVariant}
                  size={20}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.forgotPasswordRow}>
            <TouchableOpacity activeOpacity={0.7}>
              <Text style={[styles.forgotBtnText, { color: theme.primary }]}>{t('forgot_password')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.row}>
            <Pressable onPress={() => setRememberMe(!rememberMe)} style={styles.rememberMeContainer}>
              <View style={[
                styles.checkbox,
                { borderColor: theme.outlineVariant, backgroundColor: theme.surface },
                rememberMe && { borderColor: theme.primary, backgroundColor: theme.surface }
              ]}>
                {rememberMe && <View style={[styles.checkboxInner, { backgroundColor: theme.primary }]} />}
              </View>
              <Text style={[styles.rememberMeText, { color: theme.onBackground }]}>{t('stay_signed_in')}</Text>
            </Pressable>
          </View>

          <TouchableOpacity
            onPress={handleSignIn}
            activeOpacity={0.8}
            style={[styles.signInButton, { backgroundColor: theme.primary }, loading && { backgroundColor: theme.primaryContainer }]}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <Text style={[styles.signInButtonText, { color: theme.onPrimary }]}>{t('next')}</Text>
            )}
          </TouchableOpacity>

          <View style={styles.separatorContainer}>
            <View style={[styles.line, { backgroundColor: theme.outlineVariant }]} />
            <Text style={[styles.separatorText, { color: theme.onSurfaceVariant }]}>{t('or')}</Text>
            <View style={[styles.line, { backgroundColor: theme.outlineVariant }]} />
          </View>

          <View style={styles.socialContainer}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.socialButton, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}
              onPress={signInWithGoogle}
              disabled={loading}
            >
              <View style={[styles.socialIconWrapper, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
                <AntDesign name="google" color="#EA4335" size={18} />
              </View>
              <Text style={[styles.socialButtonText, { color: theme.onSurface }]}>{t('sign_in_google')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.tgAuthButton}
              onPress={() => setShowTelegramModal(true)}
              disabled={loading}
            >
              <View style={[styles.socialIconWrapper, { backgroundColor: '#54A9EB', borderWidth: 0 }]}>
                <FontAwesome name="telegram" color="#FFFFFF" size={20} />
              </View>
              <Text style={styles.tgAuthButtonText}>{t('sign_in_telegram')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.socialButton, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}
              onPress={signInWithApple}
              disabled={loading}
            >
              <Text style={[styles.socialButtonText, { color: theme.onSurface }]}>{t('sign_in_apple')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: theme.onBackground }]}>{t('no_account')}</Text>
            <TouchableOpacity activeOpacity={0.7}>
              <Text style={[styles.footerLink, { color: theme.primary }]}>{t('create_account')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.securityBadgeRow}>
            <MaterialCommunityIcons name="shield-check" color={theme.onSurfaceVariant} size={14} />
            <Text style={[styles.securityBadgeText, { color: theme.onSurfaceVariant }]}>{t('secured_by')}</Text>
          </View>

        </View>
      </ScrollView>

      <Modal visible={showTelegramModal} animationType="slide" transparent={false} onRequestClose={() => setShowTelegramModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <View style={{ height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 16 }}>
            <TouchableOpacity onPress={() => setShowTelegramModal(false)}>
              <Text style={{ color: '#005C8A', fontSize: 16, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
          <WebView
            source={{
              html: `
                <html>
                  <head>
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <style>
                      body { display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background-color: #f9f9f9; }
                    </style>
                  </head>
                  <body>
                    <script async src="https://oauth.telegram.org/js/telegram-login.js?5" 
                      data-telegram-login="dantel_placeholder_bot" 
                      data-size="large" 
                      data-request-access="write"
                      data-onauth="onTelegramAuth(user)">
                    </script>
                    <script>
                      function onTelegramAuth(user) {
                        window.ReactNativeWebView.postMessage(JSON.stringify(user));
                      }
                    </script>
                  </body>
                </html>
              `
            }}
            onMessage={handleTelegramAuth}
            style={{ flex: 1 }}
          />
        </SafeAreaView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  contentContainer: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
  },
  logoFrame: {
    width: 105,
    height: 105,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  headerSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.lg,
  },
  headerSubtitle: {
    ...Typography.titleMd,
    letterSpacing: -0.2,
  },
  title: {
    ...Typography.headlineLg,
    marginBottom: Spacing.sm,
    letterSpacing: -0.5,
  },
  subtitle: {
    ...Typography.bodyMd,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  inputSection: {
    width: '100%',
    gap: Spacing.md,
  },
  inputContainer: {
    width: '100%',
    height: 48,
    borderWidth: 1,
    borderRadius: Shapes.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
  },
  input: {
    flex: 1,
    height: '100%',
    ...Typography.bodyMd,
  },
  eyeBtn: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  forgotPasswordRow: {
    width: '100%',
    alignItems: 'flex-start',
    marginTop: Spacing.sm,
    paddingHorizontal: 2,
  },
  forgotBtnText: {
    ...Typography.labelLg,
  },
  row: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  rememberMeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: Shapes.sm,
    borderWidth: 1,
    marginRight: Spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxInner: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  rememberMeText: {
    ...Typography.bodyMd,
  },
  signInButton: {
    width: '100%',
    height: 48,
    borderRadius: Shapes.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  signInButtonText: {
    ...Typography.labelLg,
  },
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: Spacing.xl,
  },
  line: {
    flex: 1,
    height: 1,
  },
  separatorText: {
    marginHorizontal: Spacing.md,
    ...Typography.bodyMd,
  },
  socialContainer: {
    width: '100%',
    gap: Spacing.md,
    marginBottom: Spacing.xxl,
  },
  socialButton: {
    width: '100%',
    height: 48,
    borderRadius: Shapes.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.lg,
  },
  socialIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: Shapes.full,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  socialButtonText: {
    flex: 1,
    textAlign: 'center',
    ...Typography.labelLg,
  },
  tgAuthButton: {
    width: '100%',
    height: 48,
    borderRadius: Shapes.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.lg,
    backgroundColor: '#54A9EB',
  },
  tgAuthButtonText: {
    flex: 1,
    textAlign: 'center',
    ...Typography.labelLg,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  footerText: {
    ...Typography.bodyMd,
  },
  footerLink: {
    ...Typography.labelLg,
  },
  securityBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    opacity: 0.8,
  },
  securityBadgeText: {
    ...Typography.labelSm,
    letterSpacing: 0.5,
  },
});