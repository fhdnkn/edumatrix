import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Dimensions, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

// ----------------------------------------------------------------------------------
// Components
// ----------------------------------------------------------------------------------

const SummaryCard = ({ title, value, subtext, icon, color }) => (
    <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
            <View style={[styles.iconContainer, { backgroundColor: color }]}>
                <Ionicons name={icon} size={20} color="#fff" />
            </View>
        </View>
        <Text style={styles.summaryValue}>{value}</Text>
        <Text style={styles.summaryTitle}>{title}</Text>
        {subtext && <Text style={styles.summarySubtext}>{subtext}</Text>}
    </View>
);

const CourseCard = ({ course, onPinPress, onReportPress }) => {
    const rate = course.attendance_rate || 0;
    const rateColor = rate >= 80 ? '#10b981' : rate >= 60 ? '#f59e0b' : '#ef4444';

    return (
        <View style={styles.courseCard}>
            <View style={styles.courseHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.courseName} numberOfLines={1}>{course.name}</Text>
                    <View style={styles.courseHeaderRow}>
                        <View style={styles.courseCodeBadge}>
                            <Text style={styles.courseCode}>{course.code}</Text>
                        </View>
                        <TouchableOpacity style={styles.pinShortcutBtn} onPress={onPinPress}>
                            <Ionicons name="flash" size={14} color="#fff" />
                            <Text style={styles.pinShortcutText}>PIN</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.pinShortcutBtn, { backgroundColor: '#eef2ff', marginLeft: 8, elevation: 0 }]} onPress={onReportPress}>
                            <Ionicons name="document-text" size={14} color="#4f46e5" />
                            <Text style={[styles.pinShortcutText, { color: '#4f46e5' }]}>تقرير</Text>
                        </TouchableOpacity>
                    </View>
                </View>
                <View style={styles.rateContainer}>
                    <Text style={[styles.rateText, { color: rateColor }]}>{rate}%</Text>
                    <View style={[styles.rateRing, { borderColor: rateColor }]} />
                </View>
            </View>

            <View style={styles.courseStats}>
                <View style={styles.statItem}>
                    <Text style={styles.statLabel}>الطلاب</Text>
                    <Text style={styles.statValue}>{course.total_students}</Text>
                </View>
                <View style={styles.statItem}>
                    <Text style={styles.statLabel}>المحاضرات</Text>
                    <Text style={styles.statValue}>{course.stats?.lectures || 0}</Text>
                </View>
                <View style={styles.statItem}>
                    <Text style={styles.statLabel}>السكاشن</Text>
                    <Text style={styles.statValue}>{course.stats?.sections || 0}</Text>
                </View>
            </View>

            {course.students_at_risk > 0 && (
                <View style={styles.riskBadge}>
                    <Ionicons name="warning" size={14} color="#b45309" />
                    <Text style={styles.riskText}>{course.students_at_risk} طلاب في خطر</Text>
                </View>
            )}
        </View>
    );
};

// ----------------------------------------------------------------------------------
// Main Screen
// ----------------------------------------------------------------------------------

