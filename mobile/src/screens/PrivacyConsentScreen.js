import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Linking,
    Animated,
    Dimensions,
    Platform,
    BackHandler
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const PrivacyConsentScreen = ({ onAccept, onDecline }) => {
    const insets = useSafeAreaInsets();
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;
    const [hasScrolledToEnd, setHasScrolledToEnd] = useState(false);

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0,
                friction: 8,
                tension: 40,
                useNativeDriver: true,
            })
        ]).start();

        // Handle Android back button
        const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
            onDecline();
            return true;
        });

        return () => backHandler.remove();
    }, []);

    const handleScroll = (event) => {
        const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
        const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 50;
        if (isCloseToBottom) {
            setHasScrolledToEnd(true);
        }
    };

    const privacyContent = `
سياسة الخصوصية - Evamatrix

آخر تحديث: ديسمبر 2024

مرحباً بك في تطبيق Evamatrix. نحن نقدر ثقتك ونلتزم بحماية خصوصيتك.

1. البيانات التي نجمعها:
• معلومات الحساب (البريد الإلكتروني، الاسم)
• بيانات الحضور والغياب
• معرّف الجهاز للتحقق من الهوية
• سجلات الوصول للتطبيق

2. كيف نستخدم بياناتك:
• تسجيل وتتبع الحضور
• إنشاء التقارير الأكاديمية
• تحسين تجربة المستخدم
• التواصل معك بخصوص حسابك

3. مشاركة البيانات:
• لا نبيع بياناتك لأي طرف ثالث
• قد نشارك البيانات مع مؤسستك التعليمية
• نستخدم خدمات آمنة لتخزين البيانات

4. أمان البيانات:
• نستخدم التشفير لحماية بياناتك
• نطبق أفضل ممارسات الأمان
• نراجع إجراءاتنا الأمنية بانتظام

5. حقوقك:
• الوصول إلى بياناتك
• تصحيح معلوماتك
• طلب حذف حسابك
• الانسحاب من الخدمة

6. ملفات تعريف الارتباط:
نستخدم ملفات تعريف الارتباط لتحسين تجربتك وتذكر تفضيلاتك.

7. التحديثات:
قد نحدث هذه السياسة من وقت لآخر. سنخطرك بأي تغييرات جوهرية.

8. تواصل معنا:
للأسئلة أو الاستفسارات:
البريد الإلكتروني: support@evamatrix.com

باستخدامك لهذا التطبيق، فإنك توافق على جمع واستخدام معلوماتك وفقاً لهذه السياسة.
    `.trim();

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* Header */}
            <LinearGradient
                colors={['#4f46e5', '#4338ca']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.header}
            >
                <View style={styles.iconContainer}>
                    <View style={styles.iconCircle}>
                        <Ionicons name="shield-checkmark" size={36} color="#fff" />
                    </View>
                </View>
                <Text style={styles.headerTitle}>سياسة الخصوصية</Text>
                <Text style={styles.headerSubtitle}>يرجى قراءة سياسة الخصوصية والموافقة عليها للمتابعة</Text>
            </LinearGradient>

            {/* Content */}
            <Animated.View
                style={[
                    styles.contentContainer,
                    {
                        opacity: fadeAnim,
                        transform: [{ translateY: slideAnim }]
                    }
                ]}
            >
                <View style={styles.scrollHint}>
                    <Ionicons name="chevron-down" size={20} color="#94a3b8" />
                    <Text style={styles.scrollHintText}>اقرأ السياسة كاملة للمتابعة</Text>
                    <Ionicons name="chevron-down" size={20} color="#94a3b8" />
                </View>

                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={true}
                    onScroll={handleScroll}
                    scrollEventThrottle={16}
                >
                    <Text style={styles.privacyText}>{privacyContent}</Text>

                    {/* Link to full policy */}
                    <TouchableOpacity
                        style={styles.linkButton}
                        onPress={() => Linking.openURL('https://edumatrix.com/privacy')}
                    >
                        <Ionicons name="open-outline" size={18} color="#4f46e5" />
                        <Text style={styles.linkText}>عرض السياسة الكاملة</Text>
                    </TouchableOpacity>
                </ScrollView>

                {/* Buttons */}
                <View style={[styles.buttonsContainer, { paddingBottom: insets.bottom + 16 }]}>
                    {!hasScrolledToEnd && (
                        <Text style={styles.scrollReminder}>
                            يرجى التمرير لقراءة السياسة كاملة
                        </Text>
                    )}

                    <TouchableOpacity
                        style={[
                            styles.acceptButton,
                            !hasScrolledToEnd && styles.acceptButtonDisabled
                        ]}
                        onPress={onAccept}
                        disabled={!hasScrolledToEnd}
                        activeOpacity={0.8}
                    >
                        <LinearGradient
                            colors={hasScrolledToEnd ? ['#4f46e5', '#4338ca'] : ['#94a3b8', '#94a3b8']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.acceptButtonGradient}
                        >
                            <Ionicons name="checkmark-circle" size={22} color="#fff" />
                            <Text style={styles.acceptButtonText}>أوافق على سياسة الخصوصية</Text>
                        </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.declineButton}
                        onPress={onDecline}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="close-circle-outline" size={20} color="#ef4444" />
                        <Text style={styles.declineButtonText}>لا أوافق والخروج</Text>
                    </TouchableOpacity>
                </View>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8fafc',
    },
    header: {
        paddingHorizontal: 24,
        paddingTop: 32,
        paddingBottom: 28,
        alignItems: 'center',
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
    },
    iconContainer: {
        marginBottom: 16,
    },
    iconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    headerTitle: {
        fontSize: 26,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff',
        marginBottom: 8,
    },
    headerSubtitle: {
        fontSize: 14,
        fontFamily: 'Tajawal_400Regular',
        color: 'rgba(255,255,255,0.85)',
        textAlign: 'center',
        paddingHorizontal: 20,
    },
    contentContainer: {
        flex: 1,
        paddingHorizontal: 16,
        paddingTop: 16,
    },
    scrollHint: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 12,
    },
    scrollHintText: {
        fontSize: 12,
        fontFamily: 'Tajawal_400Regular',
        color: '#94a3b8',
    },
    scrollView: {
        flex: 1,
        backgroundColor: '#fff',
        borderRadius: 16,
        marginBottom: 16,
    },
    scrollContent: {
        padding: 20,
    },
    privacyText: {
        fontSize: 15,
        fontFamily: 'Tajawal_400Regular',
        color: '#334155',
        lineHeight: 26,
        textAlign: 'right',
    },
    linkButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 20,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
    },
    linkText: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#4f46e5',
    },
    buttonsContainer: {
        gap: 12,
    },
    scrollReminder: {
        fontSize: 12,
        fontFamily: 'Tajawal_400Regular',
        color: '#f59e0b',
        textAlign: 'center',
        marginBottom: 4,
    },
    acceptButton: {
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: '#4f46e5',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    acceptButtonDisabled: {
        shadowOpacity: 0,
        elevation: 0,
    },
    acceptButtonGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        paddingVertical: 16,
        paddingHorizontal: 24,
    },
    acceptButtonText: {
        fontSize: 16,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff',
    },
    declineButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
        borderRadius: 16,
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
    },
    declineButtonText: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#ef4444',
    },
});

export default PrivacyConsentScreen;
