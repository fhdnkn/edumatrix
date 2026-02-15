import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, TouchableOpacity, I18nManager, Platform, Animated, Modal, Linking } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useFonts,
  Tajawal_400Regular,
  Tajawal_500Medium,
  Tajawal_700Bold
} from '@expo-google-fonts/tajawal';

// Force RTL
try {
  if (!I18nManager.isRTL) {
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(true);
  }
} catch (e) {
  console.error("RTL Error", e);
}

import { supabase } from './src/lib/supabase';
import OverviewScreen from './src/screens/lecturer/OverviewScreen';
import StudentsScreen from './src/screens/lecturer/StudentsScreen';
import StudentReportScreen from './src/screens/lecturer/StudentReportScreen';
import ProfileScreen from './src/screens/lecturer/ProfileScreen';
import AttendanceScreen from './src/screens/lecturer/AttendanceScreen';
import ReportsScreen from './src/screens/lecturer/ReportsScreen';
import LoginScreen from './src/screens/LoginScreen';
import ScannerScreen from './src/screens/ScannerScreen';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicyScreen';
import PrivacyConsentScreen from './src/screens/PrivacyConsentScreen';
import FloatingSupportButton from './src/components/FloatingSupportButton';
import * as SecureStore from 'expo-secure-store';
import * as NavigationBar from 'expo-navigation-bar';
import Constants from 'expo-constants';

const PublicTab = createBottomTabNavigator();
const LecturerTab = createBottomTabNavigator();
const StudentStack = createNativeStackNavigator();
const LecturerStack = createNativeStackNavigator();
const LecturerStudentsStack = createNativeStackNavigator();
const ProfileStack = createNativeStackNavigator();

// --- Components for flows ---


// Custom Animated Icon Component
const AnimatedTabBarIcon = ({ focused, name, color, size }) => {
  const animValue = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.spring(animValue, {
      toValue: focused ? 1 : 0,
      friction: 5,
      tension: 50,
      useNativeDriver: true,
    }).start();
  }, [focused]);

  const scale = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.4]
  });

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -4]
  });

  return (
    <Animated.View style={{ transform: [{ scale }, { translateY }] }}>
      <Ionicons name={name} size={size} color={color} />
    </Animated.View>
  );
};


function StudentFlow() {
  return (
    <StudentStack.Navigator>
      <StudentStack.Screen
        name="ScannerScreen"
        component={ScannerScreen}
        options={{ headerShown: false, title: 'Scan QR' }}
      />
    </StudentStack.Navigator>
  );
}

function LecturerLoginFlow() {
  return (
    <LecturerStack.Navigator>
      <LecturerStack.Screen
        name="LoginScreen"
        component={LoginScreen}
        options={{ headerShown: false, title: 'Login' }}
      />
    </LecturerStack.Navigator>
  );
}

function LecturerStudentsFlow() {
  return (
    <LecturerStudentsStack.Navigator screenOptions={{ headerShown: false }}>
      <LecturerStudentsStack.Screen name="StudentsList" component={StudentsScreen} />
      <LecturerStudentsStack.Screen name="StudentReport" component={StudentReportScreen} />
    </LecturerStudentsStack.Navigator>
  );
}

function ProfileFlow() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileMain" component={ProfileScreen} />
      <ProfileStack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
    </ProfileStack.Navigator>
  );
}

// Authenticated Lecturer Tabs
function LecturerDashboardTabs({ session }) {
  const insets = useSafeAreaInsets();

  return (
    <LecturerTab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: '#4f46e5',
        tabBarInactiveTintColor: '#64748b',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#f1f5f9',
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
        },
        tabBarLabelStyle: {
          fontFamily: 'Tajawal_500Medium',
          fontSize: 11,
          marginTop: 2,
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName;
          if (route.name === 'Overview') iconName = focused ? 'home' : 'home-outline';
          if (route.name === 'Students') iconName = focused ? 'people' : 'people-outline';
          if (route.name === 'Attendance') iconName = focused ? 'calendar' : 'calendar-outline';
          if (route.name === 'Reports') iconName = focused ? 'document-text' : 'document-text-outline';
          if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline';

          return <AnimatedTabBarIcon focused={focused} name={iconName} size={22} color={color} />;
        }
      })}
    >
      <LecturerTab.Screen
        name="Overview"
        component={OverviewScreen}
        options={{ tabBarLabel: 'نظرة عامة' }}
      />
      <LecturerTab.Screen
        name="Students"
        component={LecturerStudentsFlow}
        options={{ tabBarLabel: 'الطلاب' }}
      />
      <LecturerTab.Screen
        name="Attendance"
        component={AttendanceScreen}
        options={{ tabBarLabel: 'الحضور' }}
      />
      <LecturerTab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{ tabBarLabel: 'التقارير' }}
      />
      <LecturerTab.Screen
        name="Profile"
        component={ProfileFlow}
        options={{ tabBarLabel: 'حسابي' }}
      />
    </LecturerTab.Navigator>
  );
}