export default function OverviewScreen({ navigation }) {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [state, setState] = useState({
        summary: { courses: 0, students: 0, attendance: 0 },
        courses: [],
        userName: ''
    });

    const fetchData = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            let userName = 'دكتور';
            try {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('full_name')
                    .eq('id', user.id)
                    .single();
                if (profile?.full_name) userName = profile.full_name;
                else if (user.user_metadata?.full_name) userName = user.user_metadata.full_name;
            } catch (e) {
                console.log('Profile fetch error', e);
            }

            const { data: coursesData, error } = await supabase
                .rpc('get_user_courses', { _user_id: user.id })
                .select(`*, enrollments (id), attendance_records (id, status, date, type, session_number)`);

            if (error) throw error;

            let totalStudents = 0, totalRecords = 0, totalPresent = 0;
            const processedCourses = coursesData.map(c => {
                const records = c.attendance_records || [];
                const present = records.filter(r => r.status === 'present').length;
                const total = records.length;
                const rate = total > 0 ? Math.round((present / total) * 100) : 0;

                totalRecords += total;
                totalPresent += present;
                totalStudents += (c.enrollments?.length || 0);

                const lectures = new Set(records.filter(r => r.type === 'lecture').map(r => `${r.date}-${r.session_number}`)).size;
                const sections = new Set(records.filter(r => r.type === 'section').map(r => `${r.date}-${r.session_number}`)).size;

                return {
                    ...c,
                    attendance_rate: rate,
                    total_students: c.enrollments?.length || 0,
                    stats: { lectures, sections },
                    students_at_risk: 0
                };
            });

            const avgAttendance = totalRecords > 0 ? Math.round((totalPresent / totalRecords) * 100) : 0;
            setState({
                summary: { courses: coursesData.length, students: totalStudents, attendance: avgAttendance },
                courses: processedCourses,
                userName
            });

        } catch (err) {
            console.error(err);
            if (err.message?.includes('function')) fetchFallback();
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchFallback = async () => {
        try {
            const { data: courses } = await supabase.from('courses').select('*, enrollments(count)');
            if (courses) {
                setState(prev => ({
                    ...prev,
                    summary: { ...prev.summary, courses: courses.length },
                    courses: courses.map(c => ({
                        ...c, attendance_rate: 0, total_students: c.enrollments?.[0]?.count || 0,
                        stats: { lectures: 0, sections: 0 }
                    }))
                }));
            }
        } catch (e) { }
    }

    useFocusEffect(useCallback(() => { fetchData(); }, []));

    const onRefresh = () => { setRefreshing(true); fetchData(); };
    const currentDate = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });

    if (loading && !refreshing) {
        return (
            <View style={styles.centerAPI}>
                <ActivityIndicator size="large" color="#4f46e5" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#fff']} tintColor="#fff" />}
                showsVerticalScrollIndicator={false}
            >
                {/* Hero Gradient Header */}
                <LinearGradient
                    colors={['#4f46e5', '#3b82f6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heroHeader}
                >
                    <View style={styles.headerRow}>
                        <View style={styles.headerTextContainer}>
                            <Text style={styles.dateText}>{currentDate}</Text>
                            <Text style={styles.greetingText}>مرحباً بعودتك</Text>
                            <Text style={styles.userNameText}>{state.userName}</Text>
                        </View>

                        <TouchableOpacity style={styles.profileBtn}>
                            <Ionicons name="notifications-outline" size={24} color="#fff" />
                            <View style={styles.notificationBadge} />
                        </TouchableOpacity>
                    </View>
                </LinearGradient>

                {/* Floating Stats Card */}
                <View style={styles.floatingStatsContainer}>
                    <View style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: '#eef2ff' }]}>
                            <Ionicons name="people" size={22} color="#4f46e5" />
                        </View>
                        <Text style={styles.statValue}>{state.summary.students}</Text>
                        <Text style={styles.statLabel}>إجمالي الطلاب</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: '#f0fdf4' }]}>
                            <Ionicons name="pie-chart" size={22} color="#10b981" />
                        </View>
                        <Text style={styles.statValue}>{state.summary.attendance}%</Text>
                        <Text style={styles.statLabel}>متوسط الحضور</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: '#fff7ed' }]}>
                            <Ionicons name="library" size={22} color="#f97316" />
                        </View>
                        <Text style={styles.statValue}>{state.summary.courses}</Text>
                        <Text style={styles.statLabel}>المقررات</Text>
                    </View>
                </View>

                {/* Courses Section */}
                <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>نظرة عامة على المقررات</Text>
                    </View>

                    {state.courses.length === 0 ? (
                        <View style={styles.emptyState}>
                            <Ionicons name="book-outline" size={48} color="#cbd5e1" />
                            <Text style={styles.emptyText}>لا توجد بيانات متاحة</Text>
                        </View>
                    ) : (
                        <View style={styles.coursesList}>
                            {state.courses.map((course, index) => (
                                <CourseCard
                                    key={index}
                                    course={course}
                                    onPinPress={() => navigation.navigate('Attendance', { course })}
                                    onReportPress={() => navigation.navigate('Reports', { course })}
                                />
                            ))}
                        </View>
                    )}
                </View>
                <View style={{ height: 100 }} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    centerAPI: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    scrollContent: { paddingBottom: 20 },

    // Hero Header
    heroHeader: {
        paddingTop: 60,
        paddingBottom: 80, // Extra space for floating card
        paddingHorizontal: 24,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24
    },
    avatarContainer: {
        width: 44,
        height: 44,
        backgroundColor: '#fff',
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center'
    },
    profileBtn: {
        width: 44,
        height: 44,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center'
    },
    notificationBadge: {
        position: 'absolute',
        top: 10,
        right: 12,
        width: 8,
        height: 8,
        backgroundColor: '#f87171',
        borderRadius: 4,
        borderWidth: 1,
        borderColor: '#fff'
    },
    headerTextContainer: {
        flex: 1,
        alignItems: 'flex-start', // Right in RTL
        justifyContent: 'center',
        paddingLeft: 16 // Spacing between text and icon if needed
    },
    dateText: {
        color: '#e0e7ff',
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
        marginBottom: 4,
        textAlign: 'right'
    },
    greetingText: {
        color: '#c7d2fe',
        fontSize: 16,
        fontFamily: 'Tajawal_500Medium',
        marginBottom: 2,
        textAlign: 'right'
    },
    userNameText: {
        color: '#fff',
        fontSize: 24,
        fontFamily: 'Tajawal_700Bold',
        textAlign: 'right', // Aligns with container alignItems 'flex-start' (Right in RTL) which is visually correct for Arabic start
        marginTop: 4
    },

    // Floating Stats Card
    floatingStatsContainer: {
        flexDirection: 'row-reverse', // RTL layout for stats
        backgroundColor: '#fff',
        marginHorizontal: 20,
        marginTop: -50, // Pull up to overlap header
        borderRadius: 20,
        padding: 20,
        shadowColor: '#4f46e5',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: 8,
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    statItem: {
        alignItems: 'center',
        flex: 1
    },
    statIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8
    },
    // Updated statValue style for the main overview card stats
    statValue: {
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 2
    },
    statLabel: {
        fontSize: 11, // Smaller label
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b'
    },
    statDivider: {
        width: 1,
        height: 40,
        backgroundColor: '#f1f5f9'
    },

    // Section
    sectionContainer: {
        padding: 24
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16
    },
    sectionTitle: {
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        textAlign: 'right'
    },
    seeAllText: {
        fontSize: 13,
        fontFamily: 'Tajawal_700Bold',
        color: '#4f46e5'
    },
    coursesList: {
        gap: 16
    },
    emptyState: {
        alignItems: 'center',
        padding: 40
    },
    emptyText: {
        marginTop: 12,
        color: '#94a3b8',
        fontFamily: 'Tajawal_500Medium'
    },

    // NEW Course Card Styles
    courseCard: {
        backgroundColor: '#fff',
        padding: 20,
        borderRadius: 24,
        borderCurve: 'continuous',
        shadowColor: '#94a3b8',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#f8fafc'
    },
    courseHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 16
    },
    courseName: {
        fontSize: 17,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 6,
        textAlign: 'right'
    },
    courseCodeBadge: {
        backgroundColor: '#f1f5f9',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        alignSelf: 'flex-end'
    },
    courseCode: {
        fontSize: 12,
        fontFamily: 'Tajawal_700Bold',
        color: '#64748b',
        textAlign: 'right'
    },
    courseHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap'
    },
    pinShortcutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#4f46e5',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 4
    },
    pinShortcutText: {
        fontSize: 12,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff'
    },
    rateContainer: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 16 // Add spacing between circle and text (which is on the left)
    },
    rateRing: {
        position: 'absolute',
        width: '100%',
        height: '100%',
        borderRadius: 20,
        borderWidth: 3,
        opacity: 0.15
    },
    rateText: {
        fontSize: 11,
        fontFamily: 'Tajawal_800ExtraBold'
    },
    courseDivider: {
        height: 1,
        backgroundColor: '#f1f5f9',
        marginBottom: 12
    },
    courseStats: {
        flexDirection: 'row-reverse', // RTL for stats row
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    verticalLine: {
        width: 1,
        height: 24,
        backgroundColor: '#e2e8f0'
    },
    riskBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        marginTop: 16,
        backgroundColor: '#fff1f2',
        padding: 10,
        borderRadius: 12,
        gap: 8
    },
    riskText: {
        fontSize: 12,
        fontFamily: 'Tajawal_700Bold',
        color: '#e11d48'
    }
});

