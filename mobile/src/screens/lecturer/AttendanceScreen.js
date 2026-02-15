import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, FlatList, Alert, Image, Modal, Animated, TextInput
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { sendCourseInvitation } from '../../lib/api/invitations';
import { useFocusEffect } from '@react-navigation/native';
import { Picker } from '@react-native-picker/picker';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';

// Helper function to get triple name
const getTripleName = (fullName) => {
    if (!fullName) return '';
    const parts = fullName.trim().split(/\s+/);
    return parts.slice(0, 3).join(' ');
};

// Course Card Component - Modern Design (RTL)
const CourseCard = ({ course, onPress, onInvite, onEdit, onDelete }) => {
    return (
        <TouchableOpacity style={styles.courseCard} onPress={() => onPress(course)}>
            <LinearGradient
                colors={['#6366f1', '#8b5cf6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.cardGradient}
            >
                <View style={styles.cardInner}>
                    <View style={styles.cardTopRow}>
                        <View style={styles.cardActions}>
                            <TouchableOpacity style={styles.iconButton} onPress={() => onInvite && onInvite(course)}>
                                <Ionicons name="person-add-outline" size={20} color="#6366f1" />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.iconButton} onPress={() => onEdit && onEdit(course)}>
                                <Ionicons name="create-outline" size={20} color="#6366f1" />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.iconButton} onPress={() => onDelete && onDelete(course)}>
                                <Ionicons name="trash-outline" size={20} color="#ef4444" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.cardTopInfo}>
                            <View style={styles.courseCodeBadge}>
                                <Text style={styles.courseCodeText}>{course.code}</Text>
                            </View>
                            <View style={styles.studentCountBadge}>
                                <Ionicons name="people" size={14} color="#6366f1" />
                                <Text style={styles.studentCountText}>{course.student_count || 0}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.cardMainContent}>
                        <View style={styles.cardCenterContent}>
                            {course.department && (
                                <View style={styles.departmentBadge}>
                                    <View style={styles.statusDot} />
                                    <Text style={styles.departmentText}>{course.department}</Text>
                                </View>
                            )}
                            <Text style={styles.cardCourseName} numberOfLines={2}>{course.name}</Text>
                        </View>

                        <LinearGradient
                            colors={['#6366f1', '#8b5cf6']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.cardIconCircle}
                        >
                            <Ionicons name="school" size={28} color="#fff" />
                        </LinearGradient>
                    </View>
                </View>
            </LinearGradient>
        </TouchableOpacity>
    );
};

