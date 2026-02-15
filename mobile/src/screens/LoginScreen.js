import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Image, Modal } from 'react-native';
import { supabase } from '../lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';

// Custom Alert Component
const CustomAlert = ({ visible, type, title, message, onClose }) => {
    // Determine styles based on type
    const isSuccess = type === 'success';
    const isError = type === 'error';
    const isWarning = type === 'warning';

    let iconName = 'alert-circle';
    let iconColor = '#ef4444';
    let iconBg = '#fef2f2';

    if (isSuccess) {
        iconName = 'checkmark-circle';
        iconColor = '#10b981';
        iconBg = '#ecfdf5';
    } else if (isWarning) {
        iconName = 'warning';
        iconColor = '#f59e0b';
        iconBg = '#fffbeb';
    }

    return (
        <Modal transparent visible={visible} animationType="fade">
            <View style={localStyles.modalOverlay}>
                <View style={localStyles.alertBox}>
                    <View style={[localStyles.alertIconCircle, { backgroundColor: iconBg }]}>
                        <Ionicons name={iconName} size={32} color={iconColor} />
                    </View>
                    <Text style={localStyles.alertTitle}>{title}</Text>
                    <Text style={localStyles.alertMessage}>{message}</Text>
                    <TouchableOpacity
                        style={[localStyles.alertButton, { backgroundColor: iconColor }]}
                        onPress={onClose}
                    >
                        <Text style={localStyles.alertButtonText}>حسناً</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

export default function LoginScreen({ navigation }) {
    const [loginMode, setLoginMode] = useState('standard'); // 'standard' or 'quick'
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [quickCode, setQuickCode] = useState(['', '', '', '']);
    const [loading, setLoading] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);

    // Load saved credentials on mount
    useEffect(() => {
        loadSavedCredentials();
    }, []);

    const loadSavedCredentials = async () => {
        try {
            const savedEmail = await SecureStore.getItemAsync('saved_email');
            const savedPassword = await SecureStore.getItemAsync('saved_password');
            const savedRemember = await SecureStore.getItemAsync('remember_me');

            if (savedRemember === 'true' && savedEmail && savedPassword) {
                setEmail(savedEmail);
                setPassword(savedPassword);
                setRememberMe(true);
            }
        } catch (e) {
            console.log('Error loading saved credentials:', e);
        }
    };

    // Custom Alert State
    const [alertConfig, setAlertConfig] = useState({
        visible: false,
        type: 'error',
        title: '',
        message: ''
    });

    const showAlert = (type, title, message) => {
        setAlertConfig({ visible: true, type, title, message });
    };

    const hideAlert = () => {
        setAlertConfig(prev => ({ ...prev, visible: false }));
    };

    // Refs for quick code inputs
    const codeRefs = [useRef(null), useRef(null), useRef(null), useRef(null)];

    async function signInWithEmail() {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email || !password) {
            showAlert('warning', 'البيانات ناقصة', 'الرجاء إدخال البريد الإلكتروني وكلمة المرور');
            return;
        }

        if (!emailRegex.test(email)) {
            showAlert('error', 'البريد غير صحيح', 'البريد الإلكتروني الذي أدخلته غير صحيح، يرجى التأكد من كتابته بشكل سليم');
            return;
        }

        setLoading(true);
        const { error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password,
        });

        if (error) {
            showAlert('error', 'خطأ في الدخول', 'عذراً، البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.');
            setLoading(false);
        } else {
            // Save credentials if remember me is checked
            if (rememberMe) {
                await SecureStore.setItemAsync('saved_email', email);
                await SecureStore.setItemAsync('saved_password', password);
                await SecureStore.setItemAsync('remember_me', 'true');
            } else {
                await SecureStore.deleteItemAsync('saved_email');
                await SecureStore.deleteItemAsync('saved_password');
                await SecureStore.setItemAsync('remember_me', 'false');
            }
            setLoading(false);
        }
    }

    const handleQuickLogin = async () => {
        const code = quickCode.join('');
        if (code.length !== 4) {
            showAlert('warning', 'الكود غير مكتمل', 'الرجاء إدخال الكود كاملاً (4 أرقام)');
            return;
        }

        setLoading(true);
        // Placeholder for quick login logic
        showAlert('warning', 'تنبيه', 'خاصية الدخول السريع تتطلب ربط API إضافي في الموبايل');
        setLoading(false);
    };

    const handleCodeChange = (text, index) => {
        if (text.length > 1) text = text.slice(-1);
        if (!/^\d*$/.test(text)) return;

        const newCode = [...quickCode];
        newCode[index] = text;
        setQuickCode(newCode);

        if (text && index < 3) {
            codeRefs[index + 1].current.focus();
        }
    };

    const handleCodeKeyPress = (e, index) => {
        if (e.nativeEvent.key === 'Backspace' && !quickCode[index] && index > 0) {
            codeRefs[index - 1].current.focus();
        }
    };

    return (
        <LinearGradient
            colors={['#eef2ff', '#ffffff', '#faf5ff']}
            style={styles.container}
        >
            <StatusBar style="dark" />
            <SafeAreaView style={{ flex: 1 }}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={{ flex: 1 }}
                >
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >

                        {/* Logo Section */}
                        <View style={styles.logoContainer}>
                            <Image
                                source={require('../../assets/edumatrix_logo.png')}
                                style={styles.logoImage}
                                resizeMode="contain"
                            />
                            <Text style={styles.logoText}>تسجيل الدخول</Text>
                            <Text style={styles.logoSubtext}>للمدرسين والمسؤولين فقط</Text>
                        </View>

                        {/* Main Card */}
                        <View style={styles.card}>

                            {/* Toggle Tabs */}
                            <View style={styles.toggleContainer}>
                                <TouchableOpacity
                                    style={[styles.toggleBtn, loginMode === 'standard' && styles.toggleBtnActive]}
                                    onPress={() => setLoginMode('standard')}
                                >
                                    <Text style={[styles.toggleBtnText, loginMode === 'standard' && styles.toggleBtnTextActive]}>البريد الإلكتروني</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.toggleBtn, loginMode === 'quick' && styles.toggleBtnActive]}
                                    onPress={() => setLoginMode('quick')}
                                >
                                    <Text style={[styles.toggleBtnText, loginMode === 'quick' && styles.toggleBtnTextActive]}>الدخول السريع</Text>
                                </TouchableOpacity>
                            </View>

                            {loginMode === 'standard' ? (
                                <>
                                    <View style={styles.inputGroup}>
                                        <View style={{ width: '100%', alignItems: 'flex-end', direction: 'ltr' }}>
                                            <Text style={styles.label}>البريد الإلكتروني</Text>
                                        </View>
                                        <View style={styles.inputWrapper}>
                                            <Ionicons name="mail-outline" size={20} color="#94a3b8" style={styles.inputIcon} />
                                            <TextInput
                                                style={styles.input}
                                                placeholder="name@example.com"
                                                placeholderTextColor="#cbd5e1"
                                                value={email}
                                                onChangeText={setEmail}
                                                autoCapitalize="none"
                                                keyboardType="email-address"
                                            />
                                        </View>
                                    </View>

                                    <View style={styles.inputGroup}>
                                        <View style={{ width: '100%', alignItems: 'flex-end', direction: 'ltr' }}>
                                            <Text style={styles.label}>كلمة المرور</Text>
                                        </View>
                                        <View style={styles.inputWrapper}>
                                            <Ionicons name="lock-closed-outline" size={20} color="#94a3b8" style={styles.inputIcon} />
                                            <TextInput
                                                style={styles.input}
                                                placeholder="••••••••"
                                                placeholderTextColor="#cbd5e1"
                                                value={password}
                                                onChangeText={setPassword}
                                                secureTextEntry
                                            />
                                        </View>
                                    </View>

                                    {/* Remember Me Checkbox */}
                                    <View style={{ width: '100%', alignItems: 'flex-end', direction: 'ltr' }}>
                                        <TouchableOpacity
                                            style={styles.rememberMeContainer}
                                            onPress={() => setRememberMe(!rememberMe)}
                                            activeOpacity={0.7}
                                        >
                                            <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                                                {rememberMe && <Ionicons name="checkmark" size={12} color="#fff" />}
                                            </View>
                                            <Text style={styles.rememberMeText}>تذكرني</Text>
                                        </TouchableOpacity>
                                    </View>

                                    <TouchableOpacity style={styles.loginButton} onPress={signInWithEmail} disabled={loading}>
                                        {loading ? (
                                            <ActivityIndicator color="#fff" />
                                        ) : (
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                                <Ionicons name="log-in-outline" size={20} color="#fff" />
                                                <Text style={styles.loginButtonText}>تسجيل الدخول</Text>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                </>
                            ) : (
                                <>
                                    <Text style={styles.quickLoginHint}>أدخل رمز الدخول السريع المكون من 4 أرقام</Text>

                                    <View style={styles.codeContainer}>
                                        {quickCode.map((digit, index) => (
                                            <TextInput
                                                key={index}
                                                ref={codeRefs[index]}
                                                style={[styles.codeInput, digit && styles.codeInputFilled]}
                                                value={digit}
                                                onChangeText={(text) => handleCodeChange(text, index)}
                                                onKeyPress={(e) => handleCodeKeyPress(e, index)}
                                                keyboardType="number-pad"
                                                maxLength={1}
                                                selectTextOnFocus
                                            />
                                        ))}
                                    </View>

                                    <TouchableOpacity style={styles.loginButton} onPress={handleQuickLogin} disabled={loading}>
                                        {loading ? (
                                            <ActivityIndicator color="#fff" />
                                        ) : (
                                            <Text style={styles.loginButtonText}>تأكيد الرمز</Text>
                                        )}
                                    </TouchableOpacity>
                                </>
                            )}

                            {/* Privacy Policy Agreement */}
                            <View style={styles.privacyContainer}>
                                <Text style={styles.privacyText}>بتسجيل الدخول، فإنك توافق على </Text>
                                <TouchableOpacity onPress={() => navigation.navigate('PrivacyPolicy')}>
                                    <Text style={styles.privacyLink}> سياسة الخصوصية</Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Bottom Spacer */}
                        <View style={{ height: 100 }} />

                        {/* Custom Alert Render */}
                        <CustomAlert
                            visible={alertConfig.visible}
                            type={alertConfig.type}
                            title={alertConfig.title}
                            message={alertConfig.message}
                            onClose={hideAlert}
                        />

                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        padding: 24,
    },
    logoContainer: {
        alignItems: 'center',
        marginBottom: 24,
    },
    logoImage: {
        width: 180,
        height: 60,
        marginBottom: 16,
    },
    logoText: {
        fontSize: 24,
        fontFamily: 'Tajawal_700Bold',
        color: '#1f2937',
        marginTop: 8
    },
    logoSubtext: {
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
        color: '#6b7280',
        marginTop: 4
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 4,
        width: '100%',
    },
    toggleContainer: {
        flexDirection: 'row',
        backgroundColor: '#f3f4f6',
        borderRadius: 12,
        padding: 4,
        marginBottom: 24,
    },
    toggleBtn: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 10,
    },
    toggleBtnActive: {
        backgroundColor: '#fff',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },
    toggleBtnText: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#6b7280',
    },
    toggleBtnTextActive: {
        color: '#4f46e5',
        fontFamily: 'Tajawal_700Bold',
    },
    inputGroup: {
        marginBottom: 16,
    },
    label: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#374151',
        marginBottom: 8,
        textAlign: 'right',
        width: '100%',
        alignSelf: 'flex-end'
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 50,
        backgroundColor: '#f8fafc',
        direction: 'ltr' // Force Left-to-Right layout
    },
    input: {
        flex: 1,
        height: '100%',
        fontSize: 15,
        textAlign: 'left',
        paddingLeft: 12, // Space between icon and text
        fontFamily: 'Tajawal_400Regular',
        color: '#1e293b'
    },
    inputIcon: {
        marginRight: 4
    },
    loginButton: {
        backgroundColor: '#4f46e5',
        borderRadius: 12,
        height: 50,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 8,
        shadowColor: '#4f46e5',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 3,
    },
    loginButtonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Tajawal_700Bold',
    },
    quickLoginHint: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        textAlign: 'center',
        marginBottom: 24,
    },
    codeContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 12,
        direction: 'ltr',
        marginBottom: 24
    },
    codeInput: {
        width: 56,
        height: 64,
        borderWidth: 2,
        borderColor: '#e2e8f0',
        borderRadius: 16,
        textAlign: 'center',
        fontSize: 24,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        backgroundColor: '#f8fafc'
    },
    codeInputFilled: {
        borderColor: '#4f46e5',
        backgroundColor: '#eef2ff'
    },
    rememberMeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8
    },
    checkbox: {
        width: 18,
        height: 18,
        borderRadius: 5,
        borderWidth: 1.5,
        borderColor: '#d1d5db',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#fff'
    },
    checkboxChecked: {
        backgroundColor: '#4f46e5',
        borderColor: '#4f46e5'
    },
    rememberMeText: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#4b5563'
    },
    footer: {
        marginTop: 40,
        alignItems: 'center',
        paddingBottom: 24,
    },
    footerArabicText: {
        color: '#374151',
        fontSize: 13,
        fontFamily: 'Tajawal_500Medium',
        marginBottom: 2
    },
    footerEnglishText: {
        color: '#6b7280',
        fontSize: 13,
        fontFamily: 'Tajawal_400Regular',
        marginBottom: 8
    },
    socialRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12
    },
    privacyContainer: {
        flexDirection: 'row-reverse',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6'
    },
    privacyText: {
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
        color: '#6b7280'
    },
    privacyLink: {
        fontSize: 12,
        fontFamily: 'Tajawal_700Bold',
        color: '#4f46e5',
        marginRight: 4 // Add margin to separate from the text
    }
});

// Local Styles for Alert
const localStyles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20
    },
    alertBox: {
        backgroundColor: '#fff',
        width: '100%',
        maxWidth: 340,
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 10
    },
    alertIconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16
    },
    alertTitle: {
        fontSize: 20,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 8,
        textAlign: 'center'
    },
    alertMessage: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 22
    },
    alertButton: {
        width: '100%',
        paddingVertical: 12,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center'
    },
    alertButtonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Tajawal_700Bold'
    }
});
