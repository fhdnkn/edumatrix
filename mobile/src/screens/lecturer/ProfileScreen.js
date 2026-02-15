import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import * as SecureStore from 'expo-secure-store';

export default function ProfileScreen({ navigation }) {
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [profile, setProfile] = useState(null);
    const [isEditing, setIsEditing] = useState(false);

    // Form State
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');

    // Password Change State
    const [passwordModalVisible, setPasswordModalVisible] = useState(false);
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passLoading, setPassLoading] = useState(false);

    // Device Info
    const [deviceId, setDeviceId] = useState(null);

    // Custom Alert State
    const [alertConfig, setAlertConfig] = useState({
        visible: false,
        type: 'info', // info, success, warning, error
        title: '',
        message: '',
        onConfirm: null,
        showCancel: false,
        confirmText: 'حسناً',
        cancelText: 'إلغاء'
    });

    const showAlert = (config) => {
        setAlertConfig({
            visible: true,
            showCancel: false,
            confirmText: 'حسناً',
            cancelText: 'إلغاء',
            ...config
        });
    };

    const closeAlert = () => {
        setAlertConfig(prev => ({ ...prev, visible: false }));
    };

    useEffect(() => {
        fetchProfile();
        getDeviceId();
    }, []);

    const getDeviceId = async () => {
        const id = await SecureStore.getItemAsync('device_fingerprint');
        setDeviceId(id);
    };

    const fetchProfile = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            setUser(user);
            setEmail(user.email);

            // Fetch extra profile data
            const { data: profileData, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', user.id)
                .single();

            if (profileData) {
                setProfile(profileData);
                setFullName(profileData.full_name || user.user_metadata?.full_name || '');
            } else {
                setFullName(user.user_metadata?.full_name || '');
            }
        } catch (error) {
            console.error('Error fetching profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateProfile = async () => {
        if (!fullName.trim()) {
            showAlert({ type: 'error', title: 'خطأ', message: 'الاسم لا يمكن أن يكون فارغاً' });
            return;
        }

        try {
            setLoading(true);

            // 1. Update Profile Table
            const { error: profileError } = await supabase
                .from('profiles')
                .upsert({
                    id: user.id,
                    full_name: fullName,
                    updated_at: new Date()
                });

            if (profileError) throw profileError;

            // 2. Update Auth Metadata
            const { error: authError } = await supabase.auth.updateUser({
                data: { full_name: fullName }
            });

            if (authError) throw authError;

            showAlert({ type: 'success', title: 'نجاح', message: 'تم تحديث البيانات بنجاح' });
            setIsEditing(false);
        } catch (error) {
            showAlert({ type: 'error', title: 'خطأ', message: 'حدث خطأ أثناء تحديث البيانات' });
            console.error(error);
        } finally {
            setLoading(false);
        }
    };



    const handleChangePassword = async () => {
        if (newPassword.length < 6) {
            showAlert({ type: 'warning', title: 'تنبيه', message: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
            return;
        }
        if (newPassword !== confirmPassword) {
            showAlert({ type: 'error', title: 'خطأ', message: 'كلمتي المرور غير متطابقتين' });
            return;
        }

        try {
            setPassLoading(true);
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;

            setPasswordModalVisible(false);
            setNewPassword('');
            setConfirmPassword('');

            setTimeout(() => {
                showAlert({ type: 'success', title: 'نجاح', message: 'تم تغيير كلمة المرور بنجاح' });
            }, 300);
        } catch (error) {
            showAlert({ type: 'error', title: 'خطأ', message: 'فشل تغيير كلمة المرور: ' + error.message });
        } finally {
            setPassLoading(false);
        }
    };

    const handleLogout = async () => {
        showAlert({
            type: 'warning',
            title: 'تسجيل الخروج',
            message: 'هل أنت متأكد أنك تريد تسجيل الخروج؟',
            showCancel: true,
            confirmText: 'خروج',
            cancelText: 'إلغاء',
            onConfirm: async () => {
                try {
                    await SecureStore.deleteItemAsync('saved_email');
                    await SecureStore.deleteItemAsync('saved_password');
                    await SecureStore.deleteItemAsync('remember_me');
                } catch (e) {
                    console.log('Error clearing credentials:', e);
                } finally {
                    await supabase.auth.signOut();
                }
            }
        });
    };

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#4f46e5" />
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
            {/* Header */}
            <LinearGradient
                colors={['#4f46e5', '#3b82f6']}
                style={styles.header}
            >
                <View style={styles.headerContent}>
                    <View style={styles.avatarContainer}>
                        <Ionicons name="person" size={40} color="#4f46e5" />
                    </View>
                    <Text style={styles.headerName}>{fullName || 'دكتور'}</Text>
                    <Text style={styles.headerEmail}>{email}</Text>
                </View>
            </LinearGradient>

            <View style={styles.content}>

                {/* Personal Info Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>البيانات الشخصية</Text>
                    </View>

                    <View style={styles.formGroup}>
                        <Text style={styles.label}>الاسم بالكامل</Text>
                        <TextInput
                            style={[styles.input, styles.inputEditable]}
                            value={fullName}
                            onChangeText={setFullName}
                            placeholder="الاسم"
                        />
                    </View>

                    <View style={styles.formGroup}>
                        <Text style={styles.label}>البريد الإلكتروني</Text>
                        <TextInput
                            style={[styles.input, styles.inputDisabled]}
                            value={email}
                            editable={false}
                        />
                    </View>

                    <TouchableOpacity style={styles.saveDetailsBtn} onPress={handleUpdateProfile}>
                        <Text style={styles.saveDetailsText}>حفظ التغييرات</Text>
                    </TouchableOpacity>
                </View>

                {/* Security Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>الأمان</Text>

                    <TouchableOpacity
                        style={styles.actionRow}
                        onPress={() => setPasswordModalVisible(true)}
                    >
                        <View style={[styles.actionIcon, { marginLeft: 12, marginRight: 0 }]}>
                            <Ionicons name="lock-closed-outline" size={20} color="#4f46e5" />
                        </View>
                        <Text style={[styles.actionText, { marginRight: 12 }]}>تغيير كلمة المرور</Text>
                        <Ionicons name="chevron-back" size={20} color="#94a3b8" />
                    </TouchableOpacity>
                </View>

                {/* System Info */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>عن التطبيق</Text>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>رقم الإصدار</Text>
                        <Text style={styles.infoValue}>1.3.1</Text>
                    </View>
                    <TouchableOpacity
                        style={[styles.actionRow, { borderBottomWidth: 0, paddingVertical: 8, marginTop: 8 }]}
                        onPress={() => navigation.navigate('PrivacyPolicy')}
                    >
                        <View style={[styles.actionIcon, { marginLeft: 12, marginRight: 0 }]}>
                            <Ionicons name="shield-checkmark-outline" size={20} color="#3b82f6" />
                        </View>
                        <Text style={[styles.actionText, { marginRight: 12 }]}>سياسة الخصوصية</Text>
                        <Ionicons name="chevron-back" size={20} color="#94a3b8" />
                    </TouchableOpacity>
                </View>

                {/* Logout Button */}
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                    <Ionicons name="log-out-outline" size={20} color="#ef4444" />
                    <Text style={styles.logoutText}>تسجيل الخروج</Text>
                </TouchableOpacity>

                {/* Footer Credits */}
                <View style={styles.footer}>
                    <Text style={styles.footerArabicText}>جميع الحقوق محفوظة لـ EduMatrix</Text>
                    <Text style={styles.footerEnglishText}>© Ahmed Ibrahim</Text>

                    <View style={styles.socialRow}>
                        <Ionicons name="logo-facebook" size={16} color="#94a3b8" />
                        <Ionicons name="logo-whatsapp" size={16} color="#94a3b8" />
                        <Ionicons name="logo-linkedin" size={16} color="#94a3b8" />
                        <Ionicons name="logo-instagram" size={16} color="#94a3b8" />
                    </View>
                </View>
            </View>

            {/* Change Password Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={passwordModalVisible}
                onRequestClose={() => setPasswordModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalIconContainer}>
                            <Ionicons name="key-outline" size={32} color="#4f46e5" />
                        </View>
                        <Text style={styles.modalTitle}>تغيير كلمة المرور</Text>
                        <Text style={styles.modalSubtitle}>أدخل كلمة المرور الجديدة لتأمين حسابك</Text>

                        <View style={styles.modalInputGroup}>
                            <Text style={styles.label}>كلمة المرور الجديدة</Text>
                            <View style={styles.inputWrapper}>
                                <Ionicons name="lock-closed-outline" size={20} color="#94a3b8" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.inputField}
                                    value={newPassword}
                                    onChangeText={setNewPassword}
                                    secureTextEntry
                                    placeholder="******"
                                    placeholderTextColor="#cbd5e1"
                                />
                            </View>
                        </View>

                        <View style={styles.modalInputGroup}>
                            <Text style={styles.label}>تأكيد كلمة المرور</Text>
                            <View style={styles.inputWrapper}>
                                <Ionicons name="lock-closed-outline" size={20} color="#94a3b8" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.inputField}
                                    value={confirmPassword}
                                    onChangeText={setConfirmPassword}
                                    secureTextEntry
                                    placeholder="******"
                                    placeholderTextColor="#cbd5e1"
                                />
                            </View>
                        </View>

                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.cancelBtn]}
                                onPress={() => setPasswordModalVisible(false)}
                            >
                                <Text style={styles.cancelBtnText}>إلغاء</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.confirmBtn]}
                                onPress={handleChangePassword}
                                disabled={passLoading}
                            >
                                {passLoading ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.confirmBtnText}>حفظ التغييرات</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Custom Alert Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={alertConfig.visible}
                onRequestClose={closeAlert}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={[styles.iconContainer,
                        alertConfig.type === 'error' ? styles.iconError :
                            alertConfig.type === 'warning' ? styles.iconWarning :
                                alertConfig.type === 'success' ? styles.iconSuccess : styles.iconInfo
                        ]}>
                            <Ionicons
                                name={
                                    alertConfig.type === 'error' ? 'alert-circle' :
                                        alertConfig.type === 'warning' ? 'warning' :
                                            alertConfig.type === 'success' ? 'checkmark-circle' : 'information-circle'
                                }
                                size={32}
                                color={
                                    alertConfig.type === 'error' ? '#ef4444' :
                                        alertConfig.type === 'warning' ? '#f59e0b' :
                                            alertConfig.type === 'success' ? '#10b981' : '#3b82f6'
                                }
                            />
                        </View>

                        <Text style={styles.modalTitle}>{alertConfig.title}</Text>
                        <Text style={styles.modalMessage}>{alertConfig.message}</Text>

                        <View style={styles.modalActions}>
                            {alertConfig.showCancel && (
                                <TouchableOpacity
                                    style={[styles.modalBtn, styles.cancelBtn]}
                                    onPress={closeAlert}
                                >
                                    <Text style={styles.cancelBtnText}>{alertConfig.cancelText}</Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity
                                style={[styles.modalBtn,
                                alertConfig.type === 'error' || alertConfig.type === 'warning' ? styles.confirmBtnDestructive : styles.confirmBtn
                                ]}
                                onPress={() => {
                                    if (alertConfig.onConfirm) alertConfig.onConfirm();
                                    else closeAlert();
                                }}
                            >
                                <Text style={styles.confirmBtnText}>{alertConfig.confirmText}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },

    header: {
        paddingTop: 60,
        paddingBottom: 30,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        alignItems: 'center'
    },
    headerContent: { alignItems: 'center' },
    avatarContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 10
    },
    headerName: { fontSize: 20, fontFamily: 'Tajawal_700Bold', color: '#fff', marginBottom: 4 },
    headerEmail: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#e0e7ff' },

    content: { padding: 20, marginTop: -20 },

    section: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
        elevation: 2,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 8
    },
    sectionHeader: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', marginBottom: 16 },
    sectionTitle: { fontSize: 16, fontFamily: 'Tajawal_700Bold', color: '#1e293b', textAlign: 'left' },
    editBtnText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#4f46e5' },

    formGroup: { marginBottom: 16 },
    label: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', marginBottom: 6, textAlign: 'right' },
    input: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        textAlign: 'right',
        fontFamily: 'Tajawal_500Medium',
        fontSize: 14,
        color: '#1e293b'
    },
    inputEditable: { borderColor: '#4f46e5', backgroundColor: '#fff' },
    inputDisabled: { color: '#94a3b8' },

    saveDetailsBtn: {
        backgroundColor: '#4f46e5',
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: 'center',
        marginTop: 8
    },
    saveDetailsText: { color: '#fff', fontFamily: 'Tajawal_700Bold', fontSize: 14 },

    actionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9'
    },
    actionIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#eef2ff',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 12
    },
    actionText: { flex: 1, textAlign: 'right', fontFamily: 'Tajawal_500Medium', fontSize: 14, color: '#1e293b' },

    infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, width: '100%' },
    infoLabel: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'right' },
    infoValue: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#1e293b', textAlign: 'right' },
    deviceIdText: { fontSize: 12, fontFamily: 'monospace', color: '#94a3b8' },

    logoutBtn: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#fee2e2',
        borderRadius: 16,
        paddingVertical: 14,
        gap: 8,
        marginTop: 10
    },
    logoutText: { fontSize: 15, fontFamily: 'Tajawal_700Bold', color: '#ef4444' },

    footer: { alignItems: 'center', marginTop: 40, paddingBottom: 20 },
    footerArabicText: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', marginBottom: 2 },
    footerEnglishText: { fontSize: 13, fontFamily: 'Tajawal_400Regular', color: '#94a3b8', marginBottom: 8 },
    socialRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },

    // Modal
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        width: '100%',
        maxWidth: 320,
        elevation: 10,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 10
    },
    iconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16
    },
    modalIconContainer: {
        width: 64,
        height: 64,
        borderRadius: 24,
        backgroundColor: '#eef2ff',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        paddingHorizontal: 12,
        width: '100%'
    },
    inputIcon: { marginRight: 8 },
    inputField: {
        flex: 1,
        paddingVertical: 12,
        textAlign: 'right',
        fontFamily: 'Tajawal_500Medium',
        fontSize: 14,
        color: '#1e293b'
    },
    modalSubtitle: {
        fontSize: 13,
        fontFamily: 'Tajawal_400Regular',
        color: '#64748b',
        textAlign: 'center',
        marginBottom: 24,
        marginTop: -8
    },
    iconError: { backgroundColor: '#fee2e2' },
    iconWarning: { backgroundColor: '#fef3c7' },
    iconSuccess: { backgroundColor: '#d1fae5' },
    iconInfo: { backgroundColor: '#eef2ff' },

    modalTitle: { fontSize: 20, fontFamily: 'Tajawal_700Bold', color: '#1e293b', marginBottom: 12, textAlign: 'center' },
    modalInputGroup: { marginBottom: 16, width: '100%' },
    modalMessage: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'center', lineHeight: 22, marginBottom: 24 },

    modalActions: { flexDirection: 'row', gap: 12, width: '100%' },
    modalBtn: { flex: 1, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    cancelBtn: { backgroundColor: '#f1f5f9' },
    confirmBtn: { backgroundColor: '#4f46e5' },
    confirmBtnDestructive: { backgroundColor: '#ef4444' },

    cancelBtnText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#64748b' },
    confirmBtnText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#fff' }
});