// Main Attendance Screen
export default function AttendanceScreen({ route }) {
    const [loading, setLoading] = useState(true);
    const [courses, setCourses] = useState([]);

    const [selectedCourse, setSelectedCourse] = useState(null);

    // Modal States
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [inviteModalVisible, setInviteModalVisible] = useState(false);
    const [courseToEdit, setCourseToEdit] = useState(null);
    const [courseToInvite, setCourseToInvite] = useState(null);
    const [newCourseName, setNewCourseName] = useState('');
    const [newCourseCode, setNewCourseCode] = useState('');
    const [editLoading, setEditLoading] = useState(false);

    // Invite State
    const [inviteEmail, setInviteEmail] = useState('');
    const [isInviteSending, setIsInviteSending] = useState(false);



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
        if (route?.params?.course) {
            setSelectedCourse(route.params.course);
        }
    }, [route?.params]);

    useFocusEffect(
        useCallback(() => {
            if (!selectedCourse) {
                fetchCourses();
            }
        }, [selectedCourse])
    );

    const fetchCourses = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: coursesData, error } = await supabase
                .from('courses')
                .select('*')
                .eq('owner_id', user.id);

            if (error) throw error;

            const coursesWithStats = await Promise.all(
                (coursesData || []).map(async (course) => {
                    const { count: studentCount } = await supabase
                        .from('enrollments')
                        .select('*', { count: 'exact', head: true })
                        .eq('course_id', course.id);

                    return {
                        ...course,
                        student_count: studentCount || 0
                    };
                })
            );

            setCourses(coursesWithStats);
        } catch (err) {
            console.error('Fetch Courses Error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleInvite = (course) => {
        setCourseToInvite(course);
        setInviteEmail(''); // Clear previous email
        setInviteModalVisible(true);
    };

    const handleSendInvite = async () => {
        const email = inviteEmail.trim();
        if (!email) {
            showAlert({ type: 'warning', title: 'تنبيه', message: 'الرجاء إدخال البريد الإلكتروني' });
            return;
        }

        // Basic email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            showAlert({ type: 'warning', title: 'تنبيه', message: 'الرجاء إدخال بريد إلكتروني صحيح' });
            return;
        }

        setIsInviteSending(true);
        try {
            await sendCourseInvitation(courseToInvite.id, email);
            setInviteModalVisible(false);
            showAlert({ type: 'success', title: 'تم الإرسال', message: 'تم إرسال الدعوة بنجاح' });
        } catch (error) {
            console.error(error);
            showAlert({ type: 'error', title: 'خطأ', message: error.message || 'فشل إرسال الدعوة' });
        } finally {
            setIsInviteSending(false);
        }
    };

    const handleEdit = (course) => {
        setCourseToEdit(course);
        setNewCourseName(course.name);
        setNewCourseCode(course.code);
        setEditModalVisible(true);
    };

    const saveCourseEdit = async () => {
        if (!newCourseName.trim() || !newCourseCode.trim()) {
            showAlert({ type: 'error', title: 'خطأ', message: 'اسم المقرر وكود المقرر مطلوبان' });
            return;
        }

        setEditLoading(true);
        try {
            const { error } = await supabase
                .from('courses')
                .update({ name: newCourseName, code: newCourseCode })
                .eq('id', courseToEdit.id);

            if (error) throw error;

            setEditModalVisible(false);
            showAlert({ type: 'success', title: 'تم التحديث', message: 'تم تحديث اسم المقرر بنجاح' });
            fetchCourses();
        } catch (error) {
            console.error(error);
            showAlert({ type: 'error', title: 'خطأ', message: 'فشل تحديث البيانات' });
        } finally {
            setEditLoading(false);
        }
    };

    const handleDelete = (course) => {
        showAlert({
            type: 'warning',
            title: 'حذف المقرر',
            message: `هل أنت متأكد من حذف مقرر "${course.name}"؟\nسيتم حذف جميع البيانات المرتبطة به.`,
            showCancel: true,
            confirmText: 'حذف',
            cancelText: 'إلغاء',
            onConfirm: async () => {
                try {
                    const { error } = await supabase
                        .from('courses')
                        .delete()
                        .eq('id', course.id);

                    if (error) throw error;

                    setTimeout(() => {
                        showAlert({
                            type: 'success',
                            title: 'تم الحذف',
                            message: 'تم حذف المقرر بنجاح.'
                        });
                        fetchCourses();
                    }, 500);
                } catch (err) {
                    console.error(err);
                    setTimeout(() => {
                        showAlert({
                            type: 'error',
                            title: 'خطأ',
                            message: 'فشل حذف المقرر.'
                        });
                    }, 500);
                }
            }
        });
    };

    if (selectedCourse) {
        return (
            <CourseDetailWithTabs
                course={selectedCourse}
                onBack={() => setSelectedCourse(null)}
            />
        );
    }

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#4f46e5" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={[styles.pinPageHeader, { paddingHorizontal: 20 }]}>
                <View style={styles.headerIconContainer}>
                    <Ionicons name="grid-outline" size={24} color="#4f46e5" />
                </View>
                <View style={styles.headerTextContainer}>
                    <Text style={styles.pinPageTitle}>الحضور والغياب</Text>
                    <Text style={styles.pinPageSubtitle}>اختر المقرر لإدارة الحضور</Text>
                </View>
            </View>

            <FlatList
                data={courses}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                    <CourseCard
                        course={item}
                        onPress={setSelectedCourse}
                        onInvite={handleInvite}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                    />
                )}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <Ionicons name="book-outline" size={64} color="#cbd5e1" />
                        <Text style={styles.emptyText}>لا توجد مقررات</Text>
                    </View>
                }
            />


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
            {/* Edit Course Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={editModalVisible}
                onRequestClose={() => setEditModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>تعديل المقرر</Text>

                        <View style={{ width: '100%', marginBottom: 20 }}>
                            <Text style={styles.configLabel}>اسم المقرر</Text>
                            <TextInput writingDirection="rtl"
                                style={[styles.searchInput, { flex: 0, width: '100%', color: '#1e293b', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, height: 50, textAlign: 'right' }]}
                                value={newCourseName}
                                onChangeText={setNewCourseName}
                                placeholder="اسم المقرر"
                            />
                        </View>

                        <View style={{ width: '100%', marginBottom: 20 }}>
                            <Text style={styles.configLabel}>كود المقرر</Text>
                            <TextInput writingDirection="rtl"
                                style={[styles.searchInput, { flex: 0, width: '100%', color: '#1e293b', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 12, height: 50, textAlign: 'right' }]}
                                value={newCourseCode}
                                onChangeText={setNewCourseCode}
                                placeholder="كود المقرر"
                                autoCapitalize="characters"
                            />
                        </View>

                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.cancelBtn]}
                                onPress={() => setEditModalVisible(false)}
                            >
                                <Text style={styles.cancelBtnText}>إلغاء</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.confirmBtn]}
                                onPress={saveCourseEdit}
                                disabled={editLoading}
                            >
                                {editLoading ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.confirmBtnText}>حفظ</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Invite Modal */}
            <Modal
                animationType="fade"
                transparent={true}
                visible={inviteModalVisible}
                onRequestClose={() => setInviteModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <TouchableOpacity
                            style={{ position: 'absolute', top: 16, right: 16, zIndex: 10 }}
                            onPress={() => setInviteModalVisible(false)}
                        >
                            <Ionicons name="close-circle" size={28} color="#ef4444" />
                        </TouchableOpacity>

                        <View style={[styles.iconContainer, styles.iconInfo]}>
                            <Ionicons name="person-add" size={32} color="#4f46e5" />
                        </View>

                        <Text style={styles.modalTitle}>إدارة الفريق والدعوات</Text>

                        {/* Instructor Invite Section */}
                        <View style={{ width: '100%', marginBottom: 24 }}>
                            <Text style={[styles.configLabel, { marginBottom: 8 }]}>دعوة مدرس أو معيد (بالبريد الإلكتروني)</Text>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                <TextInput writingDirection="rtl"
                                    style={[styles.searchInput, {
                                        flex: 1,
                                        borderWidth: 1,
                                        borderColor: '#e2e8f0',
                                        borderRadius: 12,
                                        padding: 12,
                                        height: 50,
                                        textAlign: 'right'
                                    }]}
                                    value={inviteEmail}
                                    onChangeText={setInviteEmail}
                                    placeholder="example@university.edu.eg"
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                />
                            </View>
                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: '#4f46e5', marginTop: 8, flex: 0 }]}
                                onPress={handleSendInvite}
                                disabled={isInviteSending}
                            >
                                {isInviteSending ? (
                                    <ActivityIndicator color="#fff" size="small" />
                                ) : (
                                    <Text style={styles.confirmBtnText}>إرسال دعوة</Text>
                                )}
                            </TouchableOpacity>
                        </View>




                    </View>
                </View>
            </Modal>
        </View>
    );
}