// Public Tabs (Student & Lecturer Login)
function PublicTabs() {
  const insets = useSafeAreaInsets();

  return (
    <PublicTab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: '#4f46e5',
        tabBarInactiveTintColor: '#64748b',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#f1f5f9',
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
        },
        tabBarLabelStyle: {
          fontFamily: 'Tajawal_500Medium',
          fontSize: 11,
          marginTop: 2,
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName;
          if (route.name === 'Camera') {
            iconName = focused ? 'qr-code' : 'qr-code-outline';
          } else if (route.name === 'Lecturer') {
            iconName = focused ? 'person' : 'person-outline';
          }
          return <AnimatedTabBarIcon focused={focused} name={iconName} size={22} color={color} />;
        },
      })}
    >
      <PublicTab.Screen
        name="Camera"
        children={() => <StudentFlow />}
        options={{ title: 'Student', tabBarLabel: 'الكاميرا' }}
      />
      <PublicTab.Screen
        name="Lecturer"
        children={() => <LecturerLoginFlow />}
        options={{ title: 'Login', tabBarLabel: 'تسجيل الدخول' }}
      />
    </PublicTab.Navigator>
  );
}

function AppNav() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      try {
        // First, try to get existing session
        const { data, error } = await supabase.auth.getSession();

        if (error) {
          console.log("Error fetching session:", error.message);
        }

        if (data?.session) {
          // Session exists, use it
          setSession(data.session);
          setLoading(false);
        } else {
          // No session - check if Remember Me is enabled
          const rememberMe = await SecureStore.getItemAsync('remember_me');
          const savedEmail = await SecureStore.getItemAsync('saved_email');
          const savedPassword = await SecureStore.getItemAsync('saved_password');

          if (rememberMe === 'true' && savedEmail && savedPassword) {
            // Auto-login with saved credentials
            console.log('🔄 Auto-login with saved credentials...');
            const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
              email: savedEmail,
              password: savedPassword
            });

            if (signInError) {
              console.log('❌ Auto-login failed:', signInError.message);
              // Clear saved credentials if they're invalid
              await SecureStore.deleteItemAsync('saved_email');
              await SecureStore.deleteItemAsync('saved_password');
              await SecureStore.setItemAsync('remember_me', 'false');
            } else {
              console.log('✅ Auto-login successful');
              setSession(signInData.session);
            }
          }
          setLoading(false);
        }
      } catch (err) {
        console.log("Unexpected session error:", err);
        setLoading(false);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      {session ? (
        <LecturerDashboardTabs session={session} />
      ) : (
        <PublicTabs />
      )}
    </NavigationContainer>
  );
}

import { LinearGradient } from 'expo-linear-gradient';
import { BackHandler } from 'react-native';

// Privacy consent storage key
const PRIVACY_CONSENT_KEY = 'privacy_consent_accepted';

