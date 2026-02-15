import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const RecordItem = ({ record }) => {
    const isPresent = record.status === 'present';
    return (
        <View style={styles.recordItem}>
            <View style={[styles.statusIndicator, { backgroundColor: isPresent ? '#10b981' : '#ef4444' }]} />
            <View style={styles.recordInfo}>
                <Text style={styles.recordDate}>{record.date}</Text>
                <Text style={styles.recordType}>
                    {record.type === 'lecture' ? 'محاضرة' : record.type === 'section' ? 'سكشن' : 'معمل'}
                </Text>
            </View>
            <View style={[styles.statusBadge, isPresent ? styles.presentBadge : styles.absentBadge]}>
                <Text style={[styles.statusText, isPresent ? styles.presentText : styles.absentText]}>
                    {isPresent ? 'حاضر' : 'غائب'}
                </Text>
            </View>
        </View>
    );
};

export default function StudentReportScreen({ route, navigation }) {
    const { student } = route.params;
    const records = student.attendance_records || [];

    const presentCount = records.filter(r => r.status === 'present').length;
    const absentCount = records.filter(r => r.status === 'absent').length;
    const total = records.length;
    const rate = total > 0 ? Math.round((presentCount / total) * 100) : 0;

    const getRateColor = (r) => r >= 75 ? '#10b981' : r >= 50 ? '#f59e0b' : '#ef4444';
    const rateColor = getRateColor(rate);

    return (
        <View style={styles.container}>
            {/* Header */}
            <LinearGradient
                colors={['#4f46e5', '#3b82f6']}
                style={styles.header}
            >
                <View style={styles.headerTop}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                        <Ionicons name="arrow-forward" size={24} color="#fff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>تقرير الطالب</Text>
                    <View style={{ width: 40 }} />
                </View>

                <View style={styles.profileSection}>
                    <View style={styles.avatarContainer}>
                        <View style={styles.avatar}>
                            <Ionicons name="person" size={40} color="#4f46e5" />
                        </View>
                        <View style={[styles.statusDot, { backgroundColor: rateColor }]} />
                    </View>
                    <Text style={styles.studentName}>{student.name}</Text>
                    <Text style={styles.studentId}>{student.university_id}</Text>
                </View>
            </LinearGradient>

            <View style={styles.contentContainer}>
                {/* Stats Cards */}
                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <Text style={styles.statValue}>{presentCount}</Text>
                        <Text style={styles.statLabel}>حضور</Text>
                        <View style={[styles.statBar, { backgroundColor: '#10b981' }]} />
                    </View>
                    <View style={styles.statCard}>
                        <Text style={styles.statValue}>{absentCount}</Text>
                        <Text style={styles.statLabel}>غياب</Text>
                        <View style={[styles.statBar, { backgroundColor: '#ef4444' }]} />
                    </View>
                    <View style={styles.statCard}>
                        <Text style={[styles.statValue, { color: rateColor }]}>%{rate}</Text>
                        <Text style={styles.statLabel}>النسبة</Text>
                        <View style={[styles.statBar, { backgroundColor: rateColor }]} />
                    </View>
                </View>

                {/* Records List */}
                <Text style={styles.sectionTitle}>سجل الحضور</Text>

                {records.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Ionicons name="document-text-outline" size={48} color="#cbd5e1" />
                        <Text style={styles.emptyText}>لا توجد سجلات حضور</Text>
                    </View>
                ) : (
                    <FlatList
                        data={records.sort((a, b) => new Date(b.date) - new Date(a.date))}
                        keyExtractor={(item) => item.id || Math.random().toString()}
                        renderItem={({ item }) => <RecordItem record={item} />}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                    />
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: {
        paddingTop: 60,
        paddingBottom: 30,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20
    },
    backButton: {
        width: 40,
        height: 40,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center'
    },
    headerTitle: {
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff'
    },
    profileSection: {
        alignItems: 'center'
    },
    avatarContainer: {
        position: 'relative',
        marginBottom: 12
    },
    avatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center'
    },
    statusDot: {
        position: 'absolute',
        bottom: 4,
        right: 4,
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 3,
        borderColor: '#4f46e5'
    },
    studentName: {
        fontSize: 20,
        fontFamily: 'Tajawal_700Bold',
        color: '#fff',
        marginBottom: 4,
        textAlign: 'center'
    },
    studentId: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#e0e7ff'
    },

    contentContainer: {
        flex: 1,
        paddingHorizontal: 20,
        marginTop: -20
    },
    statsRow: {
        flexDirection: 'row-reverse',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 20,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 4,
        marginBottom: 24
    },
    statCard: {
        alignItems: 'center',
        flex: 1
    },
    statValue: {
        fontSize: 20,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 4
    },
    statLabel: {
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        marginBottom: 8
    },
    statBar: {
        width: 40,
        height: 4,
        borderRadius: 2
    },

    sectionTitle: {
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 16,
        textAlign: 'right'
    },
    listContent: {
        paddingBottom: 20
    },
    recordItem: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#f1f5f9'
    },
    statusIndicator: {
        width: 4,
        height: 32,
        borderRadius: 2,
        marginLeft: 16
    },
    recordInfo: {
        flex: 1
    },
    recordDate: {
        fontSize: 14,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        marginBottom: 4,
        textAlign: 'right'
    },
    recordType: {
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        textAlign: 'right'
    },
    statusBadge: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        marginLeft: 8
    },
    presentBadge: { backgroundColor: '#d1fae5' },
    absentBadge: { backgroundColor: '#fee2e2' },
    statusText: { fontSize: 12, fontFamily: 'Tajawal_700Bold' },
    presentText: { color: '#10b981' },
    absentText: { color: '#ef4444' },

    emptyState: { alignItems: 'center', padding: 40 },
    emptyText: { marginTop: 12, fontFamily: 'Tajawal_500Medium', color: '#94a3b8' }
});