// Course Detail Screen with Tabs
function CourseDetailWithTabs({ course, onBack }) {
    const [activeTab, setActiveTab] = useState('pin');

    return (
        <View style={styles.container}>
            <View style={[styles.pinPageHeader, { paddingHorizontal: 20, marginBottom: 16 }]}>
                <View style={styles.headerIconContainer}>
                    <Ionicons name="school" size={24} color="#4f46e5" />
                </View>
                <View style={styles.headerTextContainer}>
                    <Text style={styles.pinPageTitle} numberOfLines={1}>{course.name}</Text>
                    <Text style={styles.pinPageSubtitle}>{course.code}</Text>
                </View>
                <TouchableOpacity onPress={onBack} style={[styles.headerIconContainer, { backgroundColor: '#f1f5f9' }]}>
                    <Ionicons name="arrow-forward" size={24} color="#64748b" />
                </TouchableOpacity>
            </View>

            <View style={styles.tabsContainer}>
                <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'pin' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('pin')}
                >
                    <Ionicons
                        name="qr-code"
                        size={20}
                        color={activeTab === 'pin' ? '#fff' : '#64748b'}
                    />
                    <Text style={[styles.tabButtonText, activeTab === 'pin' && styles.tabButtonTextActive]}>
                        إنشاء PIN
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'attendance' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('attendance')}
                >
                    <Ionicons
                        name="clipboard"
                        size={20}
                        color={activeTab === 'attendance' ? '#fff' : '#64748b'}
                    />
                    <Text style={[styles.tabButtonText, activeTab === 'attendance' && styles.tabButtonTextActive]}>
                        الحضور والغياب
                    </Text>
                </TouchableOpacity>
            </View>

            {activeTab === 'pin' ? (
                <CreatePINContent course={course} />
            ) : (
                <AttendanceRecordingScreen course={course} />
            )}
        </View>
    );
}

