import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import Constants from 'expo-constants';

const getArabicOrdinal = (num) => {
    const ordinals = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر'];
    return ordinals[num] || `${num}`;
};

const truncateNameTo3Parts = (fullName) => {
    if (!fullName) return '';  // Changed to empty string if null to prevent crashes
    return fullName.trim().split(/\s+/).slice(0, 3).join(' ');
};

export default function ReportsScreen({ navigation }) {
    const [loading, setLoading] = useState(true);
    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState(null);
    const [generatingPdf, setGeneratingPdf] = useState(false);
    const [week, setWeek] = useState(1);
    const [sessionType, setSessionType] = useState('all');
    const [expandedReport, setExpandedReport] = useState(null);

    // Warning Export Modal State
    const [warningExportModal, setWarningExportModal] = useState({ isOpen: false, warningType: null });
    const [selectedWarningColumns, setSelectedWarningColumns] = useState(['name', 'university_id', 'absences', 'percentage', 'status']);

    // Grades Export State
    const [gradeItems, setGradeItems] = useState([]);
    const [selectedGradeItem, setSelectedGradeItem] = useState(null);
    const [gradeItemPickerOpen, setGradeItemPickerOpen] = useState(false);

    useEffect(() => { fetchCourses(); }, []);

    const fetchCourses = async () => {
        try {
            setLoading(true);
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { data, error } = await supabase.from('courses').select('*').eq('owner_id', user.id);
            if (error) throw error;
            setCourses(data || []);
        } catch (error) {
            Alert.alert('خطأ', 'فشل تحميل المقررات');
        } finally {
            setLoading(false);
        }
    };

    const getTypeLabel = (type) => {
        switch (type) {
            case 'lecture': return 'محاضرة';
            case 'section': return 'سكشن';
            case 'lab': return 'معمل';
            default: return 'الكل';
        }
    };

    // Common PDF Template Generator
    const generatePDFTemplate = (title, iconSvg, iconColor, columns, data, showSignatures = true, customSubtitle = '') => {
        const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        const pdfSettings = selectedCourse.pdf_settings || {};
        const universityName = pdfSettings.universityName || 'Egyptian Russian University';
        const facultyName = pdfSettings.facultyName || 'Faculty of Management, Economics and Business Technology';
        const stripColorStart = pdfSettings.stripColorStart || '#ffd6d6';
        const stripColorEnd = pdfSettings.stripColorEnd || '#ffcccc';
        const logoUrl = pdfSettings.logoUrl || 'https://pgmmesqsxocsqwoobfkb.supabase.co/storage/v1/object/public/pdf-assets/ERU_Logo_Final.png';
        const instructorName = pdfSettings.instructorName || '';
        const taName = pdfSettings.taName || '';

        const nameParts = universityName.split(' ');
        const firstPart = nameParts.slice(0, 2).join(' ');
        const secondPart = nameParts.slice(2).join(' ');

        const tableHeaderHTML = columns.map(col => `<th>${col.header}</th>`).join('');

        const headerHTML = `
            <div style="position: relative; margin-bottom: 20px; padding: 0; height: 90px; direction: ltr;">
                <div style="position: absolute; left: 0; top: 0;">
                    ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="height: 90px; width: auto;" onerror="this.style.display='none'" />` : ''}
                </div>
                <div style="text-align: center; padding-top: 15px;">
                    <h2 style="font-size: 18pt; font-weight: bold; color: #374151; margin: 0;">
                        <span style="position: relative; display: inline-block; margin: 0 5px;">
                            <span style="position: absolute; top: 1px; left: -5px; right: -5px; height: 60%; background-color: ${stripColorEnd}; z-index: -1; opacity: 0.5;"></span>
                            <span style="position: relative; z-index: 1;">${firstPart}</span>
                        </span>
                        ${secondPart}
                    </h2>
                    <h3 style="font-size: 10pt; color: #6b7280; margin: -5px 0 0 0;">${facultyName}</h3>
                </div>
            </div>
        `;

        const titleHTML = `
            <div style="display: flex; align-items: center; justify-content: center; margin-top: 20px;">
                <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid ${iconColor}; padding-bottom: -20px;">
                    ${iconSvg}
                    <span style="transform: translateY(-10px); font-size: 22px; font-weight: 800; color: #111827;">${title}</span>
                </div>
            </div>
        `;

        const subtitleHTML = `
            <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px;">
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${selectedCourse.name}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course code: <span style="color: #1f2937;">${selectedCourse.code}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date : <span style="color: #1f2937;">${date}</span></td>
                    </tr>
                </table>
            </div>
            ${customSubtitle}
        `;

        const signaturesHTML = showSignatures ? `
            <div style="display: flex; justify-content: space-between; margin-top: 40px; font-size: 12pt; font-weight: bold; padding: 0 20px;">
                <div style="text-align: center;"><div style="margin-bottom: 5px;">Teaching Assistant</div><div style="font-weight: normal;">${taName}</div></div>
                <div style="text-align: center;"><div style="margin-bottom: 5px;">Instructor</div><div style="font-weight: normal;">${instructorName}</div></div>
            </div>
        ` : '';

        const ROWS_PER_PAGE = Platform.OS === 'ios' ? 20 : 35;
        const totalPages = Math.ceil(data.length / ROWS_PER_PAGE);
        let pagesHTML = '';

        for (let page = 0; page < totalPages; page++) {
            const startIdx = page * ROWS_PER_PAGE;
            const endIdx = Math.min(startIdx + ROWS_PER_PAGE, data.length);
            const pageData = data.slice(startIdx, endIdx);

            const pageRowsHTML = pageData.map((row, idx) => {
                const rowBg = idx % 2 === 1 ? 'background-color: #f9fafb;' : '';
                const cells = columns.map(col => {
                    const value = row[col.key] || '-';
                    let cellStyle = 'padding-top: 6px;';
                    if (value === 'غياب') cellStyle += ' color: #dc2626; font-weight: bold;';
                    else if (value === 'حضور') cellStyle += ' color: #059669; font-weight: bold;';
                    else if (value === 'عذر') cellStyle += ' color: #d97706; font-weight: bold;';
                    return `<td style="${cellStyle}">${value}</td>`;
                }).join('');
                return `<tr style="${rowBg}">${cells}</tr>`;
            }).join('');

            const isLastPage = page === totalPages - 1;
            const pageFooter = `<div style="text-align: center; font-size: 9px; color: #9ca3af; margin-top: 10px;">صفحة ${page + 1} من ${totalPages} | تم إنشاء هذا التقرير بواسطة EduMatrix System</div>`;

            pagesHTML += `
                <div class="pdf-content-wrapper" style="page-break-after: ${isLastPage ? 'auto' : 'always'};">
                    ${headerHTML}
                    ${titleHTML}
                    ${subtitleHTML}
                    <table class="pdf-table"><thead><tr>${tableHeaderHTML}</tr></thead><tbody>${pageRowsHTML}</tbody></table>
                    ${pageFooter}
                    ${isLastPage ? signaturesHTML : ''}
                </div>
            `;
        }

        return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @page { size: A4; margin: 10mm 8mm 12mm 8mm; }
        body { font-family: 'Tajawal', Arial, sans-serif; direction: rtl; background: #fff; }
        .pdf-content-wrapper { padding: 0.5cm 1.5cm; }
        .pdf-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
        .pdf-table th, .pdf-table td { border: 1px solid #d1d5db; padding: 2px 4px; text-align: center; }
        .pdf-table th { background-color: #f3f4f6; font-weight: 700; color: #374151; }
        .strip { position: fixed; top: 0; bottom: 0; width: 5mm; }
        .strip-left { left: 0; background: linear-gradient(to bottom, ${stripColorStart}, ${stripColorEnd}); }
        .strip-right { right: 0; background: linear-gradient(to bottom, ${stripColorStart}, ${stripColorEnd}); }
    </style>
</head>
<body>
    <div class="strip strip-left"></div>
    <div class="strip strip-right"></div>
    ${pagesHTML}
</body>
</html>`;
    };

    // Attendance Report PDF
    const handleExportAttendancePDF = async () => {
        try {
            setGeneratingPdf(true);

            const { data: enrollments } = await supabase.from('enrollments').select(`student_id, students (id, name, university_id)`).eq('course_id', selectedCourse.id);
            const safeStudents = (enrollments || []).filter(e => e.students).map(e => e.students);

            const { data: records } = await supabase.from('attendance_records').select('student_id, status, type, session_number').eq('course_id', selectedCourse.id).eq('session_number', week);
            const safeRecords = records || [];

            if (safeStudents.length === 0) {
                Alert.alert('لا توجد بيانات', 'لم يتم العثور على طلاب مسجلين.');
                return;
            }

            const structure = selectedCourse.structure || 'lecture_section';
            const hasSection = structure.includes('section');
            const hasLab = structure.includes('lab');

            let columns = [{ header: 'الاسم', key: 'name' }, { header: 'الرقم الجامعي', key: 'university_id' }];
            if (sessionType === 'all') {
                columns.push({ header: 'محاضرة', key: 'lecture' });
                if (hasSection) columns.push({ header: 'سكشن', key: 'section' });
                if (hasLab) columns.push({ header: 'معمل', key: 'lab' });
            } else {
                columns.push({ header: getTypeLabel(sessionType), key: 'status' });
            }

            const reportData = safeStudents.map(student => {
                const getStatus = (sType) => {
                    const record = safeRecords.find(r => r.student_id === student.id && r.type === sType);
                    if (!record) return '-';
                    return record.status === 'present' ? 'حضور' : record.status === 'absent' ? 'غياب' : record.status === 'excused' ? 'عذر' : '-';
                };
                const row = { name: truncateNameTo3Parts(student.name), university_id: student.university_id };
                if (sessionType === 'all') {
                    row.lecture = getStatus('lecture');
                    if (hasSection) row.section = getStatus('section');
                    if (hasLab) row.lab = getStatus('lab');
                } else {
                    row.status = getStatus(sessionType);
                }
                return row;
            });

            const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2" style="transform: translateY(-5px);"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
            const html = generatePDFTemplate(`كشف حضور الأسبوع ${getArabicOrdinal(week)}`, iconSvg, '#3B82F6', columns, reportData);

            const { uri } = await Print.printToFileAsync({ html, base64: false });
            await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });

        } catch (error) {
            Alert.alert('خطأ في التصدير', error.message);
        } finally {
            setGeneratingPdf(false);
        }
    };

    // Warning/Deprivation Report PDF - Matching Web Exactly
    const handleExportWarningPDF = async (warningType) => {
        try {
            setGeneratingPdf(true);

            // Fetch students
            const { data: enrollments } = await supabase.from('enrollments').select(`student_id, students (id, name, university_id)`).eq('course_id', selectedCourse.id);
            const safeStudents = (enrollments || []).filter(e => e.students).map(e => e.students);

            if (safeStudents.length === 0) {
                Alert.alert('لا توجد بيانات', 'لم يتم العثور على طلاب.');
                return;
            }

            // Fetch attendance records to calculate absences
            const { data: attendanceRecords } = await supabase
                .from('attendance_records')
                .select('student_id, status, type')
                .eq('course_id', selectedCourse.id)
                .eq('status', 'absent');

            const safeRecords = attendanceRecords || [];

            // Get thresholds from course settings
            const thresholds = selectedCourse.warning_thresholds || selectedCourse.warningThresholds || { warning1: 2, warning2: 4, deprivation: 6 };
            const threshold1 = parseFloat(thresholds.warning1) || 2;
            const threshold2 = parseFloat(thresholds.warning2) || 4;
            const thresholdDep = parseFloat(thresholds.deprivation) || 6;

            // Calculate absences for each student and filter based on warning type
            const studentsWithAbsences = safeStudents.map(student => {
                const absences = safeRecords.filter(r => r.student_id === student.id).length;
                const totalSessions = 15; // Default total sessions
                const percentage = totalSessions > 0 ? Math.round((absences / totalSessions) * 100) : 0;
                return { ...student, absences, percentage };
            });

            // Filter students based on warning type
            const filteredStudents = studentsWithAbsences.filter(student => {
                const isDeprived = student.absences >= thresholdDep;
                const isSecondWarning = !isDeprived && student.absences >= threshold2;
                const isFirstWarning = !isDeprived && !isSecondWarning && student.absences >= threshold1;

                if (warningType === 'deprivation') return isDeprived;
                if (warningType === 'warning2') return isSecondWarning;
                if (warningType === 'warning1') return isFirstWarning;
                return false;
            });

            // Check if there are any students with this warning
            if (filteredStudents.length === 0) {
                const messages = {
                    'warning1': 'لا يوجد طلاب لديهم إنذار أول.',
                    'warning2': 'لا يوجد طلاب لديهم إنذار ثاني.',
                    'deprivation': 'لا يوجد طلاب محرومين.'
                };
                Alert.alert('لا توجد إنذارات', messages[warningType]);
                setGeneratingPdf(false);
                setWarningExportModal({ isOpen: false, warningType: null });
                return;
            }

            // All available columns matching web
            const allColumns = [
                { header: 'الاسم', key: 'name', id: 'name' },
                { header: 'الرقم الجامعي', key: 'university_id', id: 'university_id' },
                { header: 'عدد مرات الغياب', key: 'absences', id: 'absences' },
                { header: 'نسبة الغياب', key: 'percentage', id: 'percentage' },
                { header: 'الحالة', key: 'status', id: 'status' }
            ];

            // Filter columns based on user selection
            const columns = allColumns.filter(col => selectedWarningColumns.includes(col.id));

            const statusLabels = {
                'warning1': 'إنذار أول',
                'warning2': 'إنذار ثاني',
                'deprivation': 'محروم'
            };

            const reportData = filteredStudents.map(s => ({
                name: truncateNameTo3Parts(s.name),
                university_id: s.university_id,
                absences: s.absences,
                percentage: `${s.percentage}%`,
                status: statusLabels[warningType]
            }));

            const titles = {
                'warning1': 'إنذار أول للغياب',
                'warning2': 'إنذار ثاني للغياب',
                'deprivation': 'حرمان من دخول الامتحان'
            };

            const colors = {
                'warning1': '#F59E0B',
                'warning2': '#EF4444',
                'deprivation': '#DC2626'
            };

            const icons = {
                'warning1': `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" style="transform: translateY(-5px);"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
                'warning2': `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" style="transform: translateY(-5px);"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
                'deprivation': `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" style="transform: translateY(-5px);"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`
            };

            // Custom subtitles matching web exactly
            const customSubtitles = {
                'warning1': `
                    <div style="text-align: right; direction: rtl; font-family: 'Tajawal'; font-size: 11pt; line-height: 1.8; color: #374151; margin-bottom: 15px;">
                        <div style="margin-bottom: 10px;">
                            <strong>⚠️</strong> فيما يلى أكواد الطلاب الذين تخطوا نسبة الغياب المسموح بها (٢٥%) واستحقوا إنذار أول.
                        </div>
                        <div style="margin-bottom: 10px;">
                            <strong>📝</strong> لذا يلزم على الطلاب الانتظام في الحضور خلال الأسابيع القادمة من الفصل الدراسي.
                        </div>
                        <div>
                            <strong>⚠️</strong> وفى حالة عدم الالتزام بالحضور سيتم إرسال الإنذار الثاني من الغياب لولي الأمر في موعده كما معلن مسبقاً بالتقويم الأكاديمي، والذي قد يعرض الطالب للحرمان من دخول الامتحان النهائي.
                        </div>
                    </div>
                `,
                'warning2': `
                    <div style="text-align: right; direction: rtl; font-family: 'Tajawal'; font-size: 11pt; line-height: 1.8; color: #374151; margin-bottom: 15px;">
                        <div style="margin-bottom: 10px;">
                            <strong>⚠️</strong> فيما يلي أكواد الطلاب الذين تخطوا نسبة الغياب المسموح بها (٢٥%) واستحقوا إنذار ثان لعدم إلتزامهم بحضور المحاضرات.
                        </div>
                        <div>
                            <strong>📝</strong> لذا يلزم على الطلاب المعنيين: الرجوع إلى أستاذ المقرر لتسوية حالتهم، والإنتظام فى الحضور فى الأسابيع الباقية من الفصل الدراسى تجنباً للحرمان من دخول الإمتحان النهائى.
                        </div>
                    </div>
                `,
                'deprivation': `
                    <div style="text-align: right; direction: rtl; font-family: 'Tajawal'; font-size: 11pt; line-height: 1.8; color: #374151; margin-bottom: 15px;">
                        <div style="margin-bottom: 10px;">
                            <strong>🚫</strong> تم حرمان هؤلاء الطلاب من دخول الامتحان نظراً لتخطيهم نسبة الغياب المسموح بها.
                        </div>
                        <div>
                            <strong>📝</strong> برجاء التوجه إلى أستاذ المقرر.
                        </div>
                    </div>
                `
            };

            const html = generatePDFTemplate(titles[warningType], icons[warningType], colors[warningType], columns, reportData, true, customSubtitles[warningType]);

            const { uri } = await Print.printToFileAsync({ html, base64: false });
            await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });

        } catch (error) {
            Alert.alert('خطأ في التصدير', error.message);
        } finally {
            setGeneratingPdf(false);
            setWarningExportModal({ isOpen: false, warningType: null });
        }
    };

    // Open warning export modal
    const openWarningExportModal = (warningType) => {
        setWarningExportModal({ isOpen: true, warningType });
    };

    // Toggle column selection
    const toggleWarningColumn = (columnId) => {
        setSelectedWarningColumns(prev =>
            prev.includes(columnId)
                ? prev.filter(id => id !== columnId)
                : [...prev, columnId]
        );
    };

    // Grades Report PDF - Matching Web Exactly
    const handleExportGradesPDF = async () => {
        try {
            setGeneratingPdf(true);

            // Fetch students
            const { data: enrollments } = await supabase.from('enrollments').select(`student_id, students (id, name, university_id)`).eq('course_id', selectedCourse.id);
            const safeStudents = (enrollments || []).filter(e => e.students).map(e => e.students);

            if (safeStudents.length === 0) {
                Alert.alert('لا توجد بيانات', 'لم يتم العثور على طلاب.');
                return;
            }

            // Fetch grade items for this course
            const { data: gradeItems } = await supabase.from('grade_items').select('*').eq('course_id', selectedCourse.id).order('created_at');
            const safeGradeItems = gradeItems || [];

            // Fetch student grades
            const { data: studentGrades } = await supabase.from('student_grades').select('*').eq('course_id', selectedCourse.id);
            const safeGrades = studentGrades || [];

            // Build columns: name, university_id, then each grade item, then total
            const columns = [
                { header: 'الاسم', key: 'name' },
                { header: 'الرقم الجامعي', key: 'university_id' }
            ];

            safeGradeItems.forEach(item => {
                columns.push({ header: `${item.name} (${item.max_score})`, key: `item_${item.id}` });
            });

            columns.push({ header: 'المجموع', key: 'total' });

            // Build report data
            const reportData = safeStudents.map(student => {
                const row = {
                    name: truncateNameTo3Parts(student.name),
                    university_id: student.university_id
                };

                let total = 0;
                safeGradeItems.forEach(item => {
                    const grade = safeGrades.find(g => g.student_id === student.id && g.grade_item_id === item.id);
                    const score = grade ? grade.score : 0;
                    row[`item_${item.id}`] = score || '-';
                    total += parseFloat(score) || 0;
                });

                row.total = total;
                return row;
            });

            // Purple icon matching web (book icon)
            const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" stroke-width="2" style="transform: translateY(-5px);"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`;

            const html = generatePDFTemplate('سجل أعمال السنة', iconSvg, '#8B5CF6', columns, reportData);

            const { uri } = await Print.printToFileAsync({ html, base64: false });
            await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });

        } catch (error) {
            Alert.alert('خطأ في التصدير', error.message);
        } finally {
            setGeneratingPdf(false);
        }
    };

    // Fetch grade items for current course
    const fetchGradeItems = async () => {
        if (!selectedCourse) return;
        const { data } = await supabase.from('grade_items').select('*').eq('course_id', selectedCourse.id).order('created_at');
        setGradeItems(data || []);
    };

    // Export single grade item PDF
    const handleExportSingleGradeItemPDF = async () => {
        if (!selectedGradeItem) {
            Alert.alert('اختر بند', 'يرجى اختيار بند الدرجات أولاً.');
            return;
        }

        try {
            setGeneratingPdf(true);

            // Fetch students
            const { data: enrollments } = await supabase.from('enrollments').select(`student_id, students (id, name, university_id)`).eq('course_id', selectedCourse.id);
            const safeStudents = (enrollments || []).filter(e => e.students).map(e => e.students);

            if (safeStudents.length === 0) {
                Alert.alert('لا توجد بيانات', 'لم يتم العثور على طلاب.');
                return;
            }

            // Fetch grades for this item
            const { data: studentGrades } = await supabase.from('student_grades').select('*').eq('course_id', selectedCourse.id).eq('grade_item_id', selectedGradeItem.id);
            const safeGrades = studentGrades || [];

            const columns = [
                { header: 'الاسم', key: 'name' },
                { header: 'الرقم الجامعي', key: 'university_id' },
                { header: `الدرجة (${selectedGradeItem.max_score})`, key: 'score' }
            ];

            const reportData = safeStudents.map(student => {
                const grade = safeGrades.find(g => g.student_id === student.id);
                return {
                    name: truncateNameTo3Parts(student.name),
                    university_id: student.university_id,
                    score: grade ? grade.score : 0
                };
            });

            // Green icon for single item
            const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" style="transform: translateY(-5px);"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>`;

            const html = generatePDFTemplate(`تقرير درجات ${selectedGradeItem.name}`, iconSvg, '#10B981', columns, reportData);

            const { uri } = await Print.printToFileAsync({ html, base64: false });
            await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });

        } catch (error) {
            Alert.alert('خطأ في التصدير', error.message);
        } finally {
            setGeneratingPdf(false);
        }
    };

    const handleReportPress = async (report) => {
        if (report.id === 'attendance') setExpandedReport(expandedReport === 'attendance' ? null : 'attendance');
        else if (report.id === 'warnings') setExpandedReport(expandedReport === 'warnings' ? null : 'warnings');
        else if (report.id === 'grades') {
            setExpandedReport(expandedReport === 'grades' ? null : 'grades');
            if (expandedReport !== 'grades') fetchGradeItems(); // Fetch when opening
        }
        else Alert.alert('قريباً', `${report.title} - هذه الميزة قيد التطوير`);
    };

    const cycleType = () => {
        const types = ['all', 'lecture'];
        const structure = selectedCourse?.structure || 'lecture_section';
        if (structure.includes('section')) types.push('section');
        if (structure.includes('lab')) types.push('lab');
        setSessionType(types[(types.indexOf(sessionType) + 1) % types.length]);
    };

    const reportTypes = [
        { id: 'attendance', title: 'تقارير الحضور والغياب', icon: 'list', color: '#3b82f6', desc: 'سجلات الحضور التفصيلية' },
        { id: 'warnings', title: 'تقارير الإنذارات والحرمان', icon: 'warning', color: '#ef4444', desc: 'قوائم الطلاب المنذرين' },
        { id: 'grades', title: 'تقارير الدرجات', icon: 'book-outline', color: '#8B5CF6', desc: 'سجل أعمال السنة' },
    ];

    if (!selectedCourse) {
        return (
            <View style={styles.container}>
                <View style={styles.pinPageHeader}>
                    <View style={styles.headerIconContainer}>
                        <Ionicons name="document-text" size={24} color="#4f46e5" />
                    </View>
                    <View style={styles.headerTextContainer}>
                        <Text style={styles.pinPageTitle}>التقارير</Text>
                        <Text style={styles.pinPageSubtitle}>اختر مقرراً لعرض تقاريره</Text>
                    </View>
                </View>
                {loading ? <ActivityIndicator size="large" color="#4f46e5" style={{ marginTop: 40 }} /> : (
                    <ScrollView contentContainerStyle={styles.content}>
                        {courses.map(course => (
                            <TouchableOpacity key={course.id} style={styles.courseCard} onPress={() => setSelectedCourse(course)}>
                                <View style={styles.iconContainer}><Ionicons name="school" size={24} color="#4f46e5" /></View>
                                <View style={styles.courseInfo}>
                                    <Text style={styles.courseName}>{course.name}</Text>
                                    <Text style={styles.courseCode}>{course.code}</Text>
                                </View>
                                <Ionicons name="chevron-back" size={20} color="#cbd5e1" />
                            </TouchableOpacity>
                        ))}
                        {courses.length === 0 && <View style={styles.emptyState}><Ionicons name="documents-outline" size={64} color="#cbd5e1" /><Text style={styles.emptyText}>لا توجد مقررات</Text></View>}
                    </ScrollView>
                )}
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={[styles.pinPageHeader, { marginBottom: 16 }]}>
                <View style={styles.headerIconContainer}>
                    <Ionicons name="school" size={24} color="#4f46e5" />
                </View>
                <View style={styles.headerTextContainer}>
                    <Text style={styles.pinPageTitle} numberOfLines={1}>{selectedCourse.name}</Text>
                    <Text style={styles.pinPageSubtitle}>قائمة التقارير</Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedCourse(null)} style={[styles.headerIconContainer, { backgroundColor: '#f1f5f9' }]}>
                    <Ionicons name="arrow-forward" size={24} color="#64748b" />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.reportsGrid}>
                {reportTypes.map(report => (
                    <View key={report.id} style={styles.cardContainer}>
                        <TouchableOpacity style={[styles.reportCard, expandedReport === report.id && styles.reportCardActive]} onPress={() => handleReportPress(report)}>
                            <View style={[styles.reportIcon, { backgroundColor: report.color + '15' }]}><Ionicons name={report.icon} size={28} color={report.color} /></View>
                            <View style={{ flex: 1 }}><Text style={styles.reportTitle}>{report.title}</Text><Text style={styles.reportDesc}>{report.desc}</Text></View>
                            <Ionicons name={expandedReport === report.id ? "chevron-up" : "chevron-down"} size={20} color="#94a3b8" />
                        </TouchableOpacity>

                        {/* Attendance Section */}
                        {report.id === 'attendance' && expandedReport === 'attendance' && (
                            <View style={styles.filterSection}>
                                <View style={styles.filtersRow}>
                                    <View style={styles.filterItem}>
                                        <Text style={styles.filterLabel}>النوع</Text>
                                        <TouchableOpacity style={styles.dropdownControl} onPress={cycleType}><Ionicons name="chevron-down" size={16} color="#64748b" /><Text style={styles.dropdownText}>{getTypeLabel(sessionType)}</Text></TouchableOpacity>
                                    </View>
                                    <View style={styles.filterItem}>
                                        <Text style={styles.filterLabel}>الأسبوع</Text>
                                        <View style={styles.counterControl}>
                                            <TouchableOpacity onPress={() => setWeek(w => Math.min(w + 1, 15))} style={styles.counterBtn}><Ionicons name="add" size={16} color="#4f46e5" /></TouchableOpacity>
                                            <Text style={styles.counterValue}>الأسبوع {week}</Text>
                                            <TouchableOpacity onPress={() => setWeek(w => Math.max(w - 1, 1))} style={styles.counterBtn}><Ionicons name="remove" size={16} color="#4f46e5" /></TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                                <TouchableOpacity style={[styles.exportButton, generatingPdf && { opacity: 0.7 }]} onPress={handleExportAttendancePDF} disabled={generatingPdf}>
                                    {generatingPdf ? <ActivityIndicator size="small" color="#4f46e5" /> : <><Ionicons name="document-text-outline" size={18} color="#4f46e5" /><Text style={styles.exportButtonText}>تصدير PDF</Text></>}
                                </TouchableOpacity>
                            </View>
                        )}

                        {/* Warnings Section */}
                        {report.id === 'warnings' && expandedReport === 'warnings' && (
                            <View style={styles.filterSection}>
                                <Text style={styles.warningsHeader}>تصدير كشوف الطلاب حسب حالة الغياب (PDF).</Text>
                                <TouchableOpacity style={[styles.warningButton, { backgroundColor: '#fef3c7', borderColor: '#fbbf24' }]} onPress={() => openWarningExportModal('warning1')} disabled={generatingPdf}>
                                    <Ionicons name="document-text-outline" size={18} color="#d97706" /><Text style={[styles.warningButtonText, { color: '#92400e' }]}>إنذار أول</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.warningButton, { backgroundColor: '#fed7aa', borderColor: '#f97316' }]} onPress={() => openWarningExportModal('warning2')} disabled={generatingPdf}>
                                    <Ionicons name="document-text-outline" size={18} color="#ea580c" /><Text style={[styles.warningButtonText, { color: '#9a3412' }]}>إنذار ثاني</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.warningButton, { backgroundColor: '#1e293b', borderColor: '#0f172a' }]} onPress={() => openWarningExportModal('deprivation')} disabled={generatingPdf}>
                                    <Ionicons name="document-text-outline" size={18} color="#fff" /><Text style={[styles.warningButtonText, { color: '#fff' }]}>حرمان</Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {/* Grades Section */}
                        {report.id === 'grades' && expandedReport === 'grades' && (
                            <View style={styles.filterSection}>
                                <Text style={styles.warningsHeader}>تصدير سجل أعمال السنة بصيغة PDF.</Text>
                                <TouchableOpacity
                                    style={[styles.warningButton, { backgroundColor: '#ede9fe', borderColor: '#8B5CF6' }, generatingPdf && { opacity: 0.7 }]}
                                    onPress={handleExportGradesPDF}
                                    disabled={generatingPdf}
                                >
                                    {generatingPdf ? (
                                        <ActivityIndicator size="small" color="#8B5CF6" />
                                    ) : (
                                        <>
                                            <Ionicons name="document-text-outline" size={18} color="#7c3aed" />
                                            <Text style={[styles.warningButtonText, { color: '#5b21b6' }]}>سجل أعمال السنة الكامل (PDF)</Text>
                                        </>
                                    )}
                                </TouchableOpacity>

                                <Text style={styles.sectionLabel}>تقرير لبند محدد:</Text>

                                {/* Grade Item Picker */}
                                <TouchableOpacity
                                    style={styles.gradeDropdown}
                                    onPress={() => setGradeItemPickerOpen(!gradeItemPickerOpen)}
                                >
                                    <Ionicons name={gradeItemPickerOpen ? "chevron-up" : "chevron-down"} size={16} color="#64748b" />
                                    <Text style={styles.dropdownText}>
                                        {selectedGradeItem ? selectedGradeItem.name : 'اختر البند'}
                                    </Text>
                                </TouchableOpacity>

                                {/* Dropdown Items */}
                                {gradeItemPickerOpen && (
                                    <View style={styles.dropdownMenu}>
                                        {gradeItems.length === 0 ? (
                                            <Text style={styles.dropdownMenuItem}>لا توجد بنود درجات</Text>
                                        ) : (
                                            gradeItems.map(item => (
                                                <TouchableOpacity
                                                    key={item.id}
                                                    style={[styles.dropdownMenuItemBtn, selectedGradeItem?.id === item.id && styles.dropdownMenuItemSelected]}
                                                    onPress={() => { setSelectedGradeItem(item); setGradeItemPickerOpen(false); }}
                                                >
                                                    <Text style={[styles.dropdownMenuItemText, selectedGradeItem?.id === item.id && { color: '#8B5CF6', fontWeight: 'bold' }]}>
                                                        {item.name} ({item.max_score})
                                                    </Text>
                                                </TouchableOpacity>
                                            ))
                                        )}
                                    </View>
                                )}

                                {/* Export Single Item Button */}
                                <TouchableOpacity
                                    style={[styles.warningButton, { backgroundColor: '#d1fae5', borderColor: '#10b981', marginTop: 12 }, (!selectedGradeItem || generatingPdf) && { opacity: 0.5 }]}
                                    onPress={handleExportSingleGradeItemPDF}
                                    disabled={!selectedGradeItem || generatingPdf}
                                >
                                    {generatingPdf ? (
                                        <ActivityIndicator size="small" color="#10b981" />
                                    ) : (
                                        <>
                                            <Ionicons name="document-text-outline" size={18} color="#059669" />
                                            <Text style={[styles.warningButtonText, { color: '#047857' }]}>
                                                تحميل PDF {selectedGradeItem ? `(${selectedGradeItem.name})` : ''}
                                            </Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                ))}
            </ScrollView>

            {/* Warning Export Modal */}
            <Modal
                visible={warningExportModal.isOpen}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setWarningExportModal({ isOpen: false, warningType: null })}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>
                            {warningExportModal.warningType === 'warning1' && 'إنذار أول للغياب'}
                            {warningExportModal.warningType === 'warning2' && 'إنذار ثاني للغياب'}
                            {warningExportModal.warningType === 'deprivation' && 'حرمان من دخول الامتحان'}
                        </Text>
                        <Text style={styles.modalSubtitle}>اختر الأعمدة المراد تضمينها في التقرير:</Text>

                        {[
                            { id: 'name', label: 'الاسم' },
                            { id: 'university_id', label: 'الرقم الجامعي' },
                            { id: 'absences', label: 'عدد مرات الغياب' },
                            { id: 'percentage', label: 'نسبة الغياب' },
                            { id: 'status', label: 'الحالة' }
                        ].map(col => (
                            <TouchableOpacity
                                key={col.id}
                                style={styles.checkboxRow}
                                onPress={() => toggleWarningColumn(col.id)}
                            >
                                <View style={[styles.checkbox, selectedWarningColumns.includes(col.id) && styles.checkboxChecked]}>
                                    {selectedWarningColumns.includes(col.id) && <Ionicons name="checkmark" size={16} color="#fff" />}
                                </View>
                                <Text style={styles.checkboxLabel}>{col.label}</Text>
                            </TouchableOpacity>
                        ))}

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={styles.modalCancelBtn}
                                onPress={() => setWarningExportModal({ isOpen: false, warningType: null })}
                            >
                                <Text style={styles.modalCancelText}>إلغاء</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalExportBtn, generatingPdf && { opacity: 0.7 }]}
                                onPress={() => handleExportWarningPDF(warningExportModal.warningType)}
                                disabled={generatingPdf}
                            >
                                {generatingPdf ? (
                                    <ActivityIndicator size="small" color="#fff" />
                                ) : (
                                    <>
                                        <Ionicons name="document-text-outline" size={18} color="#fff" />
                                        <Text style={styles.modalExportText}>تصدير PDF</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc', paddingTop: Constants.statusBarHeight + 20 },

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
    content: { padding: 20 },
    courseCard: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
    iconContainer: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#eef2ff', justifyContent: 'center', alignItems: 'center', marginLeft: 16 },
    courseInfo: { flex: 1 },
    courseName: { fontSize: 16, fontFamily: 'Tajawal_700Bold', color: '#1e293b', textAlign: 'right', marginBottom: 4 },
    courseCode: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'right' },
    reportsGrid: { padding: 20, paddingBottom: 40 },
    cardContainer: { backgroundColor: '#fff', borderRadius: 20, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, elevation: 2, borderWidth: 1, borderColor: '#f1f5f9', overflow: 'hidden' },
    reportCard: { padding: 20, flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
    reportCardActive: { backgroundColor: '#f8fafc', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
    reportIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    reportTitle: { fontSize: 16, fontFamily: 'Tajawal_700Bold', color: '#1e293b', textAlign: 'right', marginBottom: 4 },
    reportDesc: { fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'right' },
    filterSection: { padding: 20, backgroundColor: '#fff' },
    filtersRow: { flexDirection: 'row-reverse', gap: 12, marginBottom: 20 },
    filterItem: { flex: 1 },
    filterLabel: { fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#64748b', marginBottom: 8, textAlign: 'right' },
    counterControl: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', height: 44, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 4 },
    counterBtn: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 8 },
    counterValue: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#1e293b' },
    dropdownControl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 12 },
    dropdownText: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#1e293b' },
    exportButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, backgroundColor: '#eef2ff', borderRadius: 12, borderWidth: 1, borderColor: '#c7d2fe' },
    exportButtonText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#4f46e5' },
    warningsHeader: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'center', marginBottom: 16 },
    warningButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 12, borderWidth: 1, marginBottom: 10 },
    warningButtonText: { fontSize: 14, fontFamily: 'Tajawal_700Bold' },
    sectionLabel: { fontSize: 12, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'right', marginTop: 10, marginBottom: 10 },
    gradeExportRow: { flexDirection: 'row-reverse', gap: 10 },
    gradeDropdown: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#fff' },
    pdfDownloadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16, height: 44, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#fff' },
    pdfDownloadText: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#16a34a' },
    emptyState: { alignItems: 'center', marginTop: 60 },
    emptyText: { marginTop: 12, fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#94a3b8' },
    // Modal Styles
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: '#fff', borderRadius: 20, padding: 24, width: '100%', maxWidth: 400 },
    modalTitle: { fontSize: 18, fontFamily: 'Tajawal_700Bold', color: '#1e293b', textAlign: 'center', marginBottom: 8 },
    modalSubtitle: { fontSize: 13, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'center', marginBottom: 20 },
    checkboxRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#e2e8f0', marginLeft: 12, justifyContent: 'center', alignItems: 'center' },
    checkboxChecked: { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
    checkboxLabel: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#374151', flex: 1, textAlign: 'right' },
    modalButtons: { flexDirection: 'row-reverse', gap: 12, marginTop: 24 },
    modalCancelBtn: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', justifyContent: 'center', alignItems: 'center' },
    modalCancelText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#64748b' },
    modalExportBtn: { flex: 1, height: 48, borderRadius: 12, backgroundColor: '#4f46e5', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    modalExportText: { fontSize: 14, fontFamily: 'Tajawal_700Bold', color: '#fff' },
    // Dropdown Menu Styles
    dropdownMenu: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, marginTop: 8, overflow: 'hidden' },
    dropdownMenuItem: { padding: 12, fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#64748b', textAlign: 'center' },
    dropdownMenuItemBtn: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
    dropdownMenuItemSelected: { backgroundColor: '#ede9fe' },
    dropdownMenuItemText: { fontSize: 14, fontFamily: 'Tajawal_500Medium', color: '#374151', textAlign: 'right' }
});
