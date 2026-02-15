import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { pb } from '../../lib/pocketbase';
import {
    AlertTriangle, Calendar, TrendingUp, TrendingDown,
    Clock, Users, BookOpen, CheckCircle, XCircle,
    Activity, ArrowRight, Phone, Bell, Loader2
} from 'lucide-react';
import InvitationsNotification from '../../components/InvitationsNotification';
import NotificationCard from '../../components/NotificationCard';
import { Toast } from '../../components/ui/Toast';
import { fetchActiveNotifications, markNotificationAsRead, snoozeNotification } from '../../lib/api/notifications';
import { saveToCache, loadFromCache } from '../../utils/cache';
import { useData } from '../../contexts/DataContext';

// Helper function to get dates
const getToday = () => new Date().toISOString().split('T')[0];
const getWeekStart = () => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff)).toISOString().split('T')[0];
};
const getLastWeekStart = () => {
    const d = new Date(getWeekStart());
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
};

const CriticalAlert = ({ type, title, message, count, action }) => {
    const colors = {
        danger: 'bg-red-50 border-red-200 text-red-800',
        warning: 'bg-yellow-50 border-yellow-200 text-yellow-800'
    };

    const icons = {
        danger: <AlertTriangle className="text-red-500" size={24} />,
        warning: <AlertTriangle className="text-yellow-500" size={24} />
    };

    return (
        <div className={`flex items-start gap-4 p-4 rounded-lg border-2 ${colors[type]}`}>
            {icons[type]}
            <div className="flex-1">
                <h4 className="font-bold text-sm mb-1">{title}</h4>
                <p className="text-sm opacity-90">{message}</p>
                {count > 0 && (
                    <span className="inline-block mt-2 px-2 py-1 bg-white/50 rounded text-xs font-bold">
                        {count} {type === 'danger' ? 'حالة حرجة' : 'حالة تحتاج متابعة'}
                    </span>
                )}
            </div>
            {action && (
                <button className="text-xs font-semibold hover:underline whitespace-nowrap">
                    {action} →
                </button>
            )}
        </div>
    );
};

const SummaryCard = ({ title, value, subtext, icon: Icon, color, trend }) => (
    <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div className="flex items-start justify-between mb-2">
            <div className={`p-2 rounded-lg ${color}`}>
                <Icon className="w-5 h-5 text-white" />
            </div>
            {trend && (
                <div className={`flex items-center gap-1 text-xs font-semibold ${trend.direction === 'up' ? 'text-green-600' :
                    trend.direction === 'down' ? 'text-red-600' : 'text-slate-500'
                    }`}>
                    {trend.direction === 'up' ? <TrendingUp size={14} /> :
                        trend.direction === 'down' ? <TrendingDown size={14} /> : null}
                    <span>{trend.text}</span>
                </div>
            )}
        </div>
        <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
        <p className="text-xs text-slate-500 mt-1">{title}</p>
        {subtext && <p className="text-xs text-slate-400 mt-1">{subtext}</p>}
    </div>
);

const RecentSessionRow = ({ session, index }) => (
    <div className="flex items-center gap-4 p-3 hover:bg-slate-50 rounded-lg transition-colors">
        <div className="flex-shrink-0 w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
            <span className="text-xs font-bold text-indigo-600">{index + 1}</span>
        </div>
        <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-sm text-slate-800 truncate">{session.course_name}</h4>
            <p className="text-xs text-slate-500">{session.session_type} • محاضرة {session.session_number}</p>
        </div>
        <div className="text-right flex-shrink-0">
            <div className={`text-sm font-bold ${session.attendance_rate >= 80 ? 'text-green-600' :
                session.attendance_rate >= 60 ? 'text-yellow-600' : 'text-red-600'
                }`}>
                {session.attendance_rate}%
            </div>
            <p className="text-xs text-slate-400">{session.date}</p>
        </div>
    </div>
);

