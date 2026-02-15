import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    Modal,
    StyleSheet,
    Animated,
    Linking,
    Dimensions,
    Easing,
    Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');

const FloatingSupportButton = () => {
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [supportData, setSupportData] = useState({
        phone: '',
        whatsapp: '',
        facebook: '',
        instagram: '',
        linkedin: '',
        email: 'support@edumatrix.com',
        icon_name: 'headset', // Default icon
    });

    // Animation values
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const rotateAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;

    const fetchSupportSettings = async () => {
        try {
            // Try to fetch footer_links which contains social media links
            const { data, error } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'footer_links')
                .single();

            if (data && data.value) {
                setSupportData(prev => ({
                    ...prev,
                    ...data.value,
                }));
            }

            // Also try to fetch support_settings if it exists
            const { data: supportSettings } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'support_settings')
                .single();

            if (supportSettings && supportSettings.value) {
                setSupportData(prev => ({
                    ...prev,
                    ...supportSettings.value,
                    icon_name: supportSettings.value.icon_name || 'headset',
                }));
            }
        } catch (error) {
            console.log('Error fetching support settings:', error);
        }
    };

    // Fetch on mount
    useEffect(() => {
        fetchSupportSettings();
    }, []);

    // Pulse animation for the button
    useEffect(() => {
        const pulseAnimation = Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.15,
                    duration: 1000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ])
        );
        pulseAnimation.start();

        return () => pulseAnimation.stop();
    }, []);

    const openModal = () => {
        // Refresh data when opening
        fetchSupportSettings();

        setIsModalVisible(true);
        // Animate modal content
        Animated.parallel([
            Animated.spring(scaleAnim, {
                toValue: 1,
                tension: 50,
                friction: 7,
                useNativeDriver: true,
            }),
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 200,
                useNativeDriver: true,
            }),
            Animated.timing(rotateAnim, {
                toValue: 1,
                duration: 300,
                easing: Easing.out(Easing.back(1.5)),
                useNativeDriver: true,
            }),
        ]).start();
    };

    const closeModal = () => {
        Animated.parallel([
            Animated.timing(scaleAnim, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
            }),
            Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 150,
                useNativeDriver: true,
            }),
        ]).start(() => {
            setIsModalVisible(false);
            rotateAnim.setValue(0);
        });
    };

    const handleOpenLink = (url) => {
        if (url && url !== '#') {
            Linking.openURL(url);
        }
    };

    const handleCall = () => {
        if (supportData.phone) {
            Linking.openURL(`tel:${supportData.phone}`);
        }
    };

    const handleWhatsApp = () => {
        if (supportData.whatsapp) {
            // Clean the number and open WhatsApp
            const cleanNumber = supportData.whatsapp.replace(/[^0-9]/g, '');
            Linking.openURL(`https://wa.me/${cleanNumber}`);
        }
    };

    const handleEmail = () => {
        if (supportData.email) {
            Linking.openURL(`mailto:${supportData.email}`);
        }
    };

    const rotateInterpolate = rotateAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    const socialLinks = [
        {
            icon: 'logo-facebook',
            color: '#1877F2',
            label: 'Facebook',
            action: () => handleOpenLink(supportData.facebook),
            enabled: supportData.facebook && supportData.facebook !== '#',
        },
        {
            icon: 'logo-whatsapp',
            color: '#25D366',
            label: 'WhatsApp',
            action: handleWhatsApp,
            enabled: supportData.whatsapp && supportData.whatsapp !== '#',
        },
        {
            icon: 'logo-instagram',
            color: '#E4405F',
            label: 'Instagram',
            action: () => handleOpenLink(supportData.instagram),
            enabled: supportData.instagram && supportData.instagram !== '#',
        },
        {
            icon: 'logo-linkedin',
            color: '#0A66C2',
            label: 'LinkedIn',
            action: () => handleOpenLink(supportData.linkedin),
            enabled: supportData.linkedin && supportData.linkedin !== '#',
        },
    ];

    return (
        <>
            {/* Floating Button */}
            <Animated.View
                style={[
                    styles.floatingButton,
                    {
                        transform: [{ scale: pulseAnim }],
                    },
                ]}
            >
                <TouchableOpacity onPress={openModal} activeOpacity={0.8}>
                    <LinearGradient
                        colors={['#4f46e5', '#7c3aed', '#6366f1']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.gradientButton}
                    >
                        <Ionicons name={supportData.icon_name || 'headset'} size={26} color="#fff" />
                    </LinearGradient>
                </TouchableOpacity>
            </Animated.View>

            {/* Support Modal */}
            <Modal
                visible={isModalVisible}
                transparent
                animationType="none"
                onRequestClose={closeModal}
            >
                <Animated.View
                    style={[
                        styles.modalOverlay,
                        {
                            opacity: fadeAnim,
                        },
                    ]}
                >
                    <TouchableOpacity
                        style={styles.modalBackground}
                        activeOpacity={1}
                        onPress={closeModal}
                    />

                    <Animated.View
                        style={[
                            styles.modalContent,
                            {
                                transform: [{ scale: scaleAnim }],
                            },
                        ]}
                    >
                        {/* Header */}
                        <LinearGradient
                            colors={['#4f46e5', '#7c3aed']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.modalHeader}
                        >
                            <Animated.View
                                style={{
                                    transform: [{ rotate: rotateInterpolate }],
                                }}
                            >
                                <Ionicons name="headset" size={40} color="#fff" />
                            </Animated.View>
                            <Text style={styles.modalTitle}>الدعم الفني</Text>
                            <Text style={styles.modalSubtitle}>نحن هنا لمساعدتك</Text>
                        </LinearGradient>

                        {/* Close Button */}
                        <TouchableOpacity style={styles.closeButton} onPress={closeModal}>
                            <Ionicons name="close" size={24} color="#64748b" />
                        </TouchableOpacity>

                        {/* Contact Options */}
                        <View style={styles.contactOptions}>
                            {/* Phone Call */}
                            {supportData.phone && (
                                <TouchableOpacity style={styles.contactItem} onPress={handleCall}>
                                    <View style={[styles.contactIcon, { backgroundColor: '#fff', borderWidth: 1, borderColor: '#f0fdf4' }]}>
                                        <Ionicons name="call" size={24} color="#16a34a" />
                                    </View>
                                    <View style={styles.contactInfo}>
                                        <Text style={styles.contactLabel}>اتصل بنا</Text>
                                        <Text style={styles.contactValue}>{supportData.phone}</Text>
                                    </View>
                                    <Ionicons name="chevron-back" size={20} color="#94a3b8" />
                                </TouchableOpacity>
                            )}

                            {/* Email */}
                            {supportData.email && (
                                <TouchableOpacity style={styles.contactItem} onPress={handleEmail}>
                                    <View style={[styles.contactIcon, { backgroundColor: '#fff', borderWidth: 1, borderColor: '#fffbeb' }]}>
                                        <Ionicons name="mail" size={24} color="#d97706" />
                                    </View>
                                    <View style={styles.contactInfo}>
                                        <Text style={styles.contactLabel}>البريد الإلكتروني</Text>
                                        <Text style={styles.contactValue}>{supportData.email}</Text>
                                    </View>
                                    <Ionicons name="chevron-back" size={20} color="#94a3b8" />
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* Social Media Section */}
                        <View style={styles.socialSection}>
                            <Text style={styles.socialTitle}>تابعنا على السوشيال ميديا</Text>
                            <View style={styles.socialGrid}>
                                {socialLinks.filter(link => link.enabled).map((link, index) => (
                                    <TouchableOpacity
                                        key={index}
                                        style={[styles.socialButton, { backgroundColor: link.color + '15' }]}
                                        onPress={link.action}
                                    >
                                        <View style={[styles.socialIconWrapper, { backgroundColor: '#fff' }]}>
                                            <Ionicons name={link.icon} size={22} color={link.color} />
                                        </View>
                                        <Text style={[styles.socialLabel, { color: link.color }]}>{link.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        {/* Footer Note */}
                        <View style={styles.footerNote}>
                            <Ionicons name="time-outline" size={16} color="#94a3b8" />
                            <Text style={styles.footerText}>متاحون على مدار الساعة</Text>
                        </View>
                    </Animated.View>
                </Animated.View>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    floatingButton: {
        position: 'absolute',
        bottom: 60,
        left: 16,
        zIndex: 1000,
        elevation: 10,
        shadowColor: '#4f46e5',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
    },
    gradientButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalOverlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalBackground: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalContent: {
        width: width * 0.9,
        maxWidth: 400,
        backgroundColor: '#fff',
        borderRadius: 24,
        overflow: 'hidden',
        elevation: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 20,
    },
    modalHeader: {
        padding: 24,
        alignItems: 'center',
        paddingTop: 32,
    },
    modalTitle: {
        fontSize: 24,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff',
        marginTop: 12,
    },
    modalSubtitle: {
        fontSize: 14,
        fontFamily: 'Tajawal_400Regular',
        color: 'rgba(255, 255, 255, 0.8)',
        marginTop: 4,
    },
    closeButton: {
        position: 'absolute',
        top: 16,
        left: 16,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    contactOptions: {
        padding: 16,
        gap: 12,
    },
    contactItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        padding: 16,
        borderRadius: 16,
        gap: 12,
    },
    contactIcon: {
        width: 48,
        height: 48,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    contactInfo: {
        flex: 1,
    },
    contactLabel: {
        fontSize: 12,
        fontFamily: 'Tajawal_400Regular',
        color: '#64748b',
    },
    contactValue: {
        fontSize: 16,
        fontFamily: 'Tajawal_500Medium',
        color: '#1e293b',
        marginTop: 2,
    },
    socialSection: {
        padding: 16,
        paddingTop: 8,
    },
    socialTitle: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#475569',
        marginBottom: 12,
        textAlign: 'center',
    },
    socialGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        justifyContent: 'center',
    },
    socialButton: {
        alignItems: 'center',
        padding: 12,
        borderRadius: 16,
        minWidth: 80,
    },
    socialIconWrapper: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    socialLabel: {
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
    },
    footerNote: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 16,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
        marginHorizontal: 16,
    },
    footerText: {
        fontSize: 13,
        fontFamily: 'Tajawal_400Regular',
        color: '#94a3b8',
    },
});

export default FloatingSupportButton;