export default function App() {
  const [updateRequired, setUpdateRequired] = useState(false);
  const [updateUrl, setUpdateUrl] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(null); // null = loading, false = not accepted, true = accepted
  const [checkingPrivacy, setCheckingPrivacy] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'android') {
      // Make app edge-to-edge on Android
      NavigationBar.setBackgroundColorAsync('#ffffff');
      NavigationBar.setPositionAsync('absolute');
      NavigationBar.setBehaviorAsync('overlay-swipe');
    }

    checkPrivacyConsent();
    checkAppVersion();
  }, []);

  // Check if user has already accepted privacy policy
  const checkPrivacyConsent = async () => {
    try {
      const consent = await SecureStore.getItemAsync(PRIVACY_CONSENT_KEY);
      setPrivacyAccepted(consent === 'true');
    } catch (e) {
      console.log('Error checking privacy consent:', e);
      setPrivacyAccepted(false);
    } finally {
      setCheckingPrivacy(false);
    }
  };

  // Handle privacy consent acceptance
  const handlePrivacyAccept = async () => {
    try {
      await SecureStore.setItemAsync(PRIVACY_CONSENT_KEY, 'true');
      setPrivacyAccepted(true);
    } catch (e) {
      console.log('Error saving privacy consent:', e);
    }
  };

  // Handle privacy consent decline - exit app
  const handlePrivacyDecline = () => {
    BackHandler.exitApp();
  };

  const checkAppVersion = async () => {
    try {
      // 1. Get current version
      const currentVersion = Constants.expoConfig?.version || '1.1.0';

      // 2. Fetch config from Supabase
      const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'mobile_app_version')
        .single();

      if (error || !data?.value) return;

      const config = data.value;
      const latestVersion = Platform.OS === 'ios' ? config.ios_version : config.android_version;
      const minVersion = Platform.OS === 'ios' ? config.ios_min_version : config.android_min_version;

      // 3. Compare versions (simple string comparison or semantic versioning)
      // If current < minVersion -> Force Update
      if (isVersionLower(currentVersion, minVersion)) {
        setUpdateUrl(config.download_url || 'https://edumatrix.com');
        setUpdateRequired(true);
      }
    } catch (e) {
      console.log('Version check failed', e);
    }
  };

  // Helper to compare versions like "1.1.0" < "1.2.0"
  const isVersionLower = (v1, v2) => {
    if (!v1 || !v2) return false;
    const p1 = v1.split('.').map(Number);
    const p2 = v2.split('.').map(Number);

    for (let i = 0; i < Math.max(p1.length, p2.length); i++) {
      const n1 = p1[i] || 0;
      const n2 = p2[i] || 0;
      if (n1 < n2) return true;
      if (n1 > n2) return false;
    }
    return false;
  };

  const [fontsLoaded] = useFonts({
    Tajawal_400Regular,
    Tajawal_500Medium,
    Tajawal_700Bold,
    ...Ionicons.font,
  });

  // Show loading while checking fonts or privacy consent
  if (!fontsLoaded || checkingPrivacy) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#4f46e5' }}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={{ color: '#fff', marginTop: 10 }}>جاري التحميل...</Text>
      </View>
    );
  }

  // Show privacy consent screen if not accepted yet
  if (!privacyAccepted) {
    return (
      <SafeAreaProvider>
        <PrivacyConsentScreen
          onAccept={handlePrivacyAccept}
          onDecline={handlePrivacyDecline}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <AppNav />
      {!updateRequired && <FloatingSupportButton />}

      {/* Force Update Modal - Premium Design */}
      <Modal visible={updateRequired} transparent={true} animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 340, backgroundColor: '#fff', borderRadius: 24, padding: 0, overflow: 'hidden', elevation: 20 }}>

            {/* Header Gradient */}
            <LinearGradient
              colors={['#4f46e5', '#4338ca']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ width: '100%', paddingVertical: 32, alignItems: 'center', justifyContent: 'center' }}
            >
              {/* Pulse Effect Circle */}
              <View style={{
                width: 88, height: 88, borderRadius: 44,
                backgroundColor: 'rgba(255,255,255,0.15)',
                justifyContent: 'center', alignItems: 'center',
                borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)'
              }}>
                <View style={{
                  width: 68, height: 68, borderRadius: 34,
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  justifyContent: 'center', alignItems: 'center'
                }}>
                  <Ionicons name="rocket" size={34} color="#fff" />
                </View>
              </View>
            </LinearGradient>

            <View style={{ padding: 24, paddingTop: 28, alignItems: 'center' }}>
              <Text style={{ fontSize: 22, fontFamily: 'Tajawal_700Bold', color: '#1e293b', marginBottom: 12, textAlign: 'center' }}>
                تحديث إجباري
              </Text>

              <Text style={{ fontSize: 16, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'center', lineHeight: 26, marginBottom: 12 }}>
                يتوفر إصدار جديد من التطبيق بميزات وتحسينات هامة.
              </Text>
              <Text style={{ fontSize: 14, fontFamily: 'Tajawal_400Regular', color: '#94a3b8', textAlign: 'center', lineHeight: 22, marginBottom: 24, paddingHorizontal: 8 }}>
                بعد الضغط على الزر، سيتم تحميل الملف. افتح الملف المحمّل من الإشعارات أو مجلد التحميلات وقم بتثبيته.
              </Text>

              <TouchableOpacity
                style={{
                  width: '100%',
                  backgroundColor: '#4f46e5',
                  paddingVertical: 16,
                  borderRadius: 16,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: 10,
                  shadowColor: '#4f46e5',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  elevation: 6
                }}
                onPress={() => Linking.openURL(updateUrl)}
              >
                <Text style={{ color: '#fff', fontFamily: 'Tajawal_700Bold', fontSize: 16 }}>تحديث التطبيق الآن</Text>
                <Ionicons name="arrow-down-circle-outline" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingBottom: 10
  },
  title: {
    fontSize: 24,
    marginBottom: 10
  },
  subtitle: {
    fontSize: 16,
    color: 'gray',
    marginBottom: 30
  },
  logoutBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8
  },
  logoutText: {
    color: '#fff',
  },
  footer: { alignItems: 'center', marginBottom: 0 },
  footerArabicText: { color: '#1e293b', fontSize: 13, fontFamily: 'Tajawal_500Medium', marginBottom: 2 },
  footerEnglishText: { color: '#64748b', fontSize: 13, fontFamily: 'Tajawal_400Regular', marginBottom: 6 },
  socialRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 12 },
  deviceIdText: { color: '#94a3b8', fontSize: 10 },
  deviceIdMono: { fontFamily: 'monospace' },
});