const AtRiskStudentRow = ({ student, index }) => {
    const severity = student.consecutive_absences >= 3 ? 'danger' : 'warning';

    return (
        <div className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg">
            <div className={`flex-shrink-0 w-2 h-12 rounded-full ${severity === 'danger' ? 'bg-red-500' : 'bg-yellow-500'
                }`}></div>
            <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-sm text-slate-800">{student.full_name}</h4>
                <p className="text-xs text-slate-500">{student.university_id} • {student.course_name}</p>
            </div>
            <div className="text-right flex-shrink-0">
                <span className={`text-xs font-bold ${severity === 'danger' ? 'text-red-600' : 'text-yellow-600'
                    }`}>
                    {student.consecutive_absences >= 2
                        ? `${student.consecutive_absences} متتالي`
                        : `${student.total_absences} غياب`
                    }
                </span>
                <p className="text-xs text-slate-400">{student.absence_rate}% غياب</p>
            </div>
            <span className="flex-shrink-0 text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-100">
                برجاء التواصل معهم
            </span>
        </div>
    );
};

const CoursePerformanceCard = ({ course }) => {
    const navigate = useNavigate();
    const rate = course.attendance_rate;
    const atRisk = course.students_at_risk || 0;

    return (
        <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-2">
                <div className="flex-1 pr-2">
                    <h4 className="font-bold text-slate-800 mb-1 leading-tight">{course.name}</h4>
                    <p className="text-[10px] text-slate-500">{course.code}</p>
                </div>
                <div className="relative w-12 h-12 flex-shrink-0">
                    <svg className="transform -rotate-90 w-12 h-12" viewBox="0 0 64 64">
                        <circle cx="32" cy="32" r="28" stroke="#e2e8f0" strokeWidth="5" fill="none" />
                        <circle
                            cx="32" cy="32" r="28"
                            stroke={rate >= 80 ? '#10b981' : rate >= 60 ? '#f59e0b' : '#ef4444'}
                            strokeWidth="5"
                            fill="none"
                            strokeDasharray={`${(rate / 100) * 175.93} 175.93`}
                            strokeLinecap="round"
                        />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`text-xs font-bold ${rate >= 80 ? 'text-green-600' : rate >= 60 ? 'text-yellow-600' : 'text-red-600'
                            }`}>
                            {rate}%
                        </span>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                    <span className="text-slate-500">الطلاب</span>
                    <p className="font-bold text-slate-800">{course.total_students}</p>
                </div>

                {/* Dynamic Session Counts - Granular & Non-Duplicated */}
                <div>
                    <span className="text-slate-500">المحاضرات</span>
                    <p className="font-bold text-slate-800">{course.stats?.lectures || 0}</p>
                </div>

                {(course.structure ? course.structure.includes('section') : course.stats?.sections > 0) && (
                    <div>
                        <span className="text-slate-500">السكاشن</span>
                        <p className="font-bold text-slate-800">{course.stats?.sections || 0}</p>
                    </div>
                )}

                {(course.structure ? course.structure.includes('lab') : course.stats?.labs > 0) && (
                    <div>
                        <span className="text-slate-500">المعامل</span>
                        <p className="font-bold text-slate-800">{course.stats?.labs || 0}</p>
                    </div>
                )}
            </div>

            {atRisk > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-yellow-700">
                        <AlertTriangle size={14} />
                        <span className="font-semibold">{atRisk} طالب في خطر</span>
                    </div>
                </div>
            )}

            <div className="mt-3 pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-400 mb-3">
                    آخر جلسة: {course.last_session || 'لا يوجد'}
                </p>
                <div className="flex gap-2">
                    <button
                        onClick={() => {
                            navigate(`/attendance?courseId=${course.id}&tab=attendance`);
                        }}
                        className="flex-1 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-colors flex items-center justify-center gap-1"
                    >
                        <Clock size={14} />
                        تسجيل حضور
                    </button>
                    <button
                        onClick={() => {
                            navigate(`/attendance?courseId=${course.id}&tab=reports`);
                        }}
                        className="flex-1 py-1.5 bg-slate-50 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-100 transition-colors flex items-center justify-center gap-1"
                    >
                        <Activity size={14} />
                        تقارير
                    </button>
                </div>
            </div>
        </div>
    );
};

