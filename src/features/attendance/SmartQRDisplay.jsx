import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Shield, Lock, Monitor, Clock, AlertTriangle, CheckCircle, Smartphone, Wifi, RefreshCw } from 'lucide-react';
import { pb } from '../../lib/pocketbase';
import { generateSimplePDF } from '../../utils/simplePdfGenerator';

const SmartQRDisplay = () => {
    const { courseCode, type } = useParams();
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [course, setCourse] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeWeek, setActiveWeek] = useState(1);
    const [isSessionStarted, setIsSessionStarted] = useState(false);
    const [qrUrl, setQrUrl] = useState('');
    const [timeLeft, setTimeLeft] = useState(10); // Refresh timer
    const [currentTime, setCurrentTime] = useState(new Date());
    const [isEndingSession, setIsEndingSession] = useState(false);
    const [absentList, setAbsentList] = useState(null); // List of students marked absent
    const [showAbsentModal, setShowAbsentModal] = useState(false);
    const [attendanceStats, setAttendanceStats] = useState({ total: 0, present: 0, absent: 0 });
    const [showConfirmModal, setShowConfirmModal] = useState(false); // Confirmation modal before starting session

    // Load Course Info - REMOVED initial fetch to allow anonymous access.
    // Course info will now be fetched ONLY after successful PIN verification via RPC.

    // We only set loading to false initially so the UI shows the PIN screen immediately.
    useEffect(() => {
        setLoading(false);
    }, []);

    // Clock
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // QR Generation Loop
    useEffect(() => {
        let interval;
        if (isSessionStarted && course) {
            const generateQr = () => {
                // Generate Payload
                // Format matches StudentAttendance expectations: { c, t, w, x }
                const payload = {
                    c: course.id,
                    t: type,
                    w: activeWeek,
                    x: Date.now() + (60 * 1000), // Expiry 60s (Student app relaxed this check but we send it)
                    r: Math.random().toString(36).substring(7) // Random salt to force visual change
                };

                const base64Payload = btoa(JSON.stringify(payload));
                // URL-encode specifically for the API
                const qrcodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&color=000000&bgcolor=ffffff&data=${encodeURIComponent(base64Payload)}`;
                setQrUrl(qrcodeUrl);
                setTimeLeft(10); // Reset countdown (10s refresh)
            };

            generateQr(); // Initial

            interval = setInterval(() => {
                setTimeLeft((prev) => {
                    if (prev <= 1) {
                        generateQr();
                        return 10;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [isSessionStarted, course, type, activeWeek]);


    const handlePinSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            // Verify PIN by querying sessions_metadata for matching course and pin
            // First find the course by code
            const courseRecord = await pb.collection('courses').getFirstListItem(
                `code = "${courseCode}"`
            ).catch(() => null);

            if (!courseRecord) {
                setError('لم يتم العثور على المقرر');
                setPin('');
                setLoading(false);
                return;
            }

            // Check PIN in sessions_metadata
            const sessionRecord = await pb.collection('sessions_metadata').getFirstListItem(
                `course_id = "${courseRecord.id}" && pin = "${pin}"`
            ).catch(() => null);

            if (sessionRecord) {
                setCourse({
                    id: courseRecord.id,
                    name: courseRecord.name,
                    code: courseCode,
                });

                console.log('✅ PIN verified via PocketBase');
                setIsAuthenticated(true);
                setError('');
            } else {
                setError('رمز PIN غير صحيح');
                setPin('');
            }
        } catch (err) {
            console.error('PIN verification error:', err);
            setError('حدث خطأ أثناء التحقق من الرمز: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleEndSession = async () => {
        setIsEndingSession(true);

        try {
            // 1. Get all enrolled students for this course
            const enrollments = await pb.collection('enrollments').getFullList({
                filter: `course_id = "${course.id}"`,
                expand: 'student_id'
            });

            const allStudents = enrollments.map(e => e.expand?.student_id).filter(Boolean);

            // 2. Get attendance records for this specific session (only students marked as 'present')
            const attendance = await pb.collection('attendance_records').getFullList({
                filter: `course_id = "${course.id}" && type = "${type}" && session_number = ${activeWeek} && status = "present"`
            });

            const presentStudentIds = new Set(attendance.map(a => a.student_id));

            // 3. Identify Absent Students
            const absentStudents = allStudents.filter(s => !presentStudentIds.has(s.id));

            // 4. Batch Insert Absent Records
            if (absentStudents.length > 0) {
                const promises = absentStudents.map(student =>
                    pb.collection('attendance_records').create({
                        course_id: course.id,
                        student_id: student.id,
                        status: 'absent',
                        type: type,
                        session_number: activeWeek,
                        date: new Date().toISOString().split('T')[0],
                    })
                );
                await Promise.all(promises);
            }

            setAbsentList(absentStudents);
            setAttendanceStats({
                total: allStudents.length,
                present: allStudents.length - absentStudents.length,
                absent: absentStudents.length
            });
            setShowAbsentModal(true);
            setIsSessionStarted(false); // Stop the QR loop

        } catch (err) {
            console.error('Error ending session:', err);
            alert('حدث خطأ أثناء إنهاء الجلسة: ' + err.message);
        } finally {
            setIsEndingSession(false);
        }
    };

    // Mark a student as present (from the absent list)
    const handleMarkPresent = async (student) => {
        try {
            // Find the attendance record and update it
            const record = await pb.collection('attendance_records').getFirstListItem(
                `course_id = "${course.id}" && student_id = "${student.id}" && type = "${type}" && session_number = ${activeWeek}`
            );

            await pb.collection('attendance_records').update(record.id, {
                status: 'present'
            });

            // Remove student from the absent list
            setAbsentList(prev => prev.filter(s => s.id !== student.id));
        } catch (err) {
            console.error('Error marking student present:', err);
            alert('حدث خطأ أثناء تحضير الطالب: ' + err.message);
        }
    };

    // Export absent list to Excel (CSV format)
    const exportToExcel = () => {
        if (!absentList || absentList.length === 0) return;

        const headers = ['اسم الطالب', 'الرقم الجامعي', 'الحالة'];
        const rows = absentList.map(s => [s.name, s.university_id, 'غائب']);

        const csvContent = '\uFEFF' + // BOM for Arabic support
            [headers, ...rows].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `absent_students_${course?.code}_week${activeWeek}_${type}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    // Export absent list to PDF (same format as warning reports)
    const exportToPDF = async () => {
        if (!absentList || absentList.length === 0) return;

        // Prepare title with icon (same style as warnings)
        const title = `
            <div style="display: flex; align-items: center; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid #dc2626; padding-bottom: 9px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="8.5" cy="7" r="4"></circle>
                        <line x1="18" y1="8" x2="18" y2="14"></line>
                        <line x1="21" y1="11" x2="15" y2="11"></line>
                    </svg>
                    <span style="transform: translateY(-10px);">قائمة الطلاب الغائبين</span>
                </div>
            </div>
        `;

        // Prepare subtitle with course info
        const sessionTypeEn = type === 'lecture' ? 'Lecture' : type === 'section' ? 'Section' : 'Lab';
        const subtitle = `
            <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-family: sans-serif;">
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${course?.name}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Code: <span style="color: #1f2937;">${course?.code}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">${sessionTypeEn}: <span style="color: #1f2937;">Week ${activeWeek}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date: <span style="color: #1f2937;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Total Absent: <span style="color: #dc2626; font-weight: bold;">${absentList.length} students</span></td>
                    </tr>
                </table>
            </div>

            <div style="text-align: right; direction: rtl; font-family: 'Tajawal'; font-size: 11pt; line-height: 1.6; color: #374151;">
                <div style="display: flex; align-items: flex-start; gap: 8px; margin-bottom: 10px;">
                    <div style="min-width: 24px; margin-top: 10px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M20 14.66V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5.34"></path>
                            <polygon points="18 2 22 6 12 16 8 16 8 12 18 2"></polygon>
                        </svg>
                    </div>
                    <div>فيما يلي قائمة الطلاب الذين لم يحضروا هذه الجلسة وتم تسجيلهم كـ "غياب" تلقائياً.</div>
                </div>
            </div>
        `;

        // Prepare columns
        const columns = [
            { header: 'الاسم', key: 'name' },
            { header: 'الرقم الجامعي', key: 'university_id' },
            { header: 'الحالة', key: 'status' }
        ];

        // Prepare data
        const data = absentList.map(s => ({
            name: s.name,
            university_id: s.university_id,
            status: 'غياب'
        }));

        // Generate PDF using the same function as warning reports
        const filename = `absent_students_${course?.code}_week${activeWeek}_${type}.pdf`;

        // Get PDF settings from course (if available)
        const pdfSettings = course?.pdf_settings || {};
        const pdfOptions = {
            universityName: pdfSettings.universityName,
            facultyName: pdfSettings.facultyName,
            stripColorStart: pdfSettings.stripColorStart,
            stripColorEnd: pdfSettings.stripColorEnd,
            logoUrl: pdfSettings.logoUrl
        };

        try {
            await generateSimplePDF(title, columns, data, filename, subtitle, pdfOptions);
        } catch (err) {
            console.error('PDF generation error:', err);
            alert('حدث خطأ أثناء إنشاء ملف PDF: ' + err.message);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                    <p>جاري التحميل...</p>
                </div>
            </div>
        );
    }

    // Auth Screen - Moved BEFORE !course check to allow PIN entry first
    if (!isAuthenticated) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                    <div className="bg-indigo-600 p-8 text-center">
                        <div className="w-20 h-20 bg-indigo-500/30 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm border border-indigo-400/30">
                            <Lock className="w-10 h-10 text-white" />
                        </div>
                        <h1 className="text-2xl font-bold text-white mb-1">الوصول المحمي</h1>
                        <p className="text-indigo-100 text-sm">أدخل رمز PIN لبدء الجلسة</p>
                    </div>

                    <div className="p-8">
                        <div className="mb-6 text-center">
                            <p className="font-bold text-slate-700 text-lg">بوابة المحاضر الذكية</p>
                            <span className="inline-block bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-sm mt-2 font-mono">
                                {courseCode}
                            </span>
                            <div className="mt-2 text-sm text-slate-500 uppercase tracking-wider font-bold">
                                {type === 'lecture' ? 'Lecture' : type === 'section' ? 'Section' : 'Lab'}
                            </div>
                        </div>

                        <form onSubmit={handlePinSubmit} className="space-y-4">
                            {error && (
                                <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm text-center font-medium animate-pulse">
                                    {error}
                                </div>
                            )}

                            <div>
                                <input
                                    type="password"
                                    value={pin}
                                    onChange={(e) => setPin(e.target.value)}
                                    placeholder="PIN Code"
                                    className="w-full text-center text-2xl tracking-[0.5em] font-bold py-4 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-0 outline-none transition-colors text-slate-800 placeholder:text-slate-300 placeholder:tracking-normal placeholder:font-normal"
                                    autoFocus
                                    maxLength={4}
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold text-lg hover:bg-indigo-700 transition-colors shadow-lg hover:shadow-xl active:scale-[0.99]"
                            >
                                دخول
                            </button>
                        </form>

                        <p className="text-center text-xs text-slate-400 mt-6">
                            أدخل الرمز الظاهر في لوحة تحكم المقرر
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white p-4">
                <div className="bg-slate-800 p-8 rounded-2xl max-w-md text-center border border-slate-700">
                    <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h2 className="text-2xl font-bold mb-2">رابط غير صالح</h2>
                    <p className="text-slate-400">لم يتم العثور على المقرر المطلوب.</p>
                </div>
            </div>
        );
    }

    // Absent Summary Modal
    if (showAbsentModal) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden animate-[fadeIn_0.3s_ease-out]">
                    <div className="bg-gradient-to-r from-slate-800 to-slate-700 p-6 text-white">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center">
                                    <CheckCircle className="w-7 h-7" />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold">تم إنهاء الجلسة</h2>
                                    <p className="text-slate-300 text-sm">إحصائيات الحضور للأسبوع {activeWeek}</p>
                                </div>
                            </div>
                        </div>

                        {/* Statistics Cards */}
                        <div className="grid grid-cols-3 gap-3">
                            {/* Total */}
                            <div className="bg-white/10 rounded-xl p-3 text-center backdrop-blur-sm">
                                <div className="text-3xl font-bold">{attendanceStats.total}</div>
                                <div className="text-xs text-slate-300 mt-1">إجمالي الطلاب</div>
                            </div>
                            {/* Present */}
                            <div className="bg-emerald-500/20 rounded-xl p-3 text-center border border-emerald-400/30">
                                <div className="text-3xl font-bold text-emerald-300">{attendanceStats.present}</div>
                                <div className="text-xs text-emerald-200 mt-1">حاضر ✓</div>
                            </div>
                            {/* Absent */}
                            <div className="bg-red-500/20 rounded-xl p-3 text-center border border-red-400/30">
                                <div className="text-3xl font-bold text-red-300">{attendanceStats.absent}</div>
                                <div className="text-xs text-red-200 mt-1">غائب ✗</div>
                            </div>
                        </div>
                    </div>

                    <div className="p-6 max-h-[60vh] overflow-y-auto">
                        {absentList && absentList.length > 0 ? (
                            <table className="w-full text-right">
                                <thead className="text-slate-500 text-sm border-b border-slate-200">
                                    <tr>
                                        <th className="pb-3 font-medium text-slate-700">اسم الطالب</th>
                                        <th className="pb-3 font-medium text-slate-700">الرقم الجامعي</th>
                                        <th className="pb-3 font-medium text-slate-700">الحالة</th>
                                        <th className="pb-3 font-medium text-slate-700">إجراء</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {[...absentList].sort((a, b) => (parseInt(a.university_id) || 0) - (parseInt(b.university_id) || 0)).map(student => (
                                        <tr key={student.id} className="hover:bg-slate-50">
                                            <td className="py-3 font-medium text-slate-800">{student.name}</td>
                                            <td className="py-3 font-mono text-slate-600 dir-ltr text-right">{student.university_id}</td>
                                            <td className="py-3">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">
                                                    غائب
                                                </span>
                                            </td>
                                            <td className="py-3">
                                                <button
                                                    onClick={() => handleMarkPresent(student)}
                                                    className="px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
                                                >
                                                    <CheckCircle className="w-3.5 h-3.5" />
                                                    تحضير
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="text-center py-12 text-slate-500">
                                <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                                <p className="text-lg font-medium text-slate-700">جميع الطلاب حاضرين! ممتاز!</p>
                            </div>
                        )}
                    </div>

                    <div className="p-6 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                        {/* Export Buttons */}
                        <div className="flex gap-3">
                            <button
                                onClick={exportToExcel}
                                disabled={!absentList || absentList.length === 0}
                                className="px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors shadow-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                Excel
                            </button>
                            <button
                                onClick={exportToPDF}
                                disabled={!absentList || absentList.length === 0}
                                className="px-4 py-2.5 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                </svg>
                                PDF
                            </button>
                        </div>

                        {/* Close Button */}
                        <button
                            onClick={() => {
                                setShowAbsentModal(false);
                                setIsSessionStarted(false); // Ensure we go back to setup
                            }}
                            className="px-6 py-2.5 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 transition-colors shadow-lg"
                        >
                            إغلاق وعودة
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Session Setup Screen
    if (!isSessionStarted) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
                    <div className="p-8">
                        <h2 className="text-2xl font-bold text-slate-800 mb-6 text-center">
                            {type === 'lecture' ? 'إعداد المحاضرة' : type === 'section' ? 'إعداد السكشن' : 'إعداد المعمل'}
                        </h2>

                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">رقم الأسبوع</label>
                                <div className="flex items-center justify-center gap-4">
                                    <button
                                        onClick={() => setActiveWeek(w => Math.max(1, w - 1))}
                                        className="w-12 h-12 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 text-slate-600"
                                    >
                                        <MinusIcon />
                                    </button>
                                    <span className="text-4xl font-bold text-indigo-600 w-16 text-center">{activeWeek}</span>
                                    <button
                                        onClick={() => setActiveWeek(w => w + 1)}
                                        className="w-12 h-12 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 text-slate-600"
                                    >
                                        <PlusIcon />
                                    </button>
                                </div>
                            </div>

                            <div className="bg-blue-50 p-4 rounded-xl flex items-start gap-3">
                                <Monitor className="w-5 h-5 text-blue-600 mt-0.5" />
                                <div>
                                    <p className="text-blue-800 font-bold text-sm">جاهز للعرض</p>
                                    <p className="text-blue-600 text-xs mt-1">
                                        عند البدء، سيظهر رمز QR ديناميكي يتغير كل 10 ثواني. تأكد من أن شاشة العرض مرئية لجميع الطلاب.
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={() => setShowConfirmModal(true)}
                                className="w-full py-4 bg-green-600 text-white rounded-xl font-bold text-lg hover:bg-green-700 transition-colors shadow-lg shadow-green-600/20 flex items-center justify-center gap-2"
                            >
                                <Monitor className="w-6 h-6" />
                                بدء العرض (Start Display)
                            </button>
                        </div>
                    </div>
                </div>

                {/* Week Confirmation Modal */}
                {showConfirmModal && (
                    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-[scaleIn_0.2s_ease-out]">
                            {/* Header */}
                            <div className="bg-amber-50 p-6 flex flex-col items-center border-b border-amber-100">
                                <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mb-3">
                                    <AlertTriangle className="w-8 h-8 text-amber-600" />
                                </div>
                                <h3 className="text-xl font-bold text-slate-800 text-center">
                                    تأكيد بدء العرض
                                </h3>
                            </div>

                            {/* Content */}
                            <div className="p-6 text-center">
                                <p className="text-slate-700 text-lg leading-relaxed mb-4">
                                    خد بالك يادكتور! 👋
                                </p>
                                <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
                                    <p className="text-indigo-800 font-bold text-lg">
                                        دي {type === 'lecture' ? 'المحاضرة' : type === 'section' ? 'السكشن' : 'المعمل'} بتاعت
                                    </p>
                                    <div className="text-4xl font-black text-indigo-600 mt-2">
                                        الأسبوع {activeWeek === 1 ? 'الأول' : activeWeek === 2 ? 'الثاني' : activeWeek === 3 ? 'الثالث' : activeWeek === 4 ? 'الرابع' : activeWeek === 5 ? 'الخامس' : activeWeek === 6 ? 'السادس' : activeWeek === 7 ? 'السابع' : activeWeek === 8 ? 'الثامن' : activeWeek === 9 ? 'التاسع' : activeWeek === 10 ? 'العاشر' : `رقم ${activeWeek}`}
                                    </div>
                                </div>
                                <p className="text-slate-500 text-sm mt-4">
                                    تأكد أن الأسبوع صحيح قبل البدء
                                </p>
                            </div>

                            {/* Actions */}
                            <div className="p-4 bg-slate-50 flex gap-3">
                                <button
                                    onClick={() => {
                                        setShowConfirmModal(false);
                                        setIsSessionStarted(true);
                                    }}
                                    className="flex-1 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
                                >
                                    <CheckCircle className="w-5 h-5" />
                                    تأكيد وبدء العرض
                                </button>
                                <button
                                    onClick={() => setShowConfirmModal(false)}
                                    className="flex-1 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-bold hover:bg-slate-100 transition-colors"
                                >
                                    رجوع لتغيير الأسبوع
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // Active Display Screen
    return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center relative overflow-hidden">
            {/* Background Effects */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900/40 via-slate-900 to-slate-900"></div>

            {/* Header Info */}
            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-10">
                <div>
                    <h1 className="text-3xl font-bold mb-1">{course.name}</h1>
                    <div className="flex items-center gap-3 text-indigo-200 text-lg">
                        <span className="bg-white/10 px-3 py-1 rounded-lg">{course.code}</span>
                        <span>•</span>
                        <span className="capitalize">{type}</span>
                        <span>•</span>
                        <span>Week {activeWeek}</span>
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-4xl font-mono font-bold tracking-wider">
                        {currentTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div className="text-slate-400 text-sm mt-1 flex items-center justify-end gap-2">
                        <Wifi className="w-4 h-4 text-green-400" />
                        <span>Online</span>
                    </div>
                </div>
            </div>

            {/* Main QR Display */}
            <div className="relative z-10 flex flex-col items-center">
                <div className="bg-white p-6 rounded-3xl shadow-2xl shadow-indigo-500/20 mb-8 transform transition-all duration-500 hover:scale-105">
                    {qrUrl ? (
                        <img
                            src={qrUrl}
                            alt="Attendance QR"
                            className="w-[400px] h-[400px] md:w-[500px] md:h-[500px] object-contain mix-blend-multiply"
                        />
                    ) : (
                        <div className="w-[400px] h-[400px] flex items-center justify-center">
                            <RefreshCw className="w-12 h-12 text-slate-300 animate-spin" />
                        </div>
                    )}
                </div>

            </div>

            {/* Bottom Info Section - Compact & Centered */}
            <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex flex-col items-center gap-2 z-20">

                {/* Progress Bar - Very Thin */}
                <div className="w-32 h-1 bg-slate-700 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-indigo-500 transition-all duration-1000 ease-linear"
                        style={{ width: `${(timeLeft / 10) * 100}%` }}
                    ></div>
                </div>

                {/* Status Text & Link Group */}
                <div className="flex flex-col items-center gap-1">
                    <div className="flex items-center gap-2 text-slate-400 text-[10px] bg-slate-800/80 px-3 py-1 rounded-full backdrop-blur-sm border border-slate-700/50">
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        <span>تحديث تلقائي: {timeLeft}s</span>
                    </div>

                    <p className="text-xs text-indigo-300/80 font-medium my-0.5">
                        Please scan using EduMatrix App
                    </p>

                    {/* Scanner Link Card - Super Compact */}
                    <div className="bg-white/5 backdrop-blur-sm rounded-md px-3 py-1.5 border border-white/10 flex items-center gap-2 shadow-sm hover:bg-white/10 transition-colors cursor-pointer group">
                        <div className="w-6 h-6 bg-indigo-500/80 rounded flex items-center justify-center flex-shrink-0">
                            <Smartphone className="w-3 h-3 text-white" />
                        </div>
                        <div className="text-right">
                            <p className="text-white text-xs font-bold font-mono tracking-wide leading-none" dir="ltr">
                                {window.location.host}/cam
                            </p>
                        </div>
                    </div>
                </div>
            </div>


            {/* Exit Button with Animated Arrow */}
            <div className="absolute bottom-6 left-6 flex flex-col items-center gap-2 group">
                {/* Bouncing Arrow */}
                <div className="animate-bounce">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-400 w-8 h-8 rotate-180">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <polyline points="19 12 12 5 5 12"></polyline>
                    </svg>
                </div>

                <button
                    onClick={handleEndSession}
                    disabled={isEndingSession}
                    className="px-6 py-3 bg-red-600/90 hover:bg-red-600 text-white rounded-xl text-base font-bold transition-all shadow-lg hover:shadow-red-600/30 flex items-center gap-2 transform group-hover:scale-105 active:scale-95"
                >
                    {isEndingSession ? (
                        <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            جاري الحفظ...
                        </>
                    ) : (
                        'إنهاء الجلسة وتسجيل الغياب'
                    )}
                </button>
            </div>

            {/* Developer Footer - Right Side */}
            <div className="absolute bottom-6 right-6 text-right">
                <div className="flex items-center gap-2 mb-2">
                    <span className="text-slate-400 text-sm">© {new Date().getFullYear()}</span>
                    <span className="text-white font-bold">Ahmed Ibrahim</span>
                </div>
                <div className="flex items-center gap-3">
                    {/* Facebook */}
                    <a href="https://www.facebook.com/ahmed.ibrahim.338813/" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-blue-500 transition-colors">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
                    </a>
                    {/* Twitter/X */}
                    <a href="https://twitter.com/ahmedibrahim" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white transition-colors">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                    </a>
                    {/* LinkedIn */}
                    <a href="https://linkedin.com/in/ahmedibrahim" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-blue-400 transition-colors">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" /></svg>
                    </a>
                    {/* GitHub */}
                    <a href="https://github.com/ahmedibrahim" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white transition-colors">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" /></svg>
                    </a>
                    {/* Instagram */}
                    <a href="https://instagram.com/ahmedibrahim" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-pink-500 transition-colors">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>
                    </a>
                </div>
            </div>
        </div >
    );
};

// Simple Icons
const MinusIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>;
const PlusIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>;


export default SmartQRDisplay;