function AttendanceRecordingScreen({ course }) {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [students, setStudents] = useState([]);
    const [attendance, setAttendance] = useState({});

    const [sessionType, setSessionType] = useState('lecture');
    const [week, setWeek] = useState(1);
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        fetchStudentsAndAttendance();
    }, [sessionType, week]);

    const fetchStudentsAndAttendance = async () => {
        setLoading(true);
        try {
            const { data: enrollments, error: enrollError } = await supabase
                .from('enrollments')
                .select(`
            student_id,
            students (
            id,
            name,
            university_id
            )
            `)
                .eq('course_id', course.id);

            if (enrollError) throw enrollError;

            const studentsData = enrollments
                .filter(e => e.students)
                .map(e => e.students);

            setStudents(studentsData);

            const { data: existingAttendance } = await supabase
                .from('attendance_records')
                .select('student_id, status')
                .eq('course_id', course.id)
                .eq('type', sessionType)
                .eq('session_number', week)
                .eq('date', date);

            const attendanceMap = {};
            existingAttendance?.forEach(record => {
                attendanceMap[record.student_id] = record.status;
            });
            setAttendance(attendanceMap);

        } catch (err) {
            console.error('Fetch Students Error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveAttendance = async () => {
        setSaving(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('User not found');

            await supabase
                .from('attendance_records')
                .delete()
                .eq('course_id', course.id)
                .eq('type', sessionType)
                .eq('session_number', week)
                .eq('date', date);

            const records = students.map(student => ({
                student_id: student.id,
                course_id: course.id,
                status: attendance[student.id] || 'absent',
                date: date,
                type: sessionType,
                session_number: week,
                marked_by: user.id
            }));

            const { error } = await supabase
                .from('attendance_records')
                .insert(records);

            if (error) throw error;

            Alert.alert('نجاح', 'تم حفظ الحضور بنجاح');
        } catch (err) {
            console.error('Save Error:', err);
            Alert.alert('خطأ', 'حدث خطأ أثناء حفظ الحضور');
        } finally {
            setSaving(false);
        }
    };

    const renderStudentRow = ({ item: student }) => {
        const status = attendance[student.id];

        return (
            <View style={[styles.studentRow, status && { borderColor: status === 'present' ? '#10b981' : status === 'absent' ? '#ef4444' : '#f59e0b', borderWidth: 1 }]}>
                {/* Header: Name & ID */}
                <View style={styles.studentHeader}>
                    <View style={styles.studentAvatar}>
                        <Text style={styles.avatarText}>{student.name ? student.name.charAt(0) : '?'}</Text>
                    </View>
                    <View style={styles.studentInfo}>
                        <Text style={styles.studentName} numberOfLines={1}>{getTripleName(student.name)}</Text>
                        <Text style={styles.studentId}>{student.university_id}</Text>
                    </View>
                </View>

                {/* Actions: Full Width Buttons */}
                <View style={styles.statusButtons}>
                    <TouchableOpacity
                        style={[styles.statusBtn, status === 'present' && styles.presentBtn]}
                        onPress={() => setAttendance(prev => ({ ...prev, [student.id]: 'present' }))}
                    >
                        <Ionicons
                            name={status === 'present' ? "checkmark-circle" : "checkmark-circle-outline"}
                            size={20}
                            color={status === 'present' ? '#fff' : '#10b981'}
                        />
                        <Text style={[styles.statusText, status === 'present' && styles.statusTextActive]}>حاضر</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.statusBtn, status === 'absent' && styles.absentBtn]}
                        onPress={() => setAttendance(prev => ({ ...prev, [student.id]: 'absent' }))}
                    >
                        <Ionicons
                            name={status === 'absent' ? "close-circle" : "close-circle-outline"}
                            size={20}
                            color={status === 'absent' ? '#fff' : '#ef4444'}
                        />
                        <Text style={[styles.statusText, status === 'absent' && styles.statusTextActive]}>غائب</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.statusBtn, status === 'excused' && styles.excusedBtn]}
                        onPress={() => setAttendance(prev => ({ ...prev, [student.id]: 'excused' }))}
                    >
                        <Ionicons
                            name={status === 'excused' ? "document-text" : "document-text-outline"}
                            size={20}
                            color={status === 'excused' ? '#fff' : '#f59e0b'}
                        />
                        <Text style={[styles.statusText, status === 'excused' && styles.statusTextActive]}>عذر</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    const filteredStudents = students.filter(student =>
        student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.university_id?.toString().includes(searchQuery)
    );

    return (
        <View style={styles.attendanceContainer}>
            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                stickyHeaderIndices={[1]}
            >
                <View style={[styles.pinPageHeader, { paddingHorizontal: 20 }]}>
                    <View style={styles.headerIconContainer}>
                        <Ionicons name="people" size={24} color="#4f46e5" />
                    </View>
                    <View style={styles.headerTextContainer}>
                        <Text style={styles.pinPageTitle}>الطلاب</Text>
                        <Text style={styles.pinPageSubtitle}>قائمة جميع الطلاب المسجلين</Text>
                    </View>
                </View>

                <View style={styles.configSection}>
                    <View style={styles.configRow}>
                        <View style={styles.configItem}>
                            <Text style={styles.configLabel}>النوع:</Text>
                            <View style={styles.sessionTypeContainer}>
                                <TouchableOpacity
                                    style={[styles.typeOption, sessionType === 'lecture' && styles.typeOptionActive]}
                                    onPress={() => setSessionType('lecture')}
                                >
                                    <Text style={[styles.typeText, sessionType === 'lecture' && styles.typeTextActive]}>محاضرة</Text>
                                </TouchableOpacity>

                                {course.structure === 'lecture_lab' ? (
                                    <TouchableOpacity
                                        style={[styles.typeOption, sessionType === 'lab' && styles.typeOptionActive]}
                                        onPress={() => setSessionType('lab')}
                                    >
                                        <Text style={[styles.typeText, sessionType === 'lab' && styles.typeTextActive]}>معمل</Text>
                                    </TouchableOpacity>
                                ) : (
                                    <TouchableOpacity
                                        style={[styles.typeOption, sessionType === 'section' && styles.typeOptionActive]}
                                        onPress={() => setSessionType('section')}
                                    >
                                        <Text style={[styles.typeText, sessionType === 'section' && styles.typeTextActive]}>سكشن</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>

                        <View style={styles.configItem}>
                            <Text style={styles.configLabel}>الأسبوع:</Text>
                            <View style={styles.counterContainer}>
                                <TouchableOpacity
                                    style={styles.counterBtn}
                                    onPress={() => setWeek(prev => Math.min(prev + 1, 15))}
                                >
                                    <Ionicons name="add" size={20} color="#4f46e5" />
                                </TouchableOpacity>

                                <Text style={styles.counterValue}>{week}</Text>

                                <TouchableOpacity
                                    style={styles.counterBtn}
                                    onPress={() => setWeek(prev => Math.max(prev - 1, 1))}
                                >
                                    <Ionicons name="remove" size={20} color="#4f46e5" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>

                    <View style={styles.statsRow}>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>
                                {students.filter(s => attendance[s.id] === 'present').length}
                            </Text>
                            <Text style={styles.statLabel}>حاضر</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>
                                {students.filter(s => attendance[s.id] === 'absent').length}
                            </Text>
                            <Text style={styles.statLabel}>غائب</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{students.length}</Text>
                            <Text style={styles.statLabel}>الإجمالي</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.studentsSection}>
                    <View style={styles.searchContainer}>
                        <Ionicons name="search" size={20} color="#94a3b8" style={styles.searchIcon} />
                        <TextInput writingDirection="rtl"
                            style={styles.searchInput}
                            placeholder="بحث باسم الطالب أو الرقم الجامعي..."
                            placeholderTextColor="#94a3b8"
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            textAlign="right"
                        />
                    </View>

                    {loading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color="#4f46e5" />
                        </View>
                    ) : filteredStudents.length === 0 ? (
                        <View style={styles.emptyState}>
                            <Ionicons name="people-outline" size={64} color="#cbd5e1" />
                            <Text style={styles.emptyText}>
                                {students.length === 0 ? "لا يوجد طلاب مسجلين" : "لا توجد نتائج للبحث"}
                            </Text>
                        </View>
                    ) : (
                        <FlatList
                            data={filteredStudents}
                            keyExtractor={(item) => item.id}
                            renderItem={renderStudentRow}
                            scrollEnabled={false}
                        />
                    )}
                </View>
            </ScrollView>

            {students.length > 0 && (
                <View style={styles.saveButtonContainer}>
                    <TouchableOpacity
                        style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                        onPress={handleSaveAttendance}
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <>
                                <Ionicons name="save" size={20} color="#fff" />
                                <Text style={styles.saveButtonText}>حفظ الحضور</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );

}

// Custom Alert Component
// Custom Alert Component
const CustomAlert = ({ visible, type, title, message, onClose }) => {
    const scaleValue = React.useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        if (visible) {
            Animated.spring(scaleValue, {
                toValue: 1,
                useNativeDriver: true,
                damping: 15,
                stiffness: 150
            }).start();

            // Auto-hide for success messages
            if (type === 'success') {
                const timer = setTimeout(() => {
                    onClose();
                }, 2500); // Increased duration slightly for better readability
                return () => clearTimeout(timer);
            }
        } else {
            scaleValue.setValue(0);
        }
    }, [visible, type, onClose]);

    const isSuccess = type === 'success';
    const iconName = isSuccess ? 'checkmark' : 'alert'; // Simplified icons
    const iconColor = isSuccess ? '#fff' : '#ef4444';
    const iconBg = isSuccess ? '#10b981' : '#fee2e2';

    return (
        <Modal transparent visible={visible} animationType="fade">
            <View style={styles.modalOverlay}>
                <Animated.View style={[styles.modalContent, { transform: [{ scale: scaleValue }], paddingBottom: 32 }]}>

                    {/* Floating Icon with Shadow */}
                    <View style={{
                        marginBottom: 20,
                        shadowColor: isSuccess ? '#10b981' : '#ef4444',
                        shadowOffset: { width: 0, height: 8 },
                        shadowOpacity: 0.3,
                        shadowRadius: 12,
                        elevation: 8
                    }}>
                        <View style={[styles.iconContainer, {
                            backgroundColor: isSuccess ? '#10b981' : '#fee2e2',
                            width: 72, height: 72, borderRadius: 36,
                            borderWidth: isSuccess ? 4 : 0,
                            borderColor: '#d1fae5'
                        }]}>
                            <Ionicons name={isSuccess ? "checkmark" : "warning"} size={36} color={isSuccess ? "#fff" : "#ef4444"} />
                        </View>
                    </View>

                    <Text style={styles.modalTitle}>{title}</Text>
                    <Text style={styles.modalMessage}>{message}</Text>

                    {!isSuccess && (
                        <TouchableOpacity
                            style={[
                                styles.modalBtn,
                                styles.confirmBtnDestructive,
                                { width: '100%', marginTop: 8 }
                            ]}
                            onPress={onClose}
                        >
                            <Text style={styles.confirmBtnText}>حسناً</Text>
                        </TouchableOpacity>
                    )}
                </Animated.View>
            </View>
        </Modal>
    );
};