const WeeklyTrendChart = ({ data }) => {
    if (!data || data.length === 0) return null;

    const maxRate = Math.max(...data.map(d => d.rate), 100);

    return (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 mb-4">اتجاه الحضور - آخر 7 أيام</h3>
            <div className="h-48 flex items-end gap-2">
                {data.map((day, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                        <div className="w-full bg-slate-100 rounded-t relative" style={{ height: '160px' }}>
                            <div
                                className={`absolute bottom-0 w-full rounded-t transition-all ${day.rate >= 80 ? 'bg-green-500' :
                                    day.rate >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                style={{ height: `${(day.rate / maxRate) * 100}%` }}
                            >
                                <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold text-slate-700">
                                    {day.rate}%
                                </span>
                            </div>
                        </div>
                        <span className="text-xs text-slate-500">{day.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const Overview = () => {
    // Use ref to track if data was already loaded (prevents reload on navigation)
    const dataLoadedRef = useRef(false);
    const { courses: globalCourses } = useData();

    const [state, setState] = useState({
        loading: true,
        criticalAlerts: [],
        todaySummary: { sessions: 0, attendance: 0, lastSession: null },
        weekSummary: { sessions: 0, attendance: 0, trend: null },
        recentSessions: [],
        atRiskStudents: [],
        courses: [],
        weeklyTrend: []
    });
    const [fetching, setFetching] = useState(false);

    // Notifications State
    const [notifications, setNotifications] = useState([]);
    const [loadingNotifications, setLoadingNotifications] = useState(true);
    const [readingNotificationId, setReadingNotificationId] = useState(null);
    const [toast, setToast] = useState(null);

    // Toast helper
    const showToast = (message, type = 'info') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    useEffect(() => {
        // Skip if already loaded (prevents reload on navigation back)
        if (dataLoadedRef.current && !state.loading) {
            return;
        }

        fetchDashboardData();
        loadNotifications();
        dataLoadedRef.current = true;
    }, []);

    const loadNotifications = async () => {
        try {
            const data = await fetchActiveNotifications();
            setNotifications(data);
        } catch (error) {
            console.error('Failed to load notifications:', error);
        } finally {
            setLoadingNotifications(false);
        }
    };

    const handleDismiss = async (id) => {
        showToast("سوف يتم تذكيرك لاحقا", "info");
        try {
            await snoozeNotification(id, 2); // Snooze for 2 days
            setNotifications(prev => prev.filter(n => n.id !== id));
        } catch (error) {
            console.error('Failed to snooze notification:', error);
        }
    };

    const handleMarkAsRead = async (id) => {
        setReadingNotificationId(id);
        try {
            await markNotificationAsRead(id);
            setNotifications(prev => prev.filter(n => n.id !== id));
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
            // alert('فشل تحديث حالة الإشعار');
        } finally {
            setReadingNotificationId(null);
        }
    };

    const fetchDashboardData = async () => {
        try {
            const user = pb.authStore.record;
            if (!user) return;

            const impersonatedUserStr = localStorage.getItem('impersonatedUser');
            let targetUserId = user.id;
            if (impersonatedUserStr) {
                try {
                    const impersonatedUser = JSON.parse(impersonatedUserStr);
                    targetUserId = impersonatedUser.id;
                } catch (e) {
                    console.error('Invalid impersonation data', e);
                }
            }

            const cacheKey = `dashboard_overview_${targetUserId}`;

            // 1. Try Cache
            const cached = loadFromCache(cacheKey);
            if (cached) {
                setState({ ...cached, loading: false });
                setFetching(true); // background update
            }

            // Fetch all courses for this user
            const courses = await pb.collection('courses').getFullList({
                filter: `user_id = "${targetUserId}"`,
                sort: '-created'
            });

            // Fetch enrollments and attendance records for each course
            await Promise.all(courses.map(async (course) => {
                // Fetch enrollments with student expansion
                const enrollments = await pb.collection('enrollments').getFullList({
                    filter: `course_id = "${course.id}"`,
                    expand: 'student_id'
                });
                course.enrollments = enrollments.map(e => ({
                    id: e.id,
                    student: e.expand?.student_id ? {
                        id: e.expand.student_id.id,
                        university_id: e.expand.student_id.university_id,
                        name: e.expand.student_id.name
                    } : null
                }));

                // Fetch attendance records with student expansion
                const records = await pb.collection('attendance_records').getFullList({
                    filter: `course_id = "${course.id}"`,
                    expand: 'student_id'
                });
                course.attendance_records = records.map(r => ({
                    id: r.id,
                    status: r.status,
                    date: r.date,
                    session_number: r.session_number,
                    type: r.type,
                    created_at: r.created,
                    student: r.expand?.student_id ? {
                        id: r.expand.student_id.id,
                        university_id: r.expand.student_id.university_id,
                        name: r.expand.student_id.name
                    } : null
                }));
            }));

            // Process data
            const today = getToday();
            const weekStart = getWeekStart();
            const lastWeekStart = getLastWeekStart();

            // Today's summary
            const todaySessions = new Set();
            let todayPresent = 0, todayTotal = 0;
            let lastSessionData = null;

            courses.forEach(c => {
                c.attendance_records?.forEach(r => {
                    if (r.date === today) {
                        todaySessions.add(`${c.id}-${r.session_number}`);
                        todayTotal++;
                        if (r.status === 'present') todayPresent++;
                    }

                    if (!lastSessionData || new Date(r.created_at) > new Date(lastSessionData.created_at)) {
                        lastSessionData = { ...r, course_name: c.name };
                    }
                });
            });

            // Week summary + trend
            let weekPresent = 0, weekTotal = 0;
            let lastWeekPresent = 0, lastWeekTotal = 0;

            courses.forEach(c => {
                c.attendance_records?.forEach(r => {
                    if (r.date >= weekStart) {
                        weekTotal++;
                        if (r.status === 'present') weekPresent++;
                    }
                    if (r.date >= lastWeekStart && r.date < weekStart) {
                        lastWeekTotal++;
                        if (r.status === 'present') lastWeekPresent++;
                    }
                });
            });

            const weekRate = weekTotal > 0 ? Math.round((weekPresent / weekTotal) * 100) : 0;
            const lastWeekRate = lastWeekTotal > 0 ? Math.round((lastWeekPresent / lastWeekTotal) * 100) : 0;
            const trendDiff = weekRate - lastWeekRate;

            // Recent sessions (last 5)
            const allSessions = [];
            courses.forEach(c => {
                const sessionGroups = {};
                c.attendance_records?.forEach(r => {
                    const key = `${r.date}-${r.session_number}`;
                    if (!sessionGroups[key]) {
                        sessionGroups[key] = {
                            course_name: c.name,
                            date: r.date,
                            session_number: r.session_number,
                            session_type: r.type || 'محاضرة',
                            present: 0,
                            total: 0,
                            created_at: r.created_at
                        };
                    }
                    sessionGroups[key].total++;
                    if (r.status === 'present') sessionGroups[key].present++;
                });

                Object.values(sessionGroups).forEach(s => {
                    s.attendance_rate = s.total > 0 ? Math.round((s.present / s.total) * 100) : 0;
                    allSessions.push(s);
                });
            });

            const recentSessions = allSessions
                .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                .slice(0, 5);

            // At-risk students (consecutive absences)
            const studentRecords = new Map();
            courses.forEach(c => {
                c.attendance_records?.forEach(r => {
                    if (r.student) {
                        const key = `${r.student.id}-${c.id}`;
                        if (!studentRecords.has(key)) {
                            studentRecords.set(key, {
                                student_id: r.student.id,
                                university_id: r.student.university_id,
                                full_name: r.student.name, // Use name here
                                course_name: c.name,
                                records: []
                            });
                        }
                        studentRecords.get(key).records.push({ date: r.date, status: r.status });
                    }
                });
            });

            const atRiskStudents = [];
            studentRecords.forEach(s => {
                s.records.sort((a, b) => new Date(b.date) - new Date(a.date));
                let consecutive = 0;
                for (const r of s.records) {
                    if (r.status === 'absent') consecutive++;
                    else break;
                }

                const absences = s.records.filter(r => r.status === 'absent').length;
                const rate = s.records.length > 0 ? Math.round((absences / s.records.length) * 100) : 0;

                if (consecutive >= 2 || rate > 25) {
                    atRiskStudents.push({
                        ...s,
                        consecutive_absences: consecutive,
                        absence_rate: rate,
                        total_sessions: s.records.length,
                        total_absences: absences
                    });
                }
            });

            atRiskStudents.sort((a, b) =>
                b.consecutive_absences - a.consecutive_absences ||
                b.absence_rate - a.absence_rate
            );

            // Critical alerts
            const criticalAlerts = [];
            const criticalStudents = atRiskStudents.filter(s => s.consecutive_absences >= 3 || s.absence_rate >= 75);
            const warningStudents = atRiskStudents.filter(s =>
                (s.consecutive_absences === 2 || (s.absence_rate >= 25 && s.absence_rate < 75)) &&
                s.consecutive_absences < 3
            );

            if (criticalStudents.length > 0) {
                criticalAlerts.push({
                    type: 'danger',
                    title: '🚨 طلاب في خطر فوري',
                    message: `${criticalStudents.length} طالب بحاجة لاتصال عاجل`,
                    count: criticalStudents.length
                });
            }

            if (warningStudents.length > 0) {
                criticalAlerts.push({
                    type: 'warning',
                    title: '⚠️ طلاب يحتاجون متابعة',
                    message: `${warningStudents.length} طالب معرض للخطر`,
                    count: warningStudents.length
                });
            }

            // Course performance
            const coursePerformance = courses.map(c => {
                const records = c.attendance_records || [];
                const present = records.filter(r => r.status === 'present').length;
                const total = records.length;
                const rate = total > 0 ? Math.round((present / total) * 100) : 0;
                const sessions = new Set(records.map(r => `${r.date}-${r.session_number}`)).size;

                const courseAtRisk = atRiskStudents.filter(s => s.course_name === c.name).length;

                const lastSession = records.length > 0
                    ? new Date(Math.max(...records.map(r => new Date(r.created_at)))).toLocaleDateString('ar-EG')
                    : null;

                const lectures = new Set(records.filter(r => r.type === 'lecture' || !r.type).map(r => `${r.date}-${r.session_number}`)).size;
                const sections = new Set(records.filter(r => r.type === 'section').map(r => `${r.date}-${r.session_number}`)).size;
                const labs = new Set(records.filter(r => r.type === 'lab').map(r => `${r.date}-${r.session_number}`)).size;

                return {
                    id: c.id,
                    name: c.name,
                    code: c.code,
                    attendance_rate: rate,
                    total_students: c.enrollments?.length || 0,
                    total_sessions: sessions,
                    students_at_risk: courseAtRisk,
                    last_session: lastSession,
                    structure: c.structure,
                    stats: { lectures, sections, labs }
                };
            });

            // Weekly trend (last 7 days)
            const weeklyTrend = [];
            for (let i = 6; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const dateStr = d.toISOString().split('T')[0];
                const dayLabel = d.toLocaleDateString('ar-EG', { weekday: 'short' });

                let dayPresent = 0, dayTotal = 0;
                courses.forEach(c => {
                    c.attendance_records?.forEach(r => {
                        if (r.date === dateStr) {
                            dayTotal++;
                            if (r.status === 'present') dayPresent++;
                        }
                    });
                });

                weeklyTrend.push({
                    label: dayLabel,
                    rate: dayTotal > 0 ? Math.round((dayPresent / dayTotal) * 100) : 0
                });
            }

            // Calculate Global Stats
            const totalCourses = courses.length;

            const uniqueStudents = new Set();
            courses.forEach(c => {
                c.enrollments?.forEach(e => {
                    if (e.student?.id) uniqueStudents.add(e.student.id);
                });
            });
            const totalStudents = uniqueStudents.size;

            let totalPresentAll = 0;
            let totalRecordsAll = 0;
            courses.forEach(c => {
                c.attendance_records?.forEach(r => {
                    totalRecordsAll++;
                    if (r.status === 'present') totalPresentAll++;
                });
            });
            const averageAttendance = totalRecordsAll > 0
                ? Math.round((totalPresentAll / totalRecordsAll) * 100)
                : 0;

            const newState = {
                loading: false,
                criticalAlerts,
                summary: {
                    courses: totalCourses,
                    students: totalStudents,
                    attendance: averageAttendance
                },
                recentSessions,
                atRiskStudents: atRiskStudents.slice(0, 5),
                courses: coursePerformance,
                weeklyTrend
            };

            setState(newState);
            saveToCache(cacheKey, newState, 30); // Cache for 30 mins

            saveToCache(cacheKey, newState, 30); // Cache for 30 mins

        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            // Only stop loading if we are essentially crashing (no cache)
            // If we have cache, we just silently fail the update or show a toast (omitted for now)
            if (state.loading) {
                setState(prev => ({ ...prev, loading: false }));
            }
        } finally {
            setFetching(false);
        }
    };

    if (state.loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-bold text-slate-800">نظرة عامة</h1>
                    {fetching && !state.loading && (
                        <span className="text-xs text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full animate-pulse">
                            جاري التحديث...
                        </span>
                    )}
                </div>
                <p className="text-slate-500 mt-1">معلومات مفيدة وتنبيهات مهمة تحتاج انتباهك</p>
            </div>

            {/* Invitations Notification */}
            <InvitationsNotification />

            {/* Notifications Section - Horizontal Row */}
            {/* General Notifications (Row 2) */}
            {notifications.filter(n => n.type !== 'personal').length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-6">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                            <div className="p-1.5 bg-indigo-100 text-indigo-600 rounded-lg">
                                <Bell size={18} />
                            </div>
                            تنبيهات النظام
                        </h3>
                    </div>

                    <div className="p-4 bg-slate-50 space-y-3">
                        {notifications.filter(n => n.type !== 'personal').map(notification => (
                            <div key={notification.id} className="w-full">
                                <NotificationCard
                                    notification={notification}
                                    onMarkAsRead={handleMarkAsRead}
                                    onDismiss={handleDismiss}
                                    isReading={readingNotificationId === notification.id}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Personal Notifications (Row 3) */}
            {notifications.filter(n => n.type === 'personal').length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-6">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                            <div className="p-1.5 bg-purple-100 text-purple-600 rounded-lg">
                                <Users size={18} />
                            </div>
                            رسايل خاصة لك
                        </h3>
                    </div>

                    <div className="p-4 bg-slate-50 space-y-3">
                        {notifications.filter(n => n.type === 'personal').map(notification => (
                            <div key={notification.id} className="w-full">
                                <NotificationCard
                                    notification={notification}
                                    onMarkAsRead={handleMarkAsRead}
                                    onDismiss={handleDismiss}
                                    isReading={readingNotificationId === notification.id}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 gap-6">

                {/* Main Stats */}
                <div className="space-y-6">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-3 gap-2 md:gap-4">
                        <SummaryCard
                            title="المقررات الدراسية"
                            value={state.summary?.courses || 0}
                            subtext="إجمالي المقررات النشطة"
                            icon={BookOpen}
                            color="bg-blue-500"
                        />
                        <SummaryCard
                            title="إجمالي الطلاب"
                            value={state.summary?.students || 0}
                            subtext="طالب مسجل في النظام"
                            icon={Users}
                            color="bg-purple-500"
                        />
                        <SummaryCard
                            title="متوسط الحضور"
                            value={`%${state.summary?.attendance || 0}`}
                            subtext="المعدل العام للحضور"
                            icon={Activity}
                            color="bg-teal-500"
                            trend={state.weekSummary?.trend}
                        />
                    </div>

                    {/* Course Performance */}
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <BookOpen size={20} className="text-indigo-600" />
                            أداء المقررات
                        </h2>
                        {state.courses.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {state.courses.map((course, i) => (
                                    <CoursePerformanceCard key={i} course={course} />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 bg-white rounded-lg border border-dashed border-slate-300">
                                <BookOpen className="mx-auto h-12 w-12 text-gray-400" />
                                <h3 className="mt-2 text-sm font-medium text-gray-900">لا يوجد مقررات</h3>
                                <p className="mt-1 text-sm text-gray-500">لم تقم بإضافة أي مقررات دراسية بعد.</p>
                            </div>
                        )}
                    </div>

                    {/* Recent Activity + At Risk Students */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Recent Sessions */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <Clock size={20} className="text-indigo-600" />
                                آخر الجلسات المسجلة
                            </h3>
                            {state.recentSessions.length > 0 ? (
                                <div className="space-y-2">
                                    {state.recentSessions.map((session, i) => (
                                        <RecentSessionRow key={i} session={session} index={i} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-slate-500 text-center py-8">لا توجد جلسات مسجلة</p>
                            )}
                        </div>

                        {/* At-Risk Students */}
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <AlertTriangle size={20} className="text-red-600" />
                                طلاب يحتاجون متابعة
                            </h3>
                            {state.atRiskStudents.length > 0 ? (
                                <div className="space-y-2">
                                    {state.atRiskStudents.map((student, i) => (
                                        <AtRiskStudentRow key={i} student={student} index={i} />
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-8">
                                    <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-2" />
                                    <p className="text-green-600 font-semibold">جميع الطلاب بخير! 🎉</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Weekly Trend */}
                    {state.weeklyTrend.length > 0 && (
                        <WeeklyTrendChart data={state.weeklyTrend} />
                    )}
                </div>
            </div>

            {/* Toast Notification */}
            {toast && (
                <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-md pointer-events-none">
                    <div className="pointer-events-auto">
                        <Toast
                            message={toast.message}
                            type={toast.type}
                            onClose={() => setToast(null)}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default Overview;
