import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Button, Alert, Vibration, Dimensions, Platform, TouchableOpacity, Animated, Easing, Modal, ActivityIndicator, TextInput, KeyboardAvoidingView, Image, NativeModules, ScrollView, Linking } from 'react-native';
import { GestureHandlerRootView, GestureDetector, Gesture } from 'react-native-gesture-handler';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as SecureStore from 'expo-secure-store';
import * as Device from 'expo-device';
import * as Application from 'expo-application';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { supabase } from '../lib/supabase';
import { savePendingAttendance, getPendingCount, attendanceExistsInPending } from '../lib/offlineStorage';
import { isOnline, startSync, setupAutoSync, addSyncListener, cleanupSync } from '../lib/syncEngine';

const { width, height } = Dimensions.get('window');

// Responsive calculations
const isTablet = width >= 768;
const isSmallPhone = width < 375;
const scale = width / 375; // Base width for iPhone 8
const moderateScale = (size) => size + (scale - 1) * size * 0.5;

// Responsive sizes
const SCAN_FRAME_SIZE = isTablet ? 350 : isSmallPhone ? 220 : 260;
const FONT_SCALE = isTablet ? 1.3 : isSmallPhone ? 0.9 : 1;
const SPACING_SCALE = isTablet ? 1.5 : isSmallPhone ? 0.8 : 1;

function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// ---------------------------------------------------------
// Custom Components
// ---------------------------------------------------------

const GenerativeQR = ({ size = 160, color = "#1f2937" }) => {
    const blockSize = size / 25;
    const blocks = [];

    for (let i = 0; i < 625; i++) {
        const row = Math.floor(i / 25);
        const col = i % 25;
        if (row < 7 && col < 7) { blocks.push(<View key={i} style={{ width: blockSize, height: blockSize }} />); continue; }
        if (row < 7 && col > 17) { blocks.push(<View key={i} style={{ width: blockSize, height: blockSize }} />); continue; }
        if (row > 17 && col < 7) { blocks.push(<View key={i} style={{ width: blockSize, height: blockSize }} />); continue; }

        const isFilled = Math.random() > 0.5;
        blocks.push(
            <View
                key={i}
                style={{
                    width: blockSize,
                    height: blockSize,
                    backgroundColor: isFilled ? color : 'transparent',
                    opacity: isFilled ? 0.9 : 0,
                    borderRadius: 0.5
                }}
            />
        );
    }

    const FinderPattern = ({ top, left, right, bottom }) => (
        <View style={{
            position: 'absolute', top, left, right, bottom,
            width: blockSize * 7, height: blockSize * 7,
            borderWidth: blockSize, borderColor: color,
            justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent'
        }}>
            <View style={{ width: blockSize * 3, height: blockSize * 3, backgroundColor: color }} />
        </View>
    );

    return (
        <View style={{ width: size, height: size, flexDirection: 'row', flexWrap: 'wrap', backgroundColor: 'transparent', position: 'relative' }}>
            {blocks}
            <FinderPattern top={0} left={0} />
            <FinderPattern top={0} right={0} />
            <FinderPattern bottom={0} left={0} />
        </View>
    );
};

