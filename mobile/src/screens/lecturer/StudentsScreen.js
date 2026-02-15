import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
    RefreshControl, ActivityIndicator, FlatList, Alert, Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';

// Helper function to get triple name (first 3 words)
const getTripleName = (fullName) => {
    if (!fullName) return '';
    const parts = fullName.trim().split(/\s+/);
    return parts.slice(0, 3).join(' ');
};

// Summary Card Component
const SummaryCard = ({ title, value, subtitle, icon, color }) => (
    <View style={[styles.summaryCard, { borderBottomColor: color, borderBottomWidth: 3 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2, gap: 8 }}>
            <View style={[styles.summaryIcon, { backgroundColor: color + '15' }]}>
                <Ionicons name={icon} size={20} color={color} />
            </View>
            <Text style={[styles.summaryTitle, { flex: 1 }]} numberOfLines={2}>{title}</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
            <Text style={[styles.summaryValue, { color: '#1e293b', marginBottom: 0 }]}>{value}</Text>
            {subtitle && (
                <Text style={[styles.summarySubtitle, { color: color, marginBottom: 5 }]}>{subtitle}</Text>
            )}
        </View>
    </View>
);

// Student Card Component
const StudentCard = ({ student, onPress, onUnlink }) => {
    const records = student.attendance_records || [];
    const present = records.filter(r => r.status === 'present').length;
    const rate = records.length > 0 ? Math.round((present / records.length) * 100) : 0;
    const coursesCount = student.enrollments?.filter(e => e.course).length || 0;

    const rateColor = rate >= 75 ? '#10b981' : rate >= 50 ? '#f59e0b' : '#ef4444';
    const rateBg = rate >= 75 ? '#d1fae5' : rate >= 50 ? '#fef3c7' : '#fee2e2';

    return (
        <TouchableOpacity style={styles.studentCard} onPress={() => onPress(student)}>
            <View style={styles.studentHeader}>
                <View style={styles.avatarContainer}>
                    <LinearGradient
                        colors={['#6366f1', '#4f46e5']}
                        style={styles.avatar}
                    >
                        <Ionicons name="person" size={24} color="#fff" />
                    </LinearGradient>
                    <View style={[styles.statusDot, { backgroundColor: rateColor }]} />
                </View>
                <View style={styles.studentInfo}>
                    <Text style={styles.studentName} numberOfLines={1}>{getTripleName(student.name)}</Text>
                    <Text style={styles.studentId}>{student.university_id}</Text>
                </View>
                <TouchableOpacity style={styles.reportButton} onPress={() => onPress(student)}>
                    <Text style={styles.reportButtonText}>تقرير</Text>
                    <Ionicons name="document-text-outline" size={14} color="#4f46e5" />
                </TouchableOpacity>

                {student.device_id && (
                    <TouchableOpacity style={styles.unlinkButton} onPress={() => onUnlink(student)}>
                        <Ionicons name="phone-portrait-outline" size={16} color="#ef4444" />
                        <View style={styles.unlinkBadge}>
                            <Ionicons name="close" size={8} color="#fff" />
                        </View>
                    </TouchableOpacity>
                )}
            </View>

            <View style={styles.studentStats}>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>الحضور</Text>
                    <View style={[styles.statBadge, { backgroundColor: rateBg }]}>
                        <Text style={[styles.statValue, { color: rateColor }]}>{rate}%</Text>
                    </View>
                </View>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>المواد</Text>
                    <Text style={styles.statValue}>{coursesCount}</Text>
                </View>
                <View style={styles.statBox}>
                    <Text style={styles.statLabel}>الجلسات</Text>
                    <Text style={styles.statValue}>{records.length}</Text>
                </View>
            </View>

            {/* Progress Bar */}
            <View style={styles.progressContainer}>
                <View style={styles.progressBg}>
                    <View style={[styles.progressFill, { width: `${rate}%`, backgroundColor: rateColor }]} />
                </View>
            </View>
        </TouchableOpacity>
    );
};

export default function StudentsScreen({ navigation }) {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [students, setStudents] = useState([]);
    const [filteredStudents, setFilteredStudents] = useState([]);
    const [stats, setStats] = useState({
        total: 0,
        avgAttendance: 0,
        atRisk: 0
    });

    // Custom Modal State
    const [unlinkModalVisible, setUnlinkModalVisible] = useState(false);
    const [successModalVisible, setSuccessModalVisible] = useState(false);
    const [studentToUnlink, setStudentToUnlink] = useState(null);

    // Auto-hide success modal
    useEffect(() => {
        if (successModalVisible) {
            const timer = setTimeout(() => {
                setSuccessModalVisible(false);
            }, 2500);
            return () => clearTimeout(timer);
        }
    }, [successModalVisible]);

    const fetchStudents = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            // Get courses for this lecturer
            const { data: courses, error: coursesError } = await supabase
                .from('courses')
                .select('id')
                .eq('owner_id', user.id);

            if (coursesError) throw coursesError;

            const courseIds = courses.map(c => c.id);

            if (courseIds.length === 0) {
                setStudents([]);
                setFilteredStudents([]);
                return;
            }

            // Get students enrolled in these courses
            const { data: enrollments, error: enrollError } = await supabase
                .from('enrollments')
                .select(`
                    student_id,
                    students (
                        id,
                        name,
                        university_id,
                        device_id
                    ),
                    course:courses (
                        id,
                        name,
                        code
                    )
                `)
                .in('course_id', courseIds);

            if (enrollError) throw enrollError;

            // Group by student
            const studentMap = new Map();
            enrollments.forEach(e => {
                if (!e.students) return;
                const studentId = e.student_id;
                if (!studentMap.has(studentId)) {
                    studentMap.set(studentId, {
                        ...e.students,
                        enrollments: []
                    });
                }
                studentMap.get(studentId).enrollments.push({ course: e.course });
            });

            const studentsArray = Array.from(studentMap.values());

            // Fetch attendance records for these students
            const studentIds = studentsArray.map(s => s.id);

            const { data: attendanceRecords, error: attendanceError } = await supabase
                .from('attendance_records')
                .select('student_id, status, date')
                .in('student_id', studentIds);

            if (attendanceError) throw attendanceError;

            // Attach attendance records to students
            studentsArray.forEach(student => {
                student.attendance_records = attendanceRecords.filter(r => r.student_id === student.id);
            });

            // Calculate stats
            // Calculate stats
            let totalAttendance = 0;
            let totalRecords = 0;
            let atRisk = 0;
            let excellent = 0;

            studentsArray.forEach(s => {
                const records = s.attendance_records || [];
                const present = records.filter(r => r.status === 'present').length;
                if (records.length > 0) {
                    const rate = (present / records.length) * 100;
                    totalAttendance += rate;
                    totalRecords++;
                    if (rate < 75) atRisk++;
                    if (rate >= 85) excellent++;
                }
            });

            const avgAttendance = totalRecords > 0 ? Math.round(totalAttendance / totalRecords) : 0;

            setStats({
                total: studentsArray.length,
                avgAttendance,
                atRisk,
                excellent
            });

            setStudents(studentsArray);
            setFilteredStudents(studentsArray);

        } catch (err) {
            console.error('Fetch Error:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchStudents();
        }, [])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchStudents();
    };

    // Filter students based on search
    useEffect(() => {
        if (!searchTerm.trim()) {
            setFilteredStudents(students);
        } else {
            const filtered = students.filter(s =>
                s.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                s.university_id?.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setFilteredStudents(filtered);
        }
    }, [searchTerm, students]);

    const handleStudentPress = (student) => {
        navigation.navigate('StudentReport', { student });
    };

    const handleUnlinkDevice = (student) => {
        if (!student.device_id) return;
        setStudentToUnlink(student);
        setUnlinkModalVisible(true);
    };

    const confirmUnlink = async () => {
        if (!studentToUnlink) return;

        try {
            const { error } = await supabase.rpc('unlink_student_device', {
                p_student_id: studentToUnlink.id,
                p_device_id: studentToUnlink.device_id
            });

            if (error) throw error;

            // Close the confirmation modal first
            setUnlinkModalVisible(false);

            // Wait for modal to close before showing success (iOS fix)
            setTimeout(() => {
                setSuccessModalVisible(true);
                fetchStudents();
            }, 500);

        } catch (err) {
            Alert.alert("خطأ", "حدث خطأ أثناء فك الارتباط");
            console.error(err);
        } finally {
            // Already handled above for success case, but ensure clear for error case
            if (!successModalVisible) {
                // setUnlinkModalVisible(false); // Removed to avoid double state update if success
                setStudentToUnlink(null);
            }
        }
    };

    if (loading && !refreshing) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#4f46e5" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            {/* Header */}
            <View style={styles.pinPageHeader}>
                <View style={styles.headerIconContainer}>
                    <Ionicons name="people" size={24} color="#4f46e5" />
                </View>
                <View style={styles.headerTextContainer}>
                    <Text style={styles.pinPageTitle}>الطلاب</Text>
                    <Text style={styles.pinPageSubtitle}>قائمة جميع الطلاب المسجلين</Text>
                </View>
            </View>

            {/* Stats Grid */}
            <View style={styles.statsGrid}>
                <SummaryCard
                    title="إجمالي الطلاب"
                    value={stats.total}
                    icon="people"
                    color="#3b82f6"
                />
                <SummaryCard
                    title="متوسط الحضور"
                    value={`%${stats.avgAttendance}`}
                    icon="checkmark-circle"
                    color="#10b981"
                />
                <SummaryCard
                    title="معرض للخطر"
                    value={stats.atRisk}
                    subtitle="أقل من 75%"
                    icon="warning"
                    color="#ef4444"
                />
                <SummaryCard
                    title="طلاب متميزون"
                    value={stats.excellent || 0}
                    subtitle="أكثر من 85%"
                    icon="star"
                    color="#f59e0b"
                />
            </View>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
                <Ionicons name="search" size={20} color="#94a3b8" style={styles.searchIcon} />
                <TextInput
                    style={styles.searchInput}
                    placeholder="بحث عن طالب..."
                    placeholderTextColor="#94a3b8"
                    value={searchTerm}
                    onChangeText={setSearchTerm}
                />
                {searchTerm.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchTerm('')}>
                        <Ionicons name="close-circle" size={20} color="#94a3b8" />
                    </TouchableOpacity>
                )}
            </View>

            {/* Students List */}
            <FlatList
                data={filteredStudents}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                    <StudentCard
                        student={item}
                        onPress={handleStudentPress}
                        onUnlink={handleUnlinkDevice}
                    />
                )}
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4f46e5']} />
                }
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <Ionicons name="people-outline" size={64} color="#cbd5e1" />
                        <Text style={styles.emptyText}>لا يوجد طلاب</Text>
                    </View>
                }
            />

            <Modal
                animationType="fade"
                transparent={true}
                visible={unlinkModalVisible}
                onRequestClose={() => setUnlinkModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.warningIconContainer}>
                            <Ionicons name="warning" size={32} color="#ef4444" />
                        </View>

                        <Text style={styles.modalTitle}>فك ارتباط الجهاز</Text>
                        <Text style={styles.modalMessage}>
                            أنت على وشك حذف جهاز الطالب{"\n"}
                            <Text style={styles.modalHighlight}>{studentToUnlink ? getTripleName(studentToUnlink.name) : ''}</Text>
                        </Text>
                        <Text style={styles.modalSubMessage}>
                            سيتمكن الطالب من تسجيل الدخول من جهاز جديد فوراً. هذا الإجراء لا يمكن التراجع عنه.
                        </Text>

                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.cancelBtn]}
                                onPress={() => setUnlinkModalVisible(false)}
                            >
                                <Text style={styles.cancelBtnText}>تراجع</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.confirmBtn]}
                                onPress={confirmUnlink}
                            >
                                <Text style={styles.confirmBtnText}>حذف الجهاز</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Success Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={successModalVisible}
                onRequestClose={() => setSuccessModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { paddingBottom: 32 }]}>
                        {/* Floating Success Icon */}
                        <View style={{
                            marginBottom: 20,
                            shadowColor: '#10b981',
                            shadowOffset: { width: 0, height: 8 },
                            shadowOpacity: 0.3,
                            shadowRadius: 12,
                            elevation: 8
                        }}>
                            <View style={{
                                width: 72, height: 72, borderRadius: 36,
                                backgroundColor: '#10b981',
                                justifyContent: 'center', alignItems: 'center',
                                borderWidth: 4, borderColor: '#d1fae5'
                            }}>
                                <Ionicons name="checkmark" size={36} color="#fff" />
                            </View>
                        </View>

                        <Text style={styles.modalTitle}>تم فك الارتباط بنجاح</Text>
                        <Text style={styles.modalMessage}>
                            تم حذف جهاز الطالب من النظام بنجاح.{'\n'}يمكن للطالب الآن تسجيل الدخول من جهاز جديد.
                        </Text>

                        <TouchableOpacity
                            style={[styles.modalBtn, { backgroundColor: '#10b981', width: '100%', marginTop: 8 }]}
                            onPress={() => setSuccessModalVisible(false)}
                        >
                            <Text style={styles.confirmBtnText}>حسناً، فهمت</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc', paddingTop: Constants.statusBarHeight + 20 },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },

    // Unified Header Styles
    pinPageHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 20,
        paddingHorizontal: 20,
        marginTop: 10
    },
    headerIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#eef2ff',
        justifyContent: 'center',
        alignItems: 'center'
    },
    headerTextContainer: { flex: 1 },
    pinPageTitle: {
        fontSize: 20,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        textAlign: 'left',
        marginBottom: 4
    },
    pinPageSubtitle: {
        fontSize: 13,
        fontFamily: 'Tajawal_400Regular',
        color: '#64748b',
        textAlign: 'left',
        lineHeight: 20
    },

    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20, marginBottom: 16 },
    summaryCard: {
        width: '47%',
        backgroundColor: '#fff',
        padding: 12,
        borderRadius: 16,
        elevation: 3,
        shadowColor: '#64748b',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
        minHeight: 85
    },
    summaryIcon: {
        width: 32,
        height: 32,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    summaryValue: { fontSize: 28, fontFamily: 'Tajawal_800ExtraBold', color: '#1e293b', marginTop: 2, textAlign: 'left' },
    summaryTitle: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'left' },
    summarySubtitle: { fontSize: 11, fontFamily: 'Tajawal_700Bold' },

    searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 20, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, marginBottom: 16, elevation: 1, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 4 },
    searchIcon: { marginLeft: 8 },
    searchInput: { flex: 1, fontSize: 14, fontFamily: 'Tajawal_400Regular', color: '#1e293b', textAlign: 'right' },

    listContent: { paddingHorizontal: 20, paddingBottom: 20 },

    studentCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8 },
    studentHeader: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 12 },
    avatarContainer: { marginLeft: 16, position: 'relative' },
    avatar: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', shadowColor: '#4f46e5', shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
    statusDot: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 14,
        height: 14,
        borderRadius: 7,
        borderWidth: 2,
        borderColor: '#fff'
    },
    studentInfo: { flex: 1, alignItems: 'flex-end' },
    studentName: { fontSize: 15, fontFamily: 'Tajawal_700Bold', color: '#1e293b', marginBottom: 4, textAlign: 'right' },
    studentId: { fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'right' },

    reportButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#eef2ff',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        gap: 6
    },
    reportButtonText: {
        fontSize: 12,
        fontFamily: 'Tajawal_700Bold',
        color: '#4f46e5'
    },
    unlinkButton: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: '#fee2e2',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 8 // Space between report btn and this
    },
    unlinkBadge: {
        position: 'absolute',
        top: -4,
        right: -4,
        backgroundColor: '#ef4444',
        width: 12,
        height: 12,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#fff'
    },

    studentStats: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },

    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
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
        maxWidth: 340,
        elevation: 10,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 10
    },
    warningIconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: '#fee2e2',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16
    },
    modalTitle: {
        fontSize: 20,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 12
    },
    modalMessage: {
        fontSize: 15,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 8
    },
    modalHighlight: {
        color: '#1e293b',
        fontFamily: 'Tajawal_700Bold'
    },
    modalSubMessage: {
        fontSize: 13,
        fontFamily: 'Tajawal_400Regular',
        color: '#94a3b8',
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 18
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
        width: '100%'
    },
    modalBtn: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center'
    },
    cancelBtn: {
        backgroundColor: '#f1f5f9'
    },
    confirmBtn: {
        backgroundColor: '#ef4444'
    },
    cancelBtnText: {
        fontSize: 14,
        fontFamily: 'Tajawal_700Bold',
        color: '#64748b'
    },
    confirmBtnText: {
        fontSize: 14,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff'
    },

    statBox: { flex: 1, alignItems: 'center' },
    statLabel: { fontSize: 10, fontFamily: 'Tajawal_500Medium', color: '#94a3b8', marginBottom: 4 },
    statBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
    statValue: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#475569' },

    progressContainer: { marginTop: 4 },
    progressBg: { height: 4, backgroundColor: '#f1f5f9', borderRadius: 2, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 2 },

    emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
    emptyText: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#94a3b8', marginTop: 12 }
});