// Create PIN Content
function CreatePINContent({ course }) {
    const [pinData, setPinData] = useState({
        lecture: { pin: null, loading: false, timer: 0 },
        section: { pin: null, loading: false, timer: 0 }
    });

    React.useEffect(() => {
        const interval = setInterval(() => {
            setPinData(prev => {
                const newState = { ...prev };
                let changed = false;
                ['lecture', 'section'].forEach(type => {
                    if (newState[type].timer > 0) {
                        newState[type] = { ...newState[type], timer: newState[type].timer - 1 };
                        if (newState[type].timer === 0) {
                            newState[type].pin = null;
                        }
                        changed = true;
                    }
                });
                return changed ? newState : prev;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    // Alert State
    const [alertConfig, setAlertConfig] = useState({
        visible: false,
        type: 'success',
        title: '',
        message: ''
    });

    const showAlert = (type, title, message) => {
        setAlertConfig({ visible: true, type, title, message });
    };

    const hideAlert = useCallback(() => {
        setAlertConfig(prev => ({ ...prev, visible: false }));
    }, []);

    const generatePIN = async (type) => {
        setPinData(prev => ({ ...prev, [type]: { ...prev[type], loading: true } }));
        try {
            const newPin = Math.floor(1000 + Math.random() * 9000).toString();

            // Save to Supabase
            const { error } = await supabase
                .from('session_pins')
                .upsert({
                    course_id: course.id,
                    pin: newPin
                });

            if (error) throw error;

            setPinData(prev => ({
                ...prev,
                [type]: { pin: newPin, loading: false, timer: 60 }
            }));

            showAlert('success', 'تم بنجاح', `تم إنشاء رمز ${type === 'lecture' ? 'المحاضرة' : 'السكشن'} بنجاح`);

        } catch (error) {
            console.error(error);
            setPinData(prev => ({ ...prev, [type]: { ...prev[type], loading: false } }));
            showAlert('error', 'خطأ', 'حدث خطأ أثناء إنشاء الرمز');
        }
    };

    const handleCopyLink = async (pin, type) => {
        const link = `evamatrix.app/${course.code}/${type}/${pin}`;
        await Clipboard.setStringAsync(link);
        showAlert('success', 'تم النسخ', 'تم نسخ رابط الحضور بنجاح');
    };

    const renderPinCard = (type, title, subtitle, icon, color) => (
        <View style={[styles.pinCard, { borderColor: color }]}>
            <View style={styles.pinCardHeader}>
                <View style={[styles.pinIconCircle, { backgroundColor: `${color}10` }]}>
                    <Ionicons name={icon} size={24} color={color} />
                </View>
                <View style={styles.pinCardTitleSection}>
                    <Text style={styles.pinCardTitle}>{title}</Text>
                    <Text style={styles.pinCardSubtitle}>{subtitle}</Text>
                </View>
            </View>

            <TouchableOpacity
                style={[styles.generatePinButton, { backgroundColor: color }]}
                onPress={() => generatePIN(type)}
                disabled={pinData[type].loading || (pinData[type].pin && pinData[type].timer > 0)}
            >
                {pinData[type].loading ? (
                    <ActivityIndicator color="#fff" />
                ) : pinData[type].pin && pinData[type].timer > 0 ? (
                    <Text style={styles.pinDisplayValue}>{pinData[type].pin}</Text>
                ) : (
                    <>
                        <Ionicons name="refresh" size={20} color="#fff" />
                        <Text style={styles.generatePinText}>إنشاء PIN</Text>
                    </>
                )}
            </TouchableOpacity>

            {pinData[type].pin && pinData[type].timer > 0 && (
                <View style={styles.timerContainer}>
                    <View style={styles.progressBarBg}>
                        <View
                            style={[
                                styles.progressBarFill,
                                {
                                    width: `${(pinData[type].timer / 60) * 100}%`,
                                    backgroundColor: color
                                }
                            ]}
                        />
                    </View>
                    <Text style={[styles.timerText, { color }]}>
                        متبقي {pinData[type].timer} ثانية
                    </Text>
                </View>
            )}

            <View style={[styles.smartLinkBox, { backgroundColor: '#f8fafc' }]}>
                <View style={styles.smartLinkHeader}>
                    <Text style={styles.smartLinkTitle}>الرابط الذكي</Text>
                </View>
                <View style={styles.linkRow}>
                    <Text style={styles.linkText} numberOfLines={1}>
                        evamatrix.app/{course.code}/{type}
                    </Text>
                    <TouchableOpacity
                        style={styles.copyLinkButton}
                        onPress={() => pinData[type].pin ? handleCopyLink(pinData[type].pin, type) : showAlert('error', 'تنبيه', 'يجب توليد الرمز أولاً')}
                    >
                        <Ionicons name="copy-outline" size={16} color={color} />
                        <Text style={[styles.copyText, { color }]}>نسخ</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    return (
        <ScrollView style={styles.pinTabContainer} contentContainerStyle={styles.pinTabContent}>
            <View style={styles.pinPageHeader}>
                <View style={styles.headerIconContainer}>
                    <Ionicons name="qr-code" size={24} color="#4f46e5" />
                </View>
                <View style={styles.headerTextContainer}>
                    <Text style={styles.pinPageTitle}>إنشاء رمز الحضور</Text>
                    <Text style={styles.pinPageSubtitle}>
                        قم بتوليد رمز PIN أو QR Code للطلاب لتسجيل الحضور تلقائياً
                    </Text>
                </View>
            </View>

            <View style={styles.cardsStack}>
                {renderPinCard('lecture', 'رمز المحاضرة', 'للمحاضرات النظرية', 'school', '#8b5cf6')}
                {renderPinCard('section', 'رمز السكشن', 'للدروس العملية والسكاشن', 'beaker', '#10b981')}
            </View>

            <CustomAlert
                visible={alertConfig.visible}
                type={alertConfig.type}
                title={alertConfig.title}
                message={alertConfig.message}
                onClose={hideAlert}
            />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },

    // Header
    header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 },
    headerTitle: { fontSize: 24, fontFamily: 'Tajawal_700Bold', color: '#1e293b' },
    headerSubtitle: { fontSize: 14, fontFamily: 'Tajawal_400Regular', color: '#64748b', marginTop: 4 },

    listContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },

    // Course Card
    courseCard: { marginBottom: 16 },
    cardGradient: { borderRadius: 20, padding: 2 },
    cardInner: { backgroundColor: '#fff', borderRadius: 18, padding: 16 },

    cardTopRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 16 },
    cardActions: { flexDirection: 'row', gap: 8 },
    iconButton: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        elevation: 1,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 4
    },

    cardTopInfo: { flexDirection: 'row-reverse', gap: 8, alignItems: 'center' },
    studentCountBadge: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4,
        backgroundColor: '#eef2ff',
        borderRadius: 8
    },
    studentCountText: { fontSize: 13, fontFamily: 'Tajawal_700Bold', color: '#6366f1' },
    courseCodeBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        backgroundColor: '#f1f5f9',
        borderRadius: 8
    },
    courseCodeText: { fontSize: 12, fontFamily: 'Tajawal_700Bold', color: '#475569' },

    cardMainContent: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-end' },
    cardCenterContent: { flex: 1, marginLeft: 12 },
    departmentBadge: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8
    },
    statusDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#10b981'
    },
    departmentText: { fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#64748b' },
    cardCourseName: { fontSize: 18, fontFamily: 'Tajawal_700Bold', color: '#6366f1', lineHeight: 26, textAlign: 'right' },

    cardIconCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 4,
        shadowColor: '#6366f1',
        shadowOpacity: 0.3,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 }
    },

    // Course Detail Header
    courseDetailHeader: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 12,
        gap: 12
    },
    courseDetailInfo: { flex: 1, alignItems: 'flex-end' },
    courseDetailTitle: { fontSize: 18, fontFamily: 'Tajawal_700Bold', color: '#1e293b', textAlign: 'right' },
    courseDetailSubtitle: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', marginTop: 2, textAlign: 'right' },
    backButton: {},

    // Tabs
    // Tabs - Modern Segmented Style
    tabsContainer: {
        flexDirection: 'row-reverse',
        backgroundColor: '#f1f5f9',
        borderRadius: 16,
        padding: 4,
        gap: 6,
        marginHorizontal: 20,
        marginBottom: 16
    },
    tabButton: {
        flex: 1,
        flexDirection: 'row-reverse',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 10,
        borderRadius: 12,
    },
    tabButtonActive: {
        backgroundColor: '#4f46e5',
        shadowColor: '#4f46e5',
        shadowOpacity: 0.3,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4
    },
    tabButtonText: {
        fontSize: 14,
        fontFamily: 'Tajawal_700Bold',
        color: '#64748b'
    },
    tabButtonTextActive: { color: '#ffffff' },

    // Attendance Screen
    attendanceContainer: { flex: 1 },
    scrollView: { flex: 1 },
    scrollContent: { paddingBottom: 80 },

    configSection: {
        backgroundColor: '#fff',
        padding: 20,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 4,
        marginBottom: 16
    },
    configRow: {
        flexDirection: 'row-reverse',
        gap: 16,
        marginBottom: 20
    },
    configItem: { flex: 1 },
    configLabel: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#475569', marginBottom: 8, textAlign: 'right' },
    pickerWrapper: {
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        overflow: 'hidden'
    },
    picker: { height: 50 },

    counterContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        padding: 4,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        height: 50
    },
    counterBtn: {
        width: 36,
        height: 40,
        backgroundColor: '#fff',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1
    },
    counterValue: {
        fontSize: 16,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b'
    },

    // Session Type Tabs
    sessionTypeContainer: {
        flexDirection: 'row-reverse',
        backgroundColor: '#f1f5f9',
        borderRadius: 12,
        padding: 4,
        height: 50
    },
    typeOption: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 10
    },
    typeOptionActive: {
        backgroundColor: '#fff',
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2
    },
    typeText: {
        fontSize: 13,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b'
    },
    typeTextActive: {
        color: '#4f46e5',
        fontFamily: 'Tajawal_700Bold'
    },

    statsRow: {
        flexDirection: 'row-reverse',
        justifyContent: 'space-between',
        backgroundColor: '#f8fafc',
        borderRadius: 16,
        padding: 16
    },
    statBox: { alignItems: 'center', flex: 1 },
    statValue: { fontSize: 20, fontFamily: 'Tajawal_700Bold', color: '#1e293b', marginBottom: 4 },
    statLabel: { fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#64748b' },

    searchContainer: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 12,
        paddingHorizontal: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        height: 48
    },
    searchIcon: { marginLeft: 8 },
    searchInput: {
        flex: 1,
        fontFamily: 'Tajawal_500Medium',
        fontSize: 14,
        color: '#1e293b',
        textAlign: 'right'
    },

    studentsSection: { paddingHorizontal: 20 },
    studentRow: {
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
        borderWidth: 1,
        borderColor: 'transparent' // Default border
    },
    studentHeader: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        marginBottom: 16
    },
    studentAvatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: '#eff6ff',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 12
    },
    avatarText: {
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        color: '#3b82f6'
    },
    studentInfo: { flex: 1 },
    studentName: { fontSize: 16, fontFamily: 'Tajawal_700Bold', color: '#1e293b', marginBottom: 2, textAlign: 'right' },
    studentId: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'right' },

    statusButtons: { flexDirection: 'row-reverse', gap: 8 },
    statusBtn: {
        flex: 1,
        flexDirection: 'row-reverse',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#e2e8f0'
    },
    presentBtn: { backgroundColor: '#10b981', borderColor: '#10b981' },
    absentBtn: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
    excusedBtn: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
    statusText: { fontSize: 13, fontFamily: 'Tajawal_700Bold', color: '#64748b' },
    statusTextActive: { color: '#fff' },

    saveButtonContainer: {
        position: 'absolute',
        bottom: 20,
        left: 20,
        right: 20
    },
    saveButton: {
        backgroundColor: '#4f46e5',
        borderRadius: 16,
        paddingVertical: 16,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        shadowColor: '#4f46e5',
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 6
    },
    saveButtonDisabled: { opacity: 0.7 },
    saveButtonText: { fontSize: 16, fontFamily: 'Tajawal_700Bold', color: '#fff' },

    // Empty States
    loadingContainer: { padding: 40, alignItems: 'center' },
    emptyState: { alignItems: 'center', padding: 40 },
    emptyText: { marginTop: 12, fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#94a3b8' },

    // PIN Tab Screen
    pinTabContainer: { flex: 1 },
    pinTabContent: { padding: 20 },
    pinPageHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 32,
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
    cardsStack: { gap: 20 },
    pinCard: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 20,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 12,
        elevation: 3
    },
    pinCardHeader: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        gap: 12,
        marginBottom: 20
    },
    pinIconCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center'
    },
    pinCardTitleSection: { flex: 1 },
    pinCardTitle: {
        fontSize: 16,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        textAlign: 'right',
        marginBottom: 2
    },
    pinCardSubtitle: {
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
        color: '#94a3b8',
        textAlign: 'right'
    },
    generatePinButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 54,
        borderRadius: 16,
        marginBottom: 16
    },
    generatePinText: {
        fontSize: 16,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff'
    },
    pinDisplayValue: {
        fontSize: 28,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff',
        letterSpacing: 4
    },
    timerContainer: {
        alignItems: 'center',
        marginBottom: 16
    },
    progressBarBg: {
        width: '100%',
        height: 6,
        backgroundColor: '#f1f5f9',
        borderRadius: 3,
        marginBottom: 8,
        overflow: 'hidden'
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3
    },
    timerText: {
        fontSize: 13,
        fontFamily: 'Tajawal_700Bold'
    },
    smartLinkBox: {
        borderRadius: 16,
        padding: 12,
        borderWidth: 1,
        borderColor: '#f1f5f9'
    },
    smartLinkHeader: { marginBottom: 8 },
    smartLinkTitle: {
        fontSize: 11,
        fontFamily: 'Tajawal_700Bold',
        color: '#64748b',
        textTransform: 'uppercase',
        textAlign: 'right'
    },
    linkRow: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 4,
        paddingRight: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0'
    },
    linkText: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Tajawal_500Medium',
        color: '#475569',
        textAlign: 'right',
        marginRight: 8
    },
    copyLinkButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: '#f8fafc',
        borderRadius: 8
    },
    copyText: {
        fontSize: 12,
        fontFamily: 'Tajawal_700Bold'
    },

    // Custom Modal Styles
    container: {
        flex: 1,
        backgroundColor: '#f8fafc',
        paddingTop: Constants.statusBarHeight + 20
    },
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
    iconError: { backgroundColor: '#fee2e2' },
    iconWarning: { backgroundColor: '#fef3c7' },
    iconSuccess: { backgroundColor: '#d1fae5' },
    iconInfo: { backgroundColor: '#eef2ff' },

    modalTitle: { fontSize: 20, fontFamily: 'Tajawal_700Bold', color: '#1e293b', marginBottom: 12, textAlign: 'center' },
    modalMessage: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'center', lineHeight: 22, marginBottom: 24 },

    modalActions: { flexDirection: 'row', gap: 12, width: '100%' },
    modalBtn: { flex: 1, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    cancelBtn: { backgroundColor: '#f1f5f9' },
    confirmBtn: { backgroundColor: '#4f46e5' },
    confirmBtnDestructive: { backgroundColor: '#ef4444' },

    cancelBtnText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#64748b' },
    confirmBtnText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#fff' }
});