// Nice Custom Alert Modal for Result
const ResultModal = ({ visible, type, title, message, onClose }) => {
    return (
        <Modal animationType="fade" transparent={true} visible={visible} onRequestClose={onClose}>
            <View style={styles.modalBackground}>
                <View style={styles.resultCard}>
                    <View style={[styles.resultIcon, type === 'success' ? styles.iconSuccess : styles.iconError]}>
                        <Ionicons
                            name={type === 'success' ? "checkmark" : "warning"}
                            size={40}
                            color="#fff"
                        />
                    </View>
                    <Text style={styles.resultTitle}>{title}</Text>
                    <Text style={styles.resultMessage}>{message}</Text>

                    <TouchableOpacity
                        style={[styles.resultButton, type === 'success' ? styles.btnSuccess : styles.btnError]}
                        onPress={onClose}
                    >
                        <Text style={styles.resultButtonText}>
                            {type === 'success' ? 'تم' : 'حاول مرة أخرى'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

// New Custom Confirmation Modal
const ConfirmationModal = ({ visible, name, id, onConfirm, onCancel }) => {
    return (
        <Modal animationType="fade" transparent={true} visible={visible} onRequestClose={onCancel}>
            <View style={styles.modalBackground}>
                <View style={styles.confirmCard}>
                    <View style={styles.confirmHeader}>
                        <Ionicons name="person-circle" size={64} color="#4f46e5" />
                    </View>

                    <Text style={styles.confirmTitle}>تأكيد الهوية</Text>
                    <Text style={styles.confirmSubtitle}>هل هذا هو اسمك الصحيح؟</Text>

                    <View style={styles.studentInfoContainer}>
                        <Text style={styles.studentName}>{name}</Text>
                        <Text style={styles.studentId}>{id}</Text>
                    </View>

                    <View style={styles.warningContainer}>
                        <Ionicons name="alert-circle" size={16} color="#d97706" />
                        <Text style={styles.warningText}>تنبيه: لا يمكن تغيير الرقم بعد التأكيد</Text>
                    </View>

                    <View style={styles.confirmActions}>
                        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
                            <Text style={styles.cancelButtonText}>لا، خطأ</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.confirmButton} onPress={onConfirm}>
                            <Text style={styles.confirmButtonText}>نعم، تأكيد</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// Note: CameraPermissionModal removed - Apple Compliance: Direct permission request without dismissible modal

// New Premium Security Alert Modal - Redesigned
const SecurityAlertModal = ({ visible, title, message, buttonText, onConfirm }) => {
    return (
        <Modal animationType="fade" transparent={true} visible={visible} onRequestClose={() => { }}>
            <View style={styles.modalBackground}>
                <View style={[styles.resultCard, { padding: 0, overflow: 'hidden', borderWidth: 0 }]}>

                    {/* Header - Red Gradient with darker tone */}
                    <LinearGradient
                        colors={['#ef4444', '#991b1b']}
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
                                <Ionicons name="shield" size={38} color="#fff" />
                            </View>
                        </View>
                    </LinearGradient>

                    <View style={{ padding: 24, paddingTop: 28, alignItems: 'center', width: '100%' }}>
                        <Text style={{ fontSize: 22, fontFamily: 'Tajawal_700Bold', color: '#b91c1c', marginBottom: 12, textAlign: 'center' }}>
                            {title || 'تنبيه أمني هام'}
                        </Text>

                        <Text style={{ fontSize: 16, fontFamily: 'Tajawal_500Medium', color: '#4b5563', textAlign: 'center', lineHeight: 26, marginBottom: 32 }}>
                            {message || `تم اكتشاف تغيير في بيانات الجهاز.\nيرجى إعادة تأكيد هويتك للمتابعة.`}
                        </Text>

                        <TouchableOpacity
                            style={{
                                width: '100%',
                                backgroundColor: '#ef4444',
                                paddingVertical: 16,
                                borderRadius: 16,
                                alignItems: 'center',
                                flexDirection: 'row',
                                justifyContent: 'center',
                                gap: 10,
                                shadowColor: '#ef4444',
                                shadowOffset: { width: 0, height: 4 },
                                shadowOpacity: 0.3,
                                shadowRadius: 8,
                                elevation: 6
                            }}
                            onPress={onConfirm}
                        >
                            <Text style={{ color: '#fff', fontFamily: 'Tajawal_700Bold', fontSize: 16 }}>{buttonText || 'مراجعة البيانات'}</Text>
                            <Ionicons name="arrow-back" size={22} color="#fff" style={{ transform: [{ rotate: '180deg' }] }} />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// ---------------------------------------------------------
// Main Screen
// ---------------------------------------------------------

export default function ScannerScreen() {
    const insets = useSafeAreaInsets();
    const [permission, requestPermission] = useCameraPermissions();
    const [scanned, setScanned] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [deviceId, setDeviceId] = useState(null);
    const [statusMessage, setStatusMessage] = useState("تحليل كود الحضور...");
    const [zoom, setZoom] = useState(0);
    const [showLoginPrompt, setShowLoginPrompt] = useState(false);
    const [torch, setTorch] = useState(false);

    // VPN Detection
    const [isVpnDetected, setIsVpnDetected] = useState(false);
    const [checkingVpn, setCheckingVpn] = useState(true);

    // Developer Mode Detection
    const [isSecurityRiskDetected, setIsSecurityRiskDetected] = useState(false);
    const [securityRiskType, setSecurityRiskType] = useState(null); // 'root' | 'emulator'

    // Student ID
    const [studentId, setStudentId] = useState(null);
    const [showIdModal, setShowIdModal] = useState(false);
    const [tempId, setTempId] = useState('');


    // Modal States
    const [resultData, setResultData] = useState({ visible: false, type: 'success', title: '', message: '' });
    const [confirmationData, setConfirmationData] = useState({ visible: false, name: '', id: '' });
    // State for dynamic security modal (replaces simple showSecurityModal boolean)
    const [securityModalConfig, setSecurityModalConfig] = useState({ visible: false, title: '', message: '', buttonText: '' });

    // Student Reports State
    const [showReportsModal, setShowReportsModal] = useState(false);
    const [reportsData, setReportsData] = useState([]);
    const [loadingReports, setLoadingReports] = useState(false);

    // Offline/Sync State
    const [networkStatus, setNetworkStatus] = useState('online'); // 'online' | 'offline' | 'syncing'
    const [pendingSyncCount, setPendingSyncCount] = useState(0);

    const cameraRef = useRef(null);
    const scanAnim = useRef(new Animated.Value(0)).current;
    const popupScanAnim = useRef(new Animated.Value(0)).current;

    // For pinch to zoom
    const lastZoom = useRef(0);
    const lastUpdateTime = useRef(0);

    const pinchGesture = Gesture.Pinch()
        .onStart(() => {
            lastZoom.current = zoom;
            lastUpdateTime.current = Date.now();
        })
        .onUpdate((event) => {
            // Throttle updates to every 50ms for better performance on low-end devices
            const now = Date.now();
            if (now - lastUpdateTime.current < 50) return;
            lastUpdateTime.current = now;

            // Scale factor: 1 = no change, <1 = zoom out, >1 = zoom in
            const scaleFactor = event.scale;

            // Calculate zoom change based on scale with lower sensitivity
            const zoomChange = (scaleFactor - 1) * 0.25; // 0.25 for smoother feel
            const newZoom = Math.max(0, Math.min(1, lastZoom.current + zoomChange));

            // Only update if change is significant (2% threshold)
            if (Math.abs(newZoom - zoom) > 0.02) {
                setZoom(newZoom);
            }
        })
        .runOnJS(true);

    const translateY = scanAnim.interpolate({ inputRange: [0, 1], outputRange: [0, SCAN_FRAME_SIZE - 20] });
    const popupTranslateY = popupScanAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 180] });

    const startScanAnimation = () => {
        scanAnim.setValue(0);
        Animated.loop(
            Animated.sequence([
                Animated.timing(scanAnim, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(scanAnim, { toValue: 0, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
            ])
        ).start();
    };

    const startPopupScanAnimation = () => {
        popupScanAnim.setValue(0);
        Animated.loop(
            Animated.sequence([
                Animated.timing(popupScanAnim, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true }),
                Animated.timing(popupScanAnim, { toValue: 0, duration: 1200, easing: Easing.linear, useNativeDriver: true })
            ])
        ).start();
    };

    const checkVpnStatus = async () => {
        try {
            setCheckingVpn(true);

            // Try multiple VPN detection APIs for better accuracy
            let isVpn = false;

            // Method 1: ip-api.com (most reliable)
            try {
                const controller1 = new AbortController();
                const timeout1 = setTimeout(() => controller1.abort(), 5000);

                const response1 = await fetch('http://ip-api.com/json/?fields=status,proxy,hosting,mobile', {
                    signal: controller1.signal
                });
                clearTimeout(timeout1);

                // Check if response is JSON
                const contentType1 = response1.headers.get('content-type');
                if (contentType1 && contentType1.includes('application/json')) {
                    const data1 = await response1.json();
                    if (data1.proxy === true || data1.hosting === true) {
                        isVpn = true;
                        console.log('VPN detected via ip-api.com');
                    }
                }
            } catch (e) {
                // Silent fail - don't spam console
                if (__DEV__) console.log('ip-api.com check skipped');
            }

            // Method 2: ipapi.co (backup) - Only if first method didn't detect VPN
            if (!isVpn) {
                try {
                    const controller2 = new AbortController();
                    const timeout2 = setTimeout(() => controller2.abort(), 5000);

                    const response2 = await fetch('https://ipapi.co/json/', {
                        signal: controller2.signal
                    });
                    clearTimeout(timeout2);

                    // Check if response is JSON before parsing
                    const contentType2 = response2.headers.get('content-type');
                    if (contentType2 && contentType2.includes('application/json')) {
                        const text = await response2.text();
                        // Extra validation: check if starts with { (valid JSON)
                        if (text.trim().startsWith('{')) {
                            const data2 = JSON.parse(text);
                            // Check for datacenter/hosting IPs (common for VPNs)
                            if (data2.org && (
                                data2.org.toLowerCase().includes('vpn') ||
                                data2.org.toLowerCase().includes('proxy') ||
                                data2.org.toLowerCase().includes('hosting') ||
                                data2.org.toLowerCase().includes('cloud') ||
                                data2.org.toLowerCase().includes('digitalocean') ||
                                data2.org.toLowerCase().includes('amazon') ||
                                data2.org.toLowerCase().includes('google cloud') ||
                                data2.org.toLowerCase().includes('microsoft') ||
                                data2.org.toLowerCase().includes('linode') ||
                                data2.org.toLowerCase().includes('vultr') ||
                                data2.org.toLowerCase().includes('ovh')
                            )) {
                                isVpn = true;
                                console.log('VPN detected via ipapi.co (org check):', data2.org);
                            }
                        }
                    }
                } catch (e) {
                    // Silent fail - don't spam console
                    if (__DEV__) console.log('ipapi.co check skipped');
                }
            }

            // Method 3: vpnapi.io (most accurate, free tier: 1000 req/day)
            if (!isVpn) {
                try {
                    const controller3 = new AbortController();
                    const timeout3 = setTimeout(() => controller3.abort(), 5000);

                    const response3 = await fetch('https://vpnapi.io/api/?key=free', {
                        signal: controller3.signal
                    });
                    clearTimeout(timeout3);

                    const contentType3 = response3.headers.get('content-type');
                    if (contentType3 && contentType3.includes('application/json')) {
                        const data3 = await response3.json();
                        if (data3.security) {
                            if (data3.security.vpn || data3.security.proxy || data3.security.tor || data3.security.relay) {
                                isVpn = true;
                                console.log('VPN detected via vpnapi.io');
                            }
                        }
                    }
                } catch (e) {
                    // Silent fail
                    if (__DEV__) console.log('vpnapi.io check skipped');
                }
            }

            // BYPASS FOR APPLE REVIEW & LOGIN
            // We must allow the Demo User (20249999) to pass even if on Apple's corporate VPN/Proxy.
            // We also allow null studentId so users can reach the ID entry screen.
            if (isVpn) {
                if (!studentId || studentId === '20249999') {
                    console.log('⚠️ VPN detected but ignored for Demo/Login:', studentId);
                    setIsVpnDetected(false); // Allow access
                } else {
                    console.log('⚠️ VPN/Proxy DETECTED - Blocking access for:', studentId);
                    setIsVpnDetected(true);
                    Vibration.vibrate([0, 500, 200, 500]);
                }
            } else {
                setIsVpnDetected(false);
                console.log('✅ No VPN detected');
            }
            setCheckingVpn(false);
        } catch (error) {
            if (__DEV__) console.log('VPN check error:', error.message);
            // If all APIs fail, allow access (fail-open for user experience)
            setIsVpnDetected(false);
            setCheckingVpn(false);
        }
    };

    const checkSecurityStatus = async () => {
        try {
            // 1. Check if running on a physical device
            const isDevice = Device.isDevice;

            // 2. Check for Root (Android) or Jailbreak (iOS) - wrapped in try-catch for Expo Go
            let isRooted = false;
            try {
                if (typeof Device.isRootedExperimentalAsync === 'function') {
                    isRooted = await Device.isRootedExperimentalAsync();
                }
            } catch (rootCheckError) {
                console.log("Root check not available:", rootCheckError.message);
            }

            if (isRooted) {
                console.log("Security Risk: Device is Rooted/Jailbroken");
                setIsSecurityRiskDetected(true);
                setSecurityRiskType('root');
                Vibration.vibrate([0, 500, 200, 500]);
                return;
            }

            // 3. Status Check for Emulators
            if (Platform.OS === 'android') {
                const isEmulator = !isDevice ||
                    Device.brand === 'google' && Device.modelName?.includes('sdk') ||
                    Device.modelName?.toLowerCase().includes('emulator') ||
                    Device.modelName?.toLowerCase().includes('simulator');

                if (isEmulator && !__DEV__) {
                    console.log("Security Risk: Android Emulator Detected");
                    setIsSecurityRiskDetected(true);
                    setSecurityRiskType('emulator');
                    Vibration.vibrate([0, 500, 200, 500]);
                    return;
                }
            } else {
                const isSimulator = !isDevice;
                if (isSimulator && !__DEV__) {
                    console.log("Security Risk: iOS Simulator Detected");
                    setIsSecurityRiskDetected(true);
                    setSecurityRiskType('emulator');
                    Vibration.vibrate([0, 500, 200, 500]);
                    return;
                }
            }

            setIsSecurityRiskDetected(false); // All clear

        } catch (error) {
            console.log('Security check error:', error);
            // Fail safe: don't block on error
            setIsSecurityRiskDetected(false);
        }
    };

    const checkDeviceBindingStatus = async () => {
        if (!studentId || !deviceId) return;
        // Check binding status periodically

        try {
            const { data, error } = await supabase.rpc('check_device_binding', {
                p_university_id: studentId,
                p_device_id: deviceId
            });

            if (error) {
                console.log("Device Check Error:", error);
                return;
            }

            console.log("Device Binding Status:", data?.status);

            // If status is 'unbound', it means the admin cleared the device from the server.
            // We should clear the local student ID to allow re-entry.
            if (data?.status === 'unbound') {
                if (showIdModal) return; // Already showing modal
                if (securityModalConfig.visible) return; // Already showing alert

                setSecurityModalConfig({
                    visible: true,
                    title: 'تنبيه أمني',
                    message: 'تم فك ارتباط هذا الجهاز بحساب الطالب من قبل النظام.\n\nيرجى إعادة إدخال الرقم الجامعي لربط الجهاز الجديد.',
                    buttonText: 'تحديث البيانات'
                });
            }

        } catch (err) {
            console.log("Device Check Exception:", err);
        }
    };

    useEffect(() => {
        initializeScanner();
        startScanAnimation();
        checkSecurityStatus();

        // Delay VPN check by 2 seconds to not affect initial loading
        const vpnTimeout = setTimeout(checkVpnStatus, 2000);

        // Check VPN status every 2 minutes (reduced from 60s for better battery)
        const vpnInterval = setInterval(checkVpnStatus, 120000);

        // Check Device Binding every 60 seconds (reduced from 10s for better performance)
        const bindingInterval = setInterval(checkDeviceBindingStatus, 60000);

        // Also check immediately after a short delay to allow IDs to load
        const initialBindingCheck = setTimeout(checkDeviceBindingStatus, 3000);

        return () => {
            clearTimeout(vpnTimeout);
            clearInterval(vpnInterval);
            clearInterval(bindingInterval);
            clearTimeout(initialBindingCheck);
        };
    }, [studentId, deviceId]);

    // Restart Scan Animation when modals close
    useEffect(() => {
        if (!isVerifying && !showIdModal && !confirmationData.visible) {
            startScanAnimation();
        }
    }, [isVerifying, showIdModal, confirmationData.visible]);

    // Auto-sync when network comes back online
    useEffect(() => {
        const networkUnsubscribe = setupAutoSync();

        // Listen to sync status changes to notify user
        const syncUnsubscribe = addSyncListener((status) => {
            if (status.status === 'complete' && status.successCount > 0) {
                // Get synced session numbers
                const sessions = status.syncedSessions || [];
                const distinctSessions = [...new Set(sessions)]; // Remove duplicates

                let message = `تم استعادة الاتصال بالإنترنت ✅\nتم إرسال ${status.successCount} سجل حضور بنجاح.`;

                if (distinctSessions.length > 0) {
                    message += `\n\nتم تسجيل الحضور في المحاضرة رقم: ${distinctSessions.join(', ')}`;
                }

                setResultData({
                    visible: true,
                    type: 'success',
                    title: 'تمت المزامنة بنجاح 🔄',
                    message: message
                });

                // Auto-close after 5 seconds for sync message
                setTimeout(() => {
                    setResultData(prev => ({ ...prev, visible: false }));
                }, 5000);

                if (status.pendingCount !== undefined) {
                    setPendingSyncCount(status.pendingCount);
                }
            } else if (status.pendingCount !== undefined) {
                setPendingSyncCount(status.pendingCount);
            }
        });

        return () => {
            networkUnsubscribe && networkUnsubscribe();
            syncUnsubscribe && syncUnsubscribe();
            cleanupSync();
        };
    }, []);

    const initializeScanner = async () => {
        try {
            let id = null;

            // Try to get hardware ID first
            try {
                if (Platform.OS === 'android') {
                    // androidId is a property, not a function in some SDK versions
                    id = Application.androidId || (typeof Application.getAndroidId === 'function' ? Application.getAndroidId() : null);
                } else if (Platform.OS === 'ios') {
                    id = await Application.getIosIdForVendorAsync();
                }
            } catch (hwError) {
                console.log("Hardware ID not available (Expo Go mode):", hwError.message);
            }

            // Fallback for web, Expo Go, or failure
            if (!id) {
                id = await SecureStore.getItemAsync('device_fingerprint');
                if (!id) {
                    id = generateUUID();
                    await SecureStore.setItemAsync('device_fingerprint', id);
                }
            } else {
                // If we got a hardware ID, ensure we save it to store too for consistency checks 
                await SecureStore.setItemAsync('device_fingerprint', id);
            }

            console.log("Device ID:", id);
            setDeviceId(id);

            // Check if device is already bound to someone else
            try {
                const { data: ownerData, error: ownerError } = await supabase.rpc('check_device_owner', { p_device_id: id });
                const storedStudentId = await SecureStore.getItemAsync('student_university_id');

                if (!ownerError && ownerData && ownerData.is_bound) {
                    console.log("Device Bound To:", ownerData.student_name);

                    // If device is bound to X, but I am logged in as Y (or not logged in), WARN ME.
                    // Or if I am logged in as X, it's fine.
                    if (!storedStudentId || storedStudentId !== ownerData.university_id) {
                        setSecurityModalConfig({
                            visible: true,
                            title: 'تنبيه أمني',
                            message: `هذا الجهاز مرتبط بالفعل بحساب الطالب: "${ownerData.student_name}"\n\nلا يمكن لطالب آخر استخدام هذا الجهاز لتسجيل الحضور.`,
                            buttonText: 'حسناً، فهمت'
                        });
                    }
                }

                if (storedStudentId) {
                    setStudentId(storedStudentId);
                } else {
                    setShowIdModal(true);
                }
            } catch (checkErr) {
                console.log("Owner Check Skipped:", checkErr);
                // Proceed normally if check fails
                const storedStudentId = await SecureStore.getItemAsync('student_university_id');
                if (storedStudentId) setStudentId(storedStudentId);
                else setShowIdModal(true);
            }
        } catch (error) {
            console.error("Error in initializeScanner:", error);
            // Fallback to random
            const fallback = generateUUID();
            setDeviceId(fallback);
            await SecureStore.setItemAsync('device_fingerprint', fallback);
            setShowIdModal(true);
        }
    };

    const handleSaveId = async () => {
        if (!tempId.trim()) return;

        // Disable potential multiple tabs
        if (isVerifying) return;
        setIsVerifying(true);

        try {
            // Check if student exists in DB AND check binding status
            // We can check if it's already bound to ANOTHER device
            const { data, error } = await supabase
                .from('students')
                .select('name, device_id')
                .eq('university_id', tempId.trim())
                .single();

            if (error || !data) {
                // Close ID Modal first to allow the Error Modal to show (iOS limitation)
                setShowIdModal(false);
                setIsVerifying(false);

                // Add delay to ensure modal is fully closed before showing the new one
                setTimeout(() => {
                    setResultData({
                        visible: true,
                        type: 'error',
                        title: 'خطأ',
                        message: "هذا الرقم الجامعي غير مسجل في النظام."
                    });
                }, 300);
                return;
            }

            // Check if bound to another device
            if (data.device_id && data.device_id !== deviceId) {
                // Close ID Modal first to allow the new Alert Modal to show (iOS limitation)
                setShowIdModal(false);

                // Add delay to ensure modal is fully closed before showing the new one
                setTimeout(() => {
                    setSecurityModalConfig({
                        visible: true,
                        title: 'تنبيه أمني - جهاز غير مصرح',
                        message: 'عفواً، هذا الحساب مرتبط بجهاز آخر بالفعل.\n\nلا يمكنك استخدام جهاز مختلف لتسجيل الحضور. يرجى استخدام جهازك الأصلي أو طلب فك الارتباط من المسؤول.',
                        buttonText: 'فهمت'
                    });
                }, 500);

                // Clear state when modal is dismissed (handled by modal callback potentially, 
                // but here we just need to stop verifying)
                setTempId('');
                setIsVerifying(false);
                return;
            }

            // Show Custom Confirmation Modal
            setConfirmationData({
                visible: true,
                name: data.name,
                id: tempId.trim()
            });
            setIsVerifying(false); // Stop loading to show confirmation

        } catch (err) {
            console.error(err);
            // Close ID Modal first to allow the Error Modal to show (iOS limitation)
            setShowIdModal(false);
            setIsVerifying(false);

            setTimeout(() => {
                setResultData({
                    visible: true,
                    type: 'error',
                    title: 'خطأ',
                    message: "حدث خطأ أثناء التحقق. تأكد من اتصالك بالإنترنت."
                });
            }, 300);
        }
    };

    const confirmIdentity = async () => {
        const { name, id } = confirmationData;

        try {
            // BIND DEVICE IMMEDIATELY
            const { error } = await supabase.rpc('bind_student_device', {
                p_university_id: id,
                p_device_id: deviceId
            });

            if (error) {
                console.error("Binding Error:", error);
                Alert.alert('خطأ', 'فشل ربط الجهاز. يرجى المحاولة مرة أخرى.');
                return;
            }

            await SecureStore.setItemAsync('student_university_id', id);
            await SecureStore.setItemAsync('student_name', name);
            setStudentId(id);

            setConfirmationData({ visible: false, name: '', id: '' });
            setShowIdModal(false);

        } catch (e) {
            console.error("Confirmation Error:", e);
            Alert.alert('خطأ', 'حدث خطأ غير متوقع.');
        }
    };

    const cancelIdentity = () => {
        setConfirmationData({ visible: false, name: '', id: '' });

        // Show guidance message
        setTimeout(() => {
            setResultData({
                visible: true,
                type: 'error', // Using error style for attention
                title: 'تنبيه هام',
                message: 'من فضلك توجه إلى معيد المادة أو دكتور المقرر لمراجعة بياناتك في النظام، حيث أن بياناتك المسجلة قد تكون غير صحيحة.'
            });
        }, 300); // Small delay for smooth transition
    };

    const resetScanner = () => {
        setIsVerifying(false);
        setScanned(false);
        setStatusMessage("تحليل كود الحضور...");
    };

    const closeResultModal = () => {
        setResultData(prev => ({ ...prev, visible: false }));
        // Delay before re-enabling scanner for smooth transition
        setTimeout(() => {
            setScanned(false);
        }, 500);
    };

    // Base64 Polyfill
    const atob = (input) => {
        try {
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
            let str = input.replace(/=+$/, '');
            let output = '';
            if (str.length % 4 == 1) throw new Error("Invalid Length");
            for (let bc = 0, bs = 0, buffer, i = 0;
                buffer = str.charAt(i++);
                ~buffer && (bs = bc % 4 ? bs * 64 + buffer : buffer,
                    bc++ % 4) ? output += String.fromCharCode(255 & bs >> (-2 * bc & 6)) : 0
            ) {
                buffer = chars.indexOf(buffer);
            }
            return output;
        } catch (e) {
            return null; // Return null on failure instead of throwing immediately
        }
    };

    const handleBarCodeScanned = async ({ type, data }) => {
        if (scanned) return;
        setScanned(true);
        Vibration.vibrate(50); // Short vibration (50ms)

        // If no student ID, prompt to register
        if (!studentId) {
            setShowLoginPrompt(true);
            return;
        }

        setIsVerifying(true);
        startPopupScanAnimation();

        // const startTime = Date.now();

        try {
            console.log("Raw Scanned Data:", data);

            let payload;
            let cleanData = data.trim();

            // Attempt 1: Direct JSON parsing
            try {
                payload = JSON.parse(cleanData);
            } catch (e) { }

            // Attempt 2: Base64 Decode
            if (!payload) {
                const decoded = atob(cleanData);
                if (decoded) {
                    try {
                        payload = JSON.parse(decoded);
                    } catch (e) { }
                }
            }

            // Attempt 3: URL Param Extraction (if it's a full URL)
            if (!payload && cleanData.includes('data=')) {
                // ...?data=BASE64_STRING
                const matches = cleanData.match(/data=([^&]*)/);
                if (matches && matches[1]) {
                    const urlDecoded = decodeURIComponent(matches[1]);
                    // Try decoding that
                    let decoded = atob(urlDecoded);
                    if (decoded) {
                        try {
                            payload = JSON.parse(decoded);
                        } catch (e) { }
                    }
                }
            }

            if (!payload || !payload.c || !payload.t) {
                // Debugging: Show first 15 chars in error
                throw new Error(`كود غير صالح: ${cleanData.substring(0, 15)}...`);
            }

            setStatusMessage("جاري التحقق من الهوية...");

            // Helper function to show result
            const showResult = (resultConfig) => {
                // Close verification modal first
                setIsVerifying(false);

                // Wait for verification modal to close, then show result
                setTimeout(() => {
                    setResultData(resultConfig);

                    // Auto-close after 4 seconds
                    setTimeout(() => {
                        setResultData(prev => ({ ...prev, visible: false }));
                        setScanned(false);
                    }, 4000);
                }, 500); // 500ms delay
            };

            // Check if online
            const online = await isOnline();

            if (!online) {
                // Offline - save locally for later sync
                setStatusMessage("حفظ الحضور محلياً...");

                const attendanceData = {
                    studentId: studentId,
                    courseId: payload.c,
                    sessionType: payload.t,
                    sessionNumber: payload.w,
                    deviceId: deviceId,
                    deviceName: Device.modelName || Device.productName || 'Unknown Device'
                };

                const saveResult = await savePendingAttendance(attendanceData);

                if (saveResult.success) {
                    const pendingCount = await getPendingCount();
                    showResult({
                        visible: true,
                        type: 'success',
                        title: 'تم حفظ الحضور 📦',
                        message: `✅ تم حفظ حضورك بنجاح\n\n📴 أنت غير متصل بالإنترنت\n🔄 سيتم إرساله تلقائياً عند توفر الاتصال\n\n📊 ${pendingCount} في الانتظار`
                    });
                } else {
                    showResult({
                        visible: true,
                        type: 'error',
                        title: 'خطأ',
                        message: 'فشل حفظ الحضور محلياً'
                    });
                }
                return;
            }

            // Online: Try to submit directly
            setStatusMessage("تسجيل الحضور...");

            const { data: rpcResponse, error: rpcError } = await supabase.rpc('submit_attendance_mobile', {
                p_university_id: studentId,
                p_course_id: payload.c,
                p_session_type: payload.t,
                p_session_number: payload.w,
                p_device_info: deviceId,
                p_device_name: Device.modelName || Device.productName || 'Unknown Device',
                p_ip_address: 'mobile-app',
                p_location: null
            });

            if (rpcError) {
                console.error("RPC Error:", rpcError);
                if (rpcError.code === '42501') throw new Error("غير مصرح لك بتسجيل الحضور.");
                throw new Error(rpcError.message || "فشل تسجيل الحضور.");
            }

            console.log('✅ RPC Response:', rpcResponse);

            if (rpcResponse.success) {
                // التمييز بين التسجيل الجديد والتسجيل المسبق
                if (rpcResponse.status === 'already_marked') {
                    // الطالب مسجل بالفعل في هذه المحاضرة
                    showResult({
                        visible: true,
                        type: 'success',
                        title: 'أنت مسجل بالفعل ✓',
                        message: rpcResponse.message || 'لقد تم تسجيل حضورك مسبقاً في هذه المحاضرة'
                    });
                } else {
                    // تسجيل حضور جديد ناجح
                    showResult({
                        visible: true,
                        type: 'success',
                        title: 'تم تسجيل الحضور بنجاح ✓',
                        message: rpcResponse.message || 'تم تسجيل حضورك في المحاضرة'
                    });
                }
            } else {
                showResult({
                    visible: true,
                    type: 'error',
                    title: 'تنبيه',
                    message: rpcResponse.message
                });
            }

        } catch (err) {
            console.error("Scan Process Error:", err);
            setIsVerifying(false);

            // Show error result
            setResultData({
                visible: true,
                type: 'error',
                title: 'خطأ',
                message: err.message
            });

            // Auto-reset after 2.5 seconds
            setTimeout(() => {
                setResultData(prev => ({ ...prev, visible: false }));
                setScanned(false);
            }, 3500);
        }
    };

    // Fetch Student Reports using secure RPC
    const fetchStudentReports = async () => {
        if (!studentId) return;

        setLoadingReports(true);
        setShowReportsModal(true);

        try {
            console.log('🔍 Fetching reports for student ID:', studentId);

            // Use secure RPC function
            const { data, error } = await supabase.rpc('get_student_reports', {
                p_university_id: studentId
            });

            console.log('📊 Reports Data:', data, 'Error:', error);

            if (error) {
                console.log('❌ RPC Error:', error);
                setReportsData([]);
            } else {
                setReportsData(data || []);
            }
        } catch (err) {
            console.log('Fetch Reports Error:', err);
            setReportsData([]);
        } finally {
            setLoadingReports(false);
        }
    };

    // Calculate warning status based on absence rate
    const getWarningStatus = (absentCount, totalSessions) => {
        if (totalSessions === 0) return { status: 'safe', label: 'لا يوجد تنبيه', color: '#16a34a', bgColor: '#dcfce7' };

        const absentRate = (absentCount / totalSessions) * 100;

        if (absentRate >= 25) {
            return { status: 'ban', label: '⛔ حرمان من المادة', color: '#dc2626', bgColor: '#fee2e2' };
        } else if (absentRate >= 20) {
            return { status: 'warning2', label: '⚠️ إنذار ثاني', color: '#ea580c', bgColor: '#ffedd5' };
        } else if (absentRate >= 15) {
            return { status: 'warning1', label: '⚠️ إنذار أول', color: '#d97706', bgColor: '#fef3c7' };
        }
        return { status: 'safe', label: '✅ وضع آمن', color: '#16a34a', bgColor: '#dcfce7' };
    };

    // Generate PDF Report
    const generateReportPDF = async () => {
        try {
            const studentName = await SecureStore.getItemAsync('student_name') || 'الطالب';
            const currentDate = new Date().toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });

            let coursesHtml = '';
            reportsData.forEach(course => {
                const warning = getWarningStatus(course.absent, course.total);
                coursesHtml += `
                    <div style="background: #f8fafc; border-radius: 12px; padding: 16px; margin-bottom: 16px; border: 1px solid #e2e8f0;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                            <div>
                                <h3 style="margin: 0; color: #1e293b; font-size: 16px;">${course.coursename || course.courseName}</h3>
                                <p style="margin: 4px 0 0; color: #64748b; font-size: 12px;">${course.coursecode || course.courseCode}</p>
                            </div>
                            <div style="background: ${warning.bgColor}; color: ${warning.color}; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">
                                ${warning.label}
                            </div>
                        </div>
                        <div style="display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 12px;">
                            <div style="text-align: center;">
                                <div style="font-size: 20px; font-weight: bold; color: #16a34a;">${course.present}</div>
                                <div style="font-size: 11px; color: #64748b;">حضور</div>
                            </div>
                            <div style="text-align: center;">
                                <div style="font-size: 20px; font-weight: bold; color: #dc2626;">${course.absent}</div>
                                <div style="font-size: 11px; color: #64748b;">غياب</div>
                            </div>
                            <div style="text-align: center;">
                                <div style="font-size: 20px; font-weight: bold; color: #d97706;">${course.excused}</div>
                                <div style="font-size: 11px; color: #64748b;">عذر</div>
                            </div>
                            <div style="text-align: center;">
                                <div style="font-size: 20px; font-weight: bold; color: #4f46e5;">${course.rate}%</div>
                                <div style="font-size: 11px; color: #64748b;">نسبة الحضور</div>
                            </div>
                        </div>
                        ${course.lectures_present !== undefined ? `
                        <div style="display: flex; justify-content: space-around; margin-top: 12px; padding-top: 8px; border-top: 1px dashed #e2e8f0;">
                            <div style="text-align: center;">
                                <div style="font-size: 14px; font-weight: bold; color: #3b82f6;">${course.lectures_present || 0}/${course.lectures_total || 0}</div>
                                <div style="font-size: 10px; color: #64748b;">محاضرات</div>
                            </div>
                            <div style="text-align: center;">
                                <div style="font-size: 14px; font-weight: bold; color: #8b5cf6;">${course.sections_present || 0}/${course.sections_total || 0}</div>
                                <div style="font-size: 10px; color: #64748b;">سكاشن</div>
                            </div>
                            <div style="text-align: center;">
                                <div style="font-size: 14px; font-weight: bold; color: #ec4899;">${course.labs_present || 0}/${course.labs_total || 0}</div>
                                <div style="font-size: 10px; color: #64748b;">معامل</div>
                            </div>
                        </div>
                        ` : ''}
                    </div>
                `;
            });

            const htmlContent = `
                <!DOCTYPE html>
                <html dir="rtl" lang="ar">
                <head>
                    <meta charset="UTF-8">
                    <style>
                        * { font-family: 'Helvetica Neue', Arial, sans-serif; }
                        body { padding: 20px; background: #fff; }
                        .header { text-align: center; margin-bottom: 30px; }
                        .header h1 { color: #4f46e5; margin: 0; font-size: 24px; }
                        .header p { color: #64748b; margin: 8px 0 0; }
                        .student-info { background: #4f46e5; color: #fff; padding: 16px; border-radius: 12px; margin-bottom: 20px; text-align: center; }
                        .student-info h2 { margin: 0 0 4px; font-size: 18px; }
                        .student-info p { margin: 0; opacity: 0.9; font-size: 14px; }
                        .footer { text-align: center; margin-top: 30px; color: #94a3b8; font-size: 11px; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <h1>📊 تقرير الحضور والغياب</h1>
                        <p>${currentDate}</p>
                    </div>
                    <div class="student-info">
                        <h2>${studentName}</h2>
                        <p>الرقم الجامعي: ${studentId}</p>
                    </div>
                    ${coursesHtml}
                    <div class="footer">
                        <p>تم إنشاء هذا التقرير بواسطة EduMatrix</p>
                    </div>
                </body>
                </html>
            `;

            const { uri } = await Print.printToFileAsync({ html: htmlContent });

            // Share the PDF
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(uri, {
                    mimeType: 'application/pdf',
                    dialogTitle: 'تقرير الحضور والغياب'
                });
            } else {
                Alert.alert('تم الحفظ', 'تم حفظ التقرير في: ' + uri);
            }
        } catch (error) {
            console.log('PDF Generation Error:', error);
            Alert.alert('خطأ', 'فشل إنشاء التقرير. يرجى المحاولة مرة أخرى.');
        }
    };
    // Handle permission request - directly asks for camera permission
    const handleRequestPermission = async () => {
        await requestPermission();
    };


    if (!permission) return <View style={styles.container}><ActivityIndicator size="large" color="#4f46e5" /></View>;

    if (!permission.granted) {
        // Apple Compliance: No modal with dismiss option. Direct permission request flow.
        // If permission was denied and can't ask again, show Settings link instead
        const showSettingsLink = !permission.canAskAgain;

        return (
            <View style={[styles.container, { backgroundColor: '#f8fafc' }]}>
                <LinearGradient
                    colors={['#4f46e5', '#7c3aed']}
                    style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 }}
                >
                    {/* Logo */}
                    <Image
                        source={require('../../assets/edumatrix_logo.png')}
                        style={{ width: 200, height: 70, resizeMode: 'contain', tintColor: '#ffffff', marginBottom: 40 }}
                    />

                    {/* Icon */}
                    <View style={{
                        width: 120, height: 120, borderRadius: 60,
                        backgroundColor: 'rgba(255,255,255,0.2)',
                        justifyContent: 'center', alignItems: 'center',
                        marginBottom: 30
                    }}>
                        <Ionicons name="camera-outline" size={60} color="#fff" />
                    </View>

                    {/* Title */}
                    <Text style={{
                        fontSize: 24, fontFamily: 'Tajawal_700Bold',
                        color: '#fff', marginBottom: 16, textAlign: 'center'
                    }}>
                        {showSettingsLink ? 'إذن الكاميرا مطلوب' : 'ماسح حضور الطلاب'}
                    </Text>

                    {/* Description */}
                    <Text style={{
                        fontSize: 16, fontFamily: 'Tajawal_500Medium',
                        color: 'rgba(255,255,255,0.9)', textAlign: 'center',
                        lineHeight: 26, marginBottom: 40
                    }}>
                        {showSettingsLink
                            ? 'تم رفض إذن الكاميرا سابقاً.\nيرجى تفعيل الكاميرا من إعدادات الجهاز للمتابعة.'
                            : 'يحتاج التطبيق إلى الكاميرا\nلمسح رمز QR وتسجيل الحضور'}
                    </Text>

                    {/* Button - Directly requests permission or opens Settings */}
                    <TouchableOpacity
                        style={{
                            backgroundColor: '#fff',
                            paddingHorizontal: 40, paddingVertical: 16,
                            borderRadius: 30,
                            flexDirection: 'row-reverse',
                            alignItems: 'center', gap: 10
                        }}
                        onPress={showSettingsLink
                            ? () => Linking.openSettings()
                            : handleRequestPermission
                        }
                    >
                        <Text style={{
                            fontSize: 18, fontFamily: 'Tajawal_700Bold',
                            color: '#4f46e5'
                        }}>
                            {showSettingsLink ? 'فتح الإعدادات' : 'تفعيل الكاميرا'}
                        </Text>
                        <Ionicons
                            name={showSettingsLink ? "settings-outline" : "arrow-forward"}
                            size={22}
                            color="#4f46e5"
                            style={showSettingsLink ? {} : { transform: [{ rotate: '180deg' }] }}
                        />
                    </TouchableOpacity>

                    {/* Features */}
                    <View style={{ marginTop: 50, alignItems: 'center' }}>
                        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                            <Ionicons name="shield-checkmark" size={18} color="rgba(255,255,255,0.8)" />
                            <Text style={{ fontSize: 14, fontFamily: 'Tajawal_400Regular', color: 'rgba(255,255,255,0.8)' }}>
                                لا يتم تخزين أي صور
                            </Text>
                        </View>
                        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                            <Ionicons name="flash" size={18} color="rgba(255,255,255,0.8)" />
                            <Text style={{ fontSize: 14, fontFamily: 'Tajawal_400Regular', color: 'rgba(255,255,255,0.8)' }}>
                                مسح سريع وآمن
                            </Text>
                        </View>
                    </View>
                </LinearGradient>
            </View>
        );
    }

    return (
        <GestureHandlerRootView style={styles.container}>
            <CameraView
                ref={cameraRef}
                style={[StyleSheet.absoluteFill, { flex: 1 }]}
                facing="back"
                onBarcodeScanned={scanned || showIdModal || confirmationData.visible ? undefined : handleBarCodeScanned}
                barcodeScannerSettings={{
                    barcodeTypes: ["qr"],
                }}
                zoom={zoom}
                enableTorch={torch}
            />
            <GestureDetector gesture={pinchGesture}>
                <Animated.View style={styles.camera}>
                    <SafeAreaView style={styles.overlayContainer}>
                        {/* Flash Button - Right side visually */}
                        <View style={{ position: 'absolute', top: 50, left: 20, zIndex: 20 }}>
                            <TouchableOpacity
                                style={{
                                    backgroundColor: torch ? '#fbbf24' : 'rgba(0,0,0,0.5)',
                                    padding: 10,
                                    borderRadius: 25,
                                    borderWidth: 1,
                                    borderColor: torch ? '#fbbf24' : 'rgba(255,255,255,0.3)'
                                }}
                                onPress={() => setTorch(!torch)}
                            >
                                <Ionicons name={torch ? "flash" : "flash-off"} size={22} color={torch ? "#000" : "#fff"} />
                            </TouchableOpacity>
                        </View>

                        {/* Reports Button - Left side visually */}
                        {studentId && (
                            <View style={{ position: 'absolute', top: 50, right: 20, zIndex: 20 }}>
                                <TouchableOpacity
                                    style={{
                                        backgroundColor: 'rgba(79, 70, 229, 0.9)',
                                        paddingVertical: 6,
                                        paddingHorizontal: 12,
                                        borderRadius: 20,
                                        borderWidth: 1,
                                        borderColor: 'rgba(255,255,255,0.3)',
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 6
                                    }}
                                    onPress={fetchStudentReports}
                                >
                                    <Text style={{ color: '#fff', fontSize: 12, fontFamily: 'Tajawal_700Bold' }}>تقريرك</Text>
                                    <Ionicons name="stats-chart" size={16} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        )}

                        <View style={styles.header}>
                            <View style={styles.headerContent}>
                                <Image
                                    source={require('../../assets/edumatrix_logo.png')}
                                    style={{ width: 140, height: 45, resizeMode: 'contain', tintColor: '#ffffff' }}
                                />
                            </View>
                            <Text style={styles.subHeaderText}>ماسح حضور الطلاب</Text>
                        </View>

                        {/* ID Display or Prompt */}
                        {!showIdModal && (
                            <>
                                <TouchableOpacity
                                    onPress={() => {
                                        if (studentId) {
                                            setResultData({
                                                visible: true,
                                                type: 'success',
                                                title: 'الهوية مفعلة',
                                                message: 'تم تثبيت هويتك على هذا الجهاز بنجاح. لضمان أمان الحضور، لا يمكن تعديل الرقم الجامعي.'
                                            });
                                        } else {
                                            setShowIdModal(true);
                                        }
                                    }}
                                    style={[
                                        styles.idTag,
                                        !studentId ? {
                                            backgroundColor: '#4f46e5',
                                            elevation: 6,
                                            paddingHorizontal: 16,
                                            paddingVertical: 8,
                                            borderRadius: 24,
                                            shadowColor: '#4f46e5',
                                            shadowOffset: { width: 0, height: 2 },
                                            shadowOpacity: 0.3,
                                            shadowRadius: 4
                                        } : {
                                            // Premium "Locked" State
                                            backgroundColor: 'rgba(0, 0, 0, 0.5)',
                                            paddingHorizontal: 16,
                                            paddingVertical: 8,
                                            borderRadius: 20,
                                            borderWidth: 1,
                                            borderColor: 'rgba(255, 255, 255, 0.2)',
                                            marginBottom: 20
                                        }
                                    ]}
                                >
                                    <Text style={[
                                        styles.idTagText,
                                        !studentId ? {
                                            fontSize: 13,
                                            fontFamily: 'Tajawal_700Bold'
                                        } : {
                                            fontSize: 13,
                                            fontFamily: 'Tajawal_700Bold',
                                            color: '#fff'
                                        }
                                    ]}>{studentId ? `ID: ${studentId}` : 'اضغط لتسجيل الرقم الجامعي'}</Text>
                                    <Ionicons
                                        name={studentId ? "lock-closed" : "add-circle"}
                                        size={studentId ? 16 : 18}
                                        color={studentId ? "#fbbf24" : "#fff"}
                                        style={{ marginLeft: studentId ? 6 : 8 }}
                                    />
                                </TouchableOpacity>
                            </>
                        )}

                        <View style={[styles.scannerContainer, { marginTop: 80 }]}>
                            <View style={styles.scanFrame}>
                                <View style={[styles.corner, styles.topLeft]} />
                                <View style={[styles.corner, styles.topRight]} />
                                <View style={[styles.corner, styles.bottomLeft]} />
                                <View style={[styles.corner, styles.bottomRight]} />

                                {!isVerifying && !showIdModal && !confirmationData.visible && (
                                    <Animated.View style={[styles.scanLineContainer, { transform: [{ translateY }] }]}>
                                        {/* Glow trail effect */}
                                        <LinearGradient
                                            colors={['transparent', 'rgba(239, 68, 68, 0.3)', 'rgba(239, 68, 68, 0.6)']}
                                            style={styles.laserTrail}
                                        />
                                        {/* Main laser beam with neon effect */}
                                        <LinearGradient
                                            colors={['transparent', '#ef4444', '#ff0000', '#ff3333', '#ef4444', 'transparent']}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={styles.laserBeam}
                                        />
                                        {/* Bottom glow */}
                                        <LinearGradient
                                            colors={['rgba(239, 68, 68, 0.4)', 'rgba(239, 68, 68, 0.1)', 'transparent']}
                                            style={[styles.laserTrail, { top: undefined, bottom: 0 }]}
                                        />
                                    </Animated.View>
                                )}
                            </View>
                            <Text style={styles.instructionText}>ضع رمز QR داخل الإطار</Text>


                            {/* Zoom Controls */}
                            <View style={styles.zoomControls}>
                                <TouchableOpacity
                                    onPress={() => setZoom(prev => Math.max(prev - 0.1, 0))}
                                    style={styles.zoomButton}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="remove" size={24} color="#fff" />
                                </TouchableOpacity>

                                <View style={styles.zoomInfo}>
                                    <Text style={styles.zoomText}>{(zoom * 10 + 1).toFixed(1)}x</Text>
                                    <Text style={styles.zoomHint}>اسحب بصباعين للزوم</Text>
                                </View>

                                <TouchableOpacity
                                    onPress={() => setZoom(prev => Math.min(prev + 0.1, 1))}
                                    style={styles.zoomButton}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="add" size={24} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        </View>



                        <View style={styles.footer}>
                            <Text style={styles.footerArabicText}>جميع الحقوق محفوظة لـ EduMatrix</Text>
                            <Text style={styles.footerEnglishText}>© Ahmed Ibrahim</Text>
                        </View>
                    </SafeAreaView>
                </Animated.View>
            </GestureDetector>

            {/* Verification Processing Modal */}
            <Modal animationType="fade" transparent={true} visible={isVerifying} onRequestClose={() => { }}>
                <View style={[styles.modalBackground, { backgroundColor: 'rgba(0,0,0,0.85)' }]}>
                    <View style={styles.popupCard}>
                        <Text style={styles.popupTitle}>جاري التحقق...</Text>
                        <View style={styles.popupIconContainer}>
                            <GenerativeQR size={180} color="#1f2937" />
                            <Animated.View style={[styles.popupScanLine, { transform: [{ translateY: popupTranslateY }] }]}>
                                <LinearGradient colors={['rgba(79, 70, 229, 0)', '#4f46e5', 'rgba(79, 70, 229, 0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 4, width: '100%' }} />
                            </Animated.View>
                        </View>
                        <Text style={styles.popupSubText}>{statusMessage}</Text>
                        <ActivityIndicator color="#4f46e5" style={{ marginTop: 15 }} />
                    </View>
                </View>
            </Modal>

            {/* Student Reports Modal - Full Screen */}
            <Modal
                animationType="slide"
                transparent={false}
                visible={showReportsModal}
                onRequestClose={() => setShowReportsModal(false)}
            >
                <View style={{ flex: 1, backgroundColor: '#f8fafc' }}>
                    {/* Header with Gradient */}
                    <LinearGradient
                        colors={['#4f46e5', '#6366f1']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{
                            paddingHorizontal: 16,
                            paddingTop: insets.top + 10,
                            paddingBottom: 16,
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                        }}
                    >
                        <TouchableOpacity
                            onPress={() => setShowReportsModal(false)}
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: 20,
                                backgroundColor: 'rgba(255,255,255,0.2)',
                                justifyContent: 'center',
                                alignItems: 'center',
                            }}
                        >
                            <Ionicons name="close" size={24} color="#fff" />
                        </TouchableOpacity>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text style={{ fontSize: 20, fontFamily: 'Tajawal_700Bold', color: '#fff' }}>تقرير الحضور</Text>
                            <Ionicons name="stats-chart" size={24} color="#fff" />
                        </View>

                        <View style={{ width: 40 }} />
                    </LinearGradient>

                    {/* Subtitle */}
                    <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }}>
                        <Text style={{ fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'center' }}>
                            تقرير تفصيلي لحضورك في جميع المقررات
                        </Text>
                    </View>

                    {/* Content */}
                    <View style={{ flex: 1, paddingHorizontal: 16 }}>
                        {loadingReports ? (
                            <ActivityIndicator size="large" color="#4f46e5" style={{ marginVertical: 40 }} />
                        ) : reportsData.length === 0 ? (
                            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                                <Ionicons name="document-text-outline" size={48} color="#cbd5e1" />
                                <Text style={{ fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#94a3b8', marginTop: 12 }}>لا توجد بيانات حضور حتى الآن</Text>
                            </View>
                        ) : (
                            <ScrollView style={{ width: '100%' }} showsVerticalScrollIndicator={false}>
                                {reportsData.map((course, index) => {
                                    const warning = getWarningStatus(course.absent, course.total);

                                    // Calculate lecture/section/lab stats from the data
                                    const lecturesPresent = course.lectures_present ?? course.lecture_present ?? 0;
                                    const lecturesAbsent = course.lectures_absent ?? course.lecture_absent ?? 0;
                                    const lecturesTotal = course.lectures_total ?? course.lecture_total ?? (lecturesPresent + lecturesAbsent);

                                    const sectionsPresent = course.sections_present ?? course.section_present ?? 0;
                                    const sectionsAbsent = course.sections_absent ?? course.section_absent ?? 0;
                                    const sectionsTotal = course.sections_total ?? course.section_total ?? (sectionsPresent + sectionsAbsent);

                                    const labsPresent = course.labs_present ?? course.lab_present ?? 0;
                                    const labsAbsent = course.labs_absent ?? course.lab_absent ?? 0;
                                    const labsTotal = course.labs_total ?? course.lab_total ?? (labsPresent + labsAbsent);

                                    const hasDetailedData = lecturesTotal > 0 || sectionsTotal > 0 || labsTotal > 0;

                                    return (
                                        <View key={index} style={{
                                            backgroundColor: '#ffffff',
                                            borderRadius: 20,
                                            marginBottom: 16,
                                            borderWidth: 1,
                                            borderColor: '#e2e8f0',
                                            overflow: 'hidden',
                                            shadowColor: '#000',
                                            shadowOffset: { width: 0, height: 2 },
                                            shadowOpacity: 0.05,
                                            shadowRadius: 8,
                                            elevation: 2
                                        }}>
                                            {/* Course Header */}
                                            <LinearGradient
                                                colors={['#4f46e5', '#6366f1']}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={{ padding: 16 }}
                                            >
                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <View style={{
                                                        backgroundColor: 'rgba(255,255,255,0.2)',
                                                        paddingHorizontal: 12,
                                                        paddingVertical: 6,
                                                        borderRadius: 20,
                                                    }}>
                                                        <Text style={{ fontSize: 16, fontFamily: 'Tajawal_700Bold', color: '#fff' }}>{course.rate}%</Text>
                                                    </View>
                                                    <View style={{ flex: 1, marginRight: 12 }}>
                                                        <Text style={{ fontSize: 16, fontFamily: 'Tajawal_700Bold', color: '#fff', textAlign: 'right' }} numberOfLines={1}>
                                                            {course.coursename || course.courseName}
                                                        </Text>
                                                        <Text style={{ fontSize: 12, fontFamily: 'Tajawal_500Medium', color: 'rgba(255,255,255,0.8)', textAlign: 'right' }}>
                                                            {course.coursecode || course.courseCode}
                                                        </Text>
                                                    </View>
                                                </View>
                                            </LinearGradient>

                                            {/* Warning Badge */}
                                            <View style={{
                                                backgroundColor: warning.bgColor,
                                                paddingVertical: 8,
                                                paddingHorizontal: 16,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: 6,
                                            }}>
                                                <Ionicons
                                                    name={warning.status === 'ban' ? 'alert-circle' : warning.status === 'safe' ? 'checkmark-circle' : 'warning'}
                                                    size={16}
                                                    color={warning.color}
                                                />
                                                <Text style={{ fontSize: 12, fontFamily: 'Tajawal_700Bold', color: warning.color }}>
                                                    {warning.label}
                                                </Text>
                                            </View>

                                            {/* Main Stats Grid */}
                                            {/* Main Stats Grid - New Design */}
                                            <View style={{ padding: 20 }}>
                                                {/* Stats Row */}
                                                <View style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'space-between',
                                                    marginBottom: 24,
                                                    gap: 8
                                                }}>
                                                    {[
                                                        { label: 'حضور', value: course.present, color: '#10b981', bg: '#ecfdf5', icon: 'checkmark-circle' },
                                                        { label: 'غياب', value: course.absent, color: '#ef4444', bg: '#fef2f2', icon: 'close-circle' },
                                                        { label: 'عذر', value: course.excused, color: '#f59e0b', bg: '#fffbeb', icon: 'document-text' },
                                                        { label: 'إجمالي', value: course.total, color: '#6366f1', bg: '#eef2ff', icon: 'layers' }
                                                    ].map((stat, i) => (
                                                        <View key={i} style={{ alignItems: 'center', flex: 1 }}>
                                                            <View style={{
                                                                width: 50, height: 50, borderRadius: 16,
                                                                backgroundColor: stat.bg,
                                                                justifyContent: 'center', alignItems: 'center',
                                                                marginBottom: 8,
                                                                elevation: 2,
                                                                shadowColor: stat.color,
                                                                shadowOpacity: 0.1,
                                                                shadowRadius: 4,
                                                                shadowOffset: { width: 0, height: 2 }
                                                            }}>
                                                                <Ionicons name={stat.icon} size={22} color={stat.color} />
                                                            </View>
                                                            <Text style={{ fontSize: 13, fontFamily: 'Tajawal_700Bold', color: '#1e293b' }}>{stat.value}</Text>
                                                            <Text style={{ fontSize: 11, fontFamily: 'Tajawal_500Medium', color: '#64748b' }}>{stat.label}</Text>
                                                        </View>
                                                    ))}
                                                </View>

                                                {/* Detailed Breakdown Section */}
                                                {hasDetailedData && (
                                                    <View style={{ backgroundColor: '#f8fafc', borderRadius: 16, padding: 16, marginBottom: 16 }}>
                                                        <Text style={{ fontSize: 13, fontFamily: 'Tajawal_700Bold', color: '#334155', marginBottom: 16, textAlign: 'right' }}>
                                                            تفاصيل الحضور
                                                        </Text>

                                                        {[
                                                            { type: 'المحاضرات', present: lecturesPresent, total: lecturesTotal, color: '#3b82f6', icon: 'school', absent: lecturesAbsent },
                                                            { type: 'السكاشن', present: sectionsPresent, total: sectionsTotal, color: '#8b5cf6', icon: 'people', absent: sectionsAbsent },
                                                            { type: 'المعامل', present: labsPresent, total: labsTotal, color: '#ec4899', icon: 'flask', absent: labsAbsent }
                                                        ].filter(item => item.total > 0).map((item, i) => (
                                                            <View key={i} style={{ marginBottom: 16 }}>
                                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, alignItems: 'center' }}>
                                                                    <Text style={{ fontSize: 12, fontFamily: 'Tajawal_700Bold', color: '#64748b' }}>
                                                                        {Math.round((item.present / item.total) * 100)}%
                                                                    </Text>
                                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                                        <Text style={{ fontSize: 13, fontFamily: 'Tajawal_700Bold', color: '#1e293b' }}>{item.type}</Text>
                                                                        <Ionicons name={item.icon} size={14} color={item.color} />
                                                                    </View>
                                                                </View>
                                                                {/* Progress Bar */}
                                                                <View style={{ height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden', flexDirection: 'row-reverse', marginBottom: 4 }}>
                                                                    <View style={{ flex: item.present, backgroundColor: item.color, borderRadius: 4 }} />
                                                                    <View style={{ flex: item.total - item.present, backgroundColor: 'transparent' }} />
                                                                </View>
                                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                                                    <Text style={{ fontSize: 10, fontFamily: 'Tajawal_400Regular', color: '#94a3b8' }}>
                                                                        غياب: {item.absent}
                                                                    </Text>
                                                                    <Text style={{ fontSize: 10, fontFamily: 'Tajawal_400Regular', color: '#64748b' }}>
                                                                        تم حضور {item.present} من أصل {item.total}
                                                                    </Text>
                                                                </View>
                                                            </View>
                                                        ))}
                                                    </View>
                                                )}

                                                {/* Warning Message */}
                                                {/* Warning Message Footer */}
                                                {warning.status !== 'safe' && (
                                                    <View style={{
                                                        marginTop: 8,
                                                        padding: 12,
                                                        backgroundColor: warning.bgColor,
                                                        borderRadius: 12,
                                                        borderRightWidth: 4,
                                                        borderRightColor: warning.color,
                                                    }}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginBottom: 4 }}>
                                                            <Text style={{ fontSize: 13, fontFamily: 'Tajawal_700Bold', color: warning.color }}>
                                                                {warning.status === 'ban' ? 'حالة حرجة' : 'تنبيه غياب'}
                                                            </Text>
                                                            <Ionicons name={warning.status === 'ban' ? 'alert-circle' : 'warning'} size={18} color={warning.color} />
                                                        </View>
                                                        <Text style={{ fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#475569', textAlign: 'right', lineHeight: 18 }}>
                                                            {warning.status === 'ban'
                                                                ? 'لقد تجاوزت الحد المسموح للغياب، يرجى مراجعة شؤون الطلاب لتجنب الحرمان.'
                                                                : warning.status === 'warning2'
                                                                    ? 'أنت قريب جداً من تجاوز نسبة الغياب المسموحة. احرص على الحضور القادم.'
                                                                    : 'نسبة غيابك بدأت ترتفع. يرجى الانتباه والحضور بانتظام.'
                                                            }
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                        </View>
                                    );
                                })}
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>



            {/* ID Input Modal - Required for first time users */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={showIdModal && !confirmationData.visible}
                onRequestClose={() => { }} // Prevent closing with back button
            >
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalBackground}>
                    <View style={styles.popupCard}>
                        {/* First Time Welcome Message */}
                        <View style={styles.welcomeBadge}>
                            <Text style={styles.welcomeBadgeText}>مرحباً بك في نظام EduMatrix</Text>
                            <Ionicons name="school" size={20} color="#fff" />
                        </View>

                        <Ionicons name="id-card-outline" size={56} color="#4f46e5" style={{ marginBottom: 16, marginTop: 8 }} />
                        <Text style={styles.popupTitle}>تسجيل الرقم الجامعي</Text>
                        <Text style={styles.popupSubText}>
                            للمتابعة وتسجيل حضورك، يرجى إدخال رقمك الجامعي
                        </Text>

                        <View style={styles.idInputContainer}>
                            <TextInput
                                style={styles.idInput}
                                placeholder="أدخل رقمك الجامعي"
                                value={tempId}
                                onChangeText={setTempId}
                                keyboardType="numeric"
                                autoFocus={true}
                                placeholderTextColor="#9ca3af"
                            />
                            <Ionicons name="person-outline" size={20} color="#6366f1" style={{ marginLeft: 10 }} />
                        </View>

                        <TouchableOpacity
                            style={[styles.saveButton, (!tempId.trim() || isVerifying) && styles.saveButtonDisabled]}
                            onPress={handleSaveId}
                            disabled={!tempId.trim() || isVerifying}
                        >
                            {isVerifying ? (
                                <>
                                    <ActivityIndicator size="small" color="#fff" style={{ marginLeft: 8 }} />
                                    <Text style={styles.saveButtonText}>جاري التحقق...</Text>
                                </>
                            ) : (
                                <>
                                    <Text style={styles.saveButtonText}>تحقق ومتابعة</Text>
                                    <Ionicons name="arrow-back" size={20} color="#fff" style={{ marginRight: 8 }} />
                                </>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={{
                                width: '100%',
                                paddingVertical: 14,
                                marginTop: 16,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: '#e2e8f0',
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                                backgroundColor: '#f8fafc'
                            }}
                            onPress={() => setShowIdModal(false)}
                        >
                            <Text style={{ fontFamily: 'Tajawal_700Bold', color: '#64748b', fontSize: 15 }}>
                                متابعة كمحاضر
                            </Text>
                            <Ionicons name="shield-checkmark-outline" size={18} color="#94a3b8" />
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Identity Confirmation Modal */}
            <ConfirmationModal
                visible={confirmationData.visible}
                name={confirmationData.name}
                id={confirmationData.id}
                onConfirm={confirmIdentity}
                onCancel={cancelIdentity}
            />

            {/* Custom Result/Error Alert Modal */}
            <ResultModal
                visible={resultData.visible}
                type={resultData.type}
                title={resultData.title}
                message={resultData.message}
                onClose={closeResultModal}
            />

            {/* VPN Detection Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={isVpnDetected}
                onRequestClose={() => { }}
            >
                <View style={styles.vpnModalBackground}>
                    <View style={styles.vpnCard}>
                        <View style={styles.vpnIconContainer}>
                            <Ionicons name="shield-outline" size={60} color="#ef4444" />
                            <View style={styles.vpnBadge}>
                                <Ionicons name="close" size={20} color="#fff" />
                            </View>
                        </View>

                        <Text style={styles.vpnTitle}>تم اكتشاف VPN</Text>
                        <Text style={styles.vpnMessage}>
                            لضمان أمان عملية الحضور، يرجى إيقاف تشغيل الـ VPN أو أي برنامج تغيير موقع قبل المتابعة.
                        </Text>

                        <View style={styles.vpnSteps}>
                            <View style={styles.vpnStep}>
                                <Text style={styles.vpnStepNumber}>1</Text>
                                <Text style={styles.vpnStepText}>اذهب إلى الإعدادات</Text>
                            </View>
                            <View style={styles.vpnStep}>
                                <Text style={styles.vpnStepNumber}>2</Text>
                                <Text style={styles.vpnStepText}>أوقف تشغيل VPN</Text>
                            </View>
                            <View style={styles.vpnStep}>
                                <Text style={styles.vpnStepNumber}>3</Text>
                                <Text style={styles.vpnStepText}>عد وأعد المحاولة</Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            style={styles.vpnRetryButton}
                            onPress={checkVpnStatus}
                        >
                            <Ionicons name="refresh" size={20} color="#fff" />
                            <Text style={styles.vpnRetryText}>إعادة الفحص</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Security Risk Detection Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={isSecurityRiskDetected}
                onRequestClose={() => { }}
            >
                <View style={styles.vpnModalBackground}>
                    <View style={[styles.vpnCard, { borderColor: '#f59e0b' }]}>
                        <View style={[styles.vpnIconContainer, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                            <Ionicons name={securityRiskType === 'root' ? "alert-circle" : "code-slash"} size={60} color="#f59e0b" />
                            <View style={[styles.vpnBadge, { backgroundColor: '#f59e0b' }]}>
                                <Ionicons name="warning" size={16} color="#fff" />
                            </View>
                        </View>

                        <Text style={[styles.vpnTitle, { color: '#f59e0b' }]}>
                            {securityRiskType === 'root' ? 'جهاز غير آمن (Root/Jailbreak)' : 'وضع المطور مكتشف'}
                        </Text>
                        <Text style={styles.vpnMessage}>
                            {securityRiskType === 'root'
                                ? 'تم اكتشاف كسر حماية النظام (Root/Jailbreak). حرصاً على نزاهة عملية الحضور، لا يمكن استخدام التطبيق على هذا الجهاز.'
                                : 'لا يمكن استخدام التطبيق على المحاكيات أو في وضع المطور (Developer Mode). يرجى استخدام جهاز حقيقي وإغلاق أدوات المطور.'}
                        </Text>

                        <View style={styles.vpnSteps}>
                            <View style={styles.vpnStep}>
                                <Ionicons name="phone-portrait-outline" size={24} color="#e5e7eb" />
                                <Text style={styles.vpnStepText}>استخدم جهازك الحقيقي</Text>
                            </View>
                            <View style={styles.vpnStep}>
                                <Ionicons name="shield-checkmark-outline" size={24} color="#e5e7eb" />
                                <Text style={styles.vpnStepText}>
                                    {securityRiskType === 'root' ? 'إزالة الروت/الجيلبريك' : 'إلغاء وضع المطور'}
                                </Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            style={[styles.vpnRetryButton, { backgroundColor: '#f59e0b' }]}
                            onPress={checkSecurityStatus}
                        >
                            <Ionicons name="refresh" size={20} color="#fff" />
                            <Text style={styles.vpnRetryText}>إعادة الفحص</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Security Alert Modal (Bind Check / Unlink) */}
            <SecurityAlertModal
                visible={securityModalConfig.visible}
                title={securityModalConfig.title}
                message={securityModalConfig.message}
                buttonText={securityModalConfig.buttonText}
                onConfirm={async () => {
                    setSecurityModalConfig({ ...securityModalConfig, visible: false });

                    // If this was a critical binding alert (unbound or wrong device), clear data to allow re-login
                    if (securityModalConfig.title === 'تنبيه أمني') {
                        await SecureStore.deleteItemAsync('student_university_id');
                        await SecureStore.deleteItemAsync('student_name');
                        setStudentId(null);

                        // Small delay to allow modal to close smoothly
                        setTimeout(() => setShowIdModal(true), 500);
                    }
                }}
            />

            {/* Login Prompt Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={showLoginPrompt}
                onRequestClose={() => {
                    setShowLoginPrompt(false);
                    setScanned(false);
                }}
            >
                <View style={styles.modalBackground}>
                    <View style={styles.resultCard}>
                        <View style={[styles.resultIcon, { backgroundColor: '#e0e7ff' }]}>
                            <Ionicons name="log-in-outline" size={40} color="#4f46e5" />
                        </View>
                        <Text style={styles.resultTitle}>تسجيل الدخول مطلوب</Text>
                        <Text style={styles.resultMessage}>يجب عليك تسجيل رقمك الجامعي لتتمكن من تسجيل الحضور.</Text>

                        <TouchableOpacity
                            style={[styles.resultButton, styles.btnSuccess, { backgroundColor: '#4f46e5', marginBottom: 12 }]}
                            onPress={() => {
                                setShowLoginPrompt(false);
                                setScanned(false);
                                setShowIdModal(true);
                            }}
                        >
                            <Text style={styles.resultButtonText}>تسجيل الآن</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.resultButton, { backgroundColor: '#f1f5f9' }]}
                            onPress={() => {
                                setShowLoginPrompt(false);
                                setScanned(false);
                            }}
                        >
                            <Text style={[styles.resultButtonText, { color: '#64748b' }]}>إلغاء</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </GestureHandlerRootView >
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    camera: { flex: 1 },
    overlayContainer: { flex: 1, justifyContent: 'flex-start', alignItems: 'center', paddingTop: 20 * SPACING_SCALE, paddingBottom: 0, backgroundColor: 'rgba(0,0,0,0.3)' },
    header: { alignItems: 'center', marginTop: 10 * SPACING_SCALE },
    headerContent: { flexDirection: 'row', alignItems: 'center' },
    headerText: { fontSize: 28 * FONT_SCALE, fontFamily: 'Tajawal_700Bold', color: '#fff' },
    headerTextHighlight: { color: '#818cf8' },
    subHeaderText: { color: '#e2e8f0', fontSize: 12 * FONT_SCALE, fontFamily: 'Tajawal_500Medium', letterSpacing: 1 },
    scannerContainer: { alignItems: 'center', justifyContent: 'center' },
    scanFrame: { width: SCAN_FRAME_SIZE, height: SCAN_FRAME_SIZE, position: 'relative', overflow: 'hidden', direction: 'ltr' },
    corner: { position: 'absolute', width: isTablet ? 50 : 40, height: isTablet ? 50 : 40, borderColor: '#818cf8', borderWidth: isTablet ? 5 : 4, borderRadius: 4 },
    topLeft: { top: 0, left: 0, borderBottomWidth: 0, borderRightWidth: 0 },
    topRight: { top: 0, right: 0, borderBottomWidth: 0, borderLeftWidth: 0 },
    bottomLeft: { bottom: 0, left: 0, borderTopWidth: 0, borderRightWidth: 0 },
    bottomRight: { bottom: 0, right: 0, borderTopWidth: 0, borderLeftWidth: 0 },
    scanLineContainer: {
        width: '80%',
        height: 60,
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center'
    },
    laserTrail: {
        position: 'absolute',
        top: 0,
        width: '100%',
        height: 30,
        opacity: 0.6
    },
    laserBeam: {
        height: 3,
        width: '100%',
        borderRadius: 2,
        // Reduced shadow for better performance on low-end devices
        shadowColor: Platform.OS === 'ios' ? '#ff0000' : undefined,
        shadowOffset: Platform.OS === 'ios' ? { width: 0, height: 0 } : undefined,
        shadowOpacity: Platform.OS === 'ios' ? 0.8 : undefined,
        shadowRadius: Platform.OS === 'ios' ? 10 : undefined,
        elevation: Platform.OS === 'android' ? 5 : undefined
    },
    instructionText: { color: '#fff', marginTop: 20, fontSize: 16, fontFamily: 'Tajawal_500Medium', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2 },
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
        paddingBottom: 16,
        paddingTop: 8,
    },
    footerArabicText: { color: '#e2e8f0', fontSize: 13, fontFamily: 'Tajawal_500Medium', marginBottom: 2 },
    footerEnglishText: { color: '#94a3b8', fontSize: 13, fontFamily: 'Tajawal_400Regular', marginBottom: 6 },
    socialRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 12 },
    deviceIdText: { color: '#475569', fontSize: 10 },
    deviceIdMono: { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
    idTag: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, flexDirection: 'row', alignItems: 'center', marginTop: 10 },
    idTagText: { color: '#fff', fontSize: 12, fontFamily: 'Tajawal_500Medium' },

    // MODAL STYLES
    modalBackground: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    popupCard: { width: '100%', maxWidth: 320, backgroundColor: '#fff', borderRadius: 24, padding: 30, alignItems: 'center', elevation: 10 },
    popupTitle: { fontSize: 20, fontFamily: 'Tajawal_700Bold', color: '#1f2937', marginBottom: 15, textAlign: 'center' },
    popupSubText: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#6b7280', textAlign: 'center', marginBottom: 4 },
    popupIconContainer: { width: 180, height: 180, justifyContent: 'center', alignItems: 'center', marginBottom: 20, backgroundColor: '#f9fafb', borderRadius: 8, borderWidth: 1, borderColor: '#e5e7eb', overflow: 'hidden' },
    popupScanLine: { position: 'absolute', top: 0, left: 0, right: 0, width: '100%' },

    input: { width: '100%', height: 50, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 16, fontSize: 18, textAlign: 'center', fontFamily: 'Tajawal_700Bold', color: '#1e293b', backgroundColor: '#f8fafc', marginTop: 16, marginBottom: 16 },
    saveButton: { backgroundColor: '#4f46e5', width: '100%', height: 52, borderRadius: 12, justifyContent: 'center', alignItems: 'center', flexDirection: 'row-reverse' }, // Reversed for RTL layout
    saveButtonDisabled: { backgroundColor: '#94a3b8' },

    // Welcome Badge Styles
    welcomeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#10b981',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        marginBottom: 16,
        gap: 8
    },
    welcomeBadgeText: {
        color: '#fff',
        fontSize: 14,
        fontFamily: 'Tajawal_700Bold'
    },

    // ID Input Container
    idInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        height: 56,
        borderWidth: 2,
        borderColor: '#e2e8f0',
        borderRadius: 14,
        paddingHorizontal: 16,
        backgroundColor: '#f8fafc',
        marginTop: 20,
        marginBottom: 20
    },
    idInput: {
        flex: 1,
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        textAlign: 'right'
    },
    saveButtonText: { color: '#fff', fontSize: 16, fontFamily: 'Tajawal_700Bold' },

    // RESULT MODAL STYLES
    // RESULT MODAL STYLES
    resultCard: {
        width: '85%',
        backgroundColor: '#fff',
        borderRadius: 28,
        padding: 32,
        alignItems: 'center',
        elevation: 25,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 10
    },
    resultIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 4
    },
    iconSuccess: { backgroundColor: '#10b981' },
    iconError: { backgroundColor: '#ef4444' },
    resultTitle: {
        fontSize: 24,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 12,
        textAlign: 'center'
    },
    resultMessage: {
        fontSize: 16,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        textAlign: 'center',
        marginBottom: 28,
        lineHeight: 24
    },
    resultButton: { width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    btnSuccess: { backgroundColor: '#10b981' },
    btnError: { backgroundColor: '#ef4444' },
    resultButtonText: { color: '#fff', fontSize: 16, fontFamily: 'Tajawal_700Bold' },

    // CONFIRMATION MODAL STYLES
    confirmCard: { width: '85%', backgroundColor: '#fff', borderRadius: 24, padding: 24, alignItems: 'center', elevation: 20 },
    confirmHeader: { marginBottom: 16 },
    confirmTitle: { fontSize: 22, fontFamily: 'Tajawal_700Bold', color: '#1f2937', marginBottom: 4 },
    confirmSubtitle: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#6b7280', marginBottom: 20 },
    studentInfoContainer: { width: '100%', backgroundColor: '#eef2ff', borderRadius: 16, padding: 16, alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#c7d2fe' },
    studentName: { fontSize: 18, fontFamily: 'Tajawal_700Bold', color: '#312e81', textAlign: 'center', marginBottom: 4 },
    studentId: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#6366f1', letterSpacing: 1 },
    warningContainer: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 24, backgroundColor: '#fffbeb', padding: 8, borderRadius: 8, paddingHorizontal: 12 },
    warningText: { fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#b45309' },
    confirmActions: { flexDirection: 'row', gap: 12, width: '100%' },
    cancelButton: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: '#f3f4f6' },
    cancelButtonText: { color: '#4b5563', fontSize: 16, fontFamily: 'Tajawal_700Bold' },
    confirmButton: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', backgroundColor: '#4f46e5' },
    confirmButtonText: { color: '#fff', fontSize: 16, fontFamily: 'Tajawal_700Bold' },

    // PERMISSION MODAL STYLES
    permissionCard: { width: '90%', maxWidth: 400, backgroundColor: '#fff', borderRadius: 24, padding: 28, alignItems: 'center', elevation: 20 },
    permissionIconContainer: { marginBottom: 20 },
    permissionIconGradient: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center', elevation: 5 },
    permissionTitle: { fontSize: 24, fontFamily: 'Tajawal_700Bold', color: '#1f2937', marginBottom: 12, textAlign: 'center' },
    permissionMessage: { fontSize: 15, fontFamily: 'Tajawal_500Medium', color: '#6b7280', textAlign: 'center', marginBottom: 24, lineHeight: 24 },
    permissionFeatures: { width: '100%', marginBottom: 28, gap: 12 },
    featureRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingVertical: 8 },
    featureText: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#475569', flex: 1, textAlign: 'right' },
    permissionGrantButton: { width: '100%', borderRadius: 14, overflow: 'hidden', marginBottom: 12, elevation: 3 },
    permissionButtonGradient: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, gap: 8 },
    permissionGrantText: { fontSize: 17, fontFamily: 'Tajawal_700Bold', color: '#fff' },
    permissionCancelButton: { paddingVertical: 12 },
    permissionCancelText: { fontSize: 15, fontFamily: 'Tajawal_500Medium', color: '#6b7280' },
    permissionWaitingContainer: { alignItems: 'center', justifyContent: 'center', flex: 1 },
    permissionWaitingText: { fontSize: 16, fontFamily: 'Tajawal_500Medium', color: '#94a3b8', marginTop: 20 },

    // ZOOM CONTROLS STYLES
    zoomControls: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
        marginTop: 5,
        marginBottom: 100,
        paddingHorizontal: 20
    },
    zoomButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(99, 102, 241, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 3,
        shadowColor: '#6366f1',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4
    },
    zoomInfo: {
        alignItems: 'center',
        minWidth: 100
    },
    zoomText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        marginBottom: 2
    },
    zoomHint: {
        color: '#94a3b8',
        fontSize: 10,
        fontFamily: 'Tajawal_400Regular',
        textAlign: 'center'
    },

    // VPN MODAL STYLES
    vpnModalBackground: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20
    },
    vpnCard: {
        width: '100%',
        maxWidth: 340,
        backgroundColor: '#1f2937',
        borderRadius: 24,
        padding: 30,
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#ef4444'
    },
    vpnIconContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: 'rgba(239, 68, 68, 0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
        position: 'relative'
    },
    vpnBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#ef4444',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: '#1f2937'
    },
    vpnTitle: {
        fontSize: 24,
        fontFamily: 'Tajawal_700Bold',
        color: '#ef4444',
        marginBottom: 12,
        textAlign: 'center'
    },
    vpnMessage: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#9ca3af',
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 24
    },
    vpnSteps: {
        width: '100%',
        marginBottom: 24
    },
    vpnStep: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        marginBottom: 8,
        gap: 12
    },
    vpnStepNumber: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#374151',
        color: '#e5e7eb',
        fontSize: 14,
        fontFamily: 'Tajawal_700Bold',
        textAlign: 'center',
        lineHeight: 28
    },
    vpnStepText: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#e5e7eb'
    },
    vpnRetryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ef4444',
        paddingVertical: 14,
        paddingHorizontal: 32,
        borderRadius: 12,
        gap: 8,
        width: '100%'
    },
    vpnRetryText: {
        fontSize: 16,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff'
    },

});
