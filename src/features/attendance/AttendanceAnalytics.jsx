import React, { useState, useEffect, useRef } from 'react';
import { BarChart, PieChart, LineChart, Activity, Search, Settings, Users, BookOpen, GraduationCap, Briefcase, FileText, UserCheck, ChevronDown, Upload, Loader2, RefreshCw, CheckCircle, Database, Trash2, Download, CalendarDays, Layers, FolderOpen, Package } from 'lucide-react';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { fetchCourses } from '../../lib/api/courses';
import CustomSelect from '../../components/ui/CustomSelect';
import { processExcelFile, generateCleanedExcel } from '../../utils/excelProcessor';
import { generatePDF } from '../../utils/pdfGenerator.jsx';
import { getEffectiveUserId } from '../../lib/impersonation';
import { saveToCache, loadFromCache } from '../../utils/cache';
import StudentSatisfaction from '../surveys/StudentSatisfaction';
import { useToast } from '../../contexts/ToastContext';
import { useData } from '../../contexts/DataContext';
import { saveSurveyResult, getSurveyResults, getUniqueDepartments, getUniqueAcademicYears } from '../../lib/api/surveyResults';
import { useCourseEvaluation } from '../../contexts/CourseEvaluationContext';

// Custom Spinner
const SmoothSpinner = ({ className }) => (
    <div className={className} style={{
        animation: 'spin 1s linear infinite',
        willChange: 'transform'
    }}>
        <Loader2 className="w-full h-full" />
        <style>{`
            @keyframes spin {
                from { transform: rotate(0deg); }
                to { transform: rotate(360deg); }
            }
        `}</style>
    </div>
);

const AttendanceAnalytics = ({ courseId: propCourseId }) => {
    const { addToast } = useToast();
    const { courses: globalCourses, loadCourses: loadGlobalCourses } = useData();
    const initialLoadDone = useRef(false);

    const [courses, setCourses] = useState([]);
    const [selectedCourseId, setSelectedCourseId] = useState(propCourseId || null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(() => {
        return localStorage.getItem('analytics_activeTab') || 'course_evaluation';
    });

    // Course Evaluation State (From Context)
    const {
        step, setStep,
        processingSteps, setProcessingSteps,
        fileData, setFileData,
        logoBase64, setLogoBase64,
        isGeneratingPdf, setIsGeneratingPdf,
        noAssistant, setNoAssistant,
        noLab, setNoLab,
        templateData, setTemplateData,
        showTemplateManager, setShowTemplateManager,
        matchedCourse, setMatchedCourse,
        formData, setFormData
    } = useCourseEvaluation();

    const TEMPLATE_STORAGE_KEY = 'course_evaluation_template_data';

    // 3-Year Report State
    const [reportMode, setReportMode] = useState(() => {
        return localStorage.getItem('analytics_reportMode') || 'new';
    }); // 'new' or 'comparison'
    const [comparisonFilters, setComparisonFilters] = useState({
        department: '',
        semester: '',
        year1: '',
        year2: '',
        year3: ''
    });
    const [comparisonData, setComparisonData] = useState([]);
    const [isLoadingComparison, setIsLoadingComparison] = useState(false);
    const [availableDepartments, setAvailableDepartments] = useState([]);
    const [availableYears, setAvailableYears] = useState([]);
    const [showHistoricalManager, setShowHistoricalManager] = useState(false);

    // Batch Processing State
    const [batchMode, setBatchMode] = useState(false);
    const [batchFiles, setBatchFiles] = useState([]);
    const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, currentFile: '' });
    const [isBatchProcessing, setIsBatchProcessing] = useState(false);
    const [batchDepartment, setBatchDepartment] = useState('');

    // Pagination State for Template Data Table
    const [templatePage, setTemplatePage] = useState(1);
    const [templateRowsPerPage, setTemplateRowsPerPage] = useState(5);

    // Settings State
    const [settings, setSettings] = useState({
        universityName: '',
        collegeName: '',
        logo: null,
        primaryColor: '#4f46e5', // Default indigo-600
        chartType: 'bar' // bar, line, pie
    });

    const handleSettingsChange = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    const handleSettingsLogoUpload = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (evt) => handleSettingsChange('logo', evt.target.result);
            reader.readAsDataURL(file);
        }
    };

    // Save activeTab to localStorage whenever it changes
    useEffect(() => {
        localStorage.setItem('analytics_activeTab', activeTab);
    }, [activeTab]);

    // Save reportMode to localStorage
    useEffect(() => {
        localStorage.setItem('analytics_reportMode', reportMode);
    }, [reportMode]);

    // Protect against accidental navigation/refresh during processing
    useEffect(() => {
        const handleBeforeUnload = (e) => {
            if (isBatchProcessing || isGeneratingPdf || (step === 'processing' && !fileData)) {
                e.preventDefault();
                e.returnValue = 'جاري معالجة الملفات، هل أنت متأكد من المغادرة؟';
                return e.returnValue;
            }
        };

        if (isBatchProcessing || isGeneratingPdf || step === 'processing') {
            window.addEventListener('beforeunload', handleBeforeUnload);
        }

        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isBatchProcessing, isGeneratingPdf, step, fileData]);

    // Download empty template Excel file
    const handleDownloadTemplate = () => {
        const templateRows = [
            ['اسم المقرر', 'كود المقرر', 'أستاذ المقرر', 'عضو الهيئة المعاونة', 'القسم العلمي', 'القائم بالمراجعة', 'يوجد معمل'],
            ['Applied Statistics', 'STA302', 'د. رويدا علي', 'احمد ابراهيم', 'بيزنس تكنولوجي', 'سالم عادل', 'نعم'],
            ['Corporate Finance', 'FIN302', 'د. رويدا علي', 'احمد ابراهيم', 'بيزنس تكنولوجي', 'سالم عادل', 'لا'],
            ['', '', '', '', '', '', ''],
            ['', '', '', '', '', '', ''],
        ];

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(templateRows);

        ws['!cols'] = [
            { wch: 30 },
            { wch: 15 },
            { wch: 25 },
            { wch: 25 },
            { wch: 20 },
            { wch: 25 },
            { wch: 12 },  // يوجد معمل
        ];

        if (!ws['!views']) ws['!views'] = [];
        if (!ws['!views'][0]) ws['!views'][0] = {};
        ws['!views'][0].rightToLeft = true;
        wb.Workbook = { Views: [{ RTL: true }] };

        XLSX.utils.book_append_sheet(wb, ws, 'بيانات المقررات');

        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
        const uri = 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + wbout;

        const anchor = document.createElement('a');
        anchor.href = uri;
        anchor.download = 'template_course_data.xlsx';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
    };

    // Handle template file upload
    const handleTemplateUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            const data = await file.arrayBuffer();
            const workbook = XLSX.read(data, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

            const courses = jsonData.slice(1)
                .filter(row => row[0] && row[0].toString().trim() !== '' && !row[0].toString().includes('مثال'))
                .map(row => {
                    const hasLabValue = row[6]?.toString().trim().toLowerCase() || '';
                    // Explicitly check for positive values: نعم, yes, 1, true
                    // All other values (including لا, no, 0, false, empty) mean no lab
                    const hasLab = hasLabValue === 'نعم' || hasLabValue === 'yes' || hasLabValue === '1' || hasLabValue === 'true';
                    console.log(`Course: ${row[0]}, hasLabValue: "${hasLabValue}", hasLab: ${hasLab}`);
                    return {
                        courseName: row[0]?.toString().trim() || '',
                        courseCode: row[1]?.toString().trim() || '',
                        instructor: row[2]?.toString().trim() || '',
                        assistant: row[3]?.toString().trim() || '',
                        department: row[4]?.toString().trim() || '',
                        reviewer: row[5]?.toString().trim() || '',
                        hasLab: hasLab
                    };
                });

            if (courses.length > 0) {
                setTemplateData(courses);
                addToast(`تم رفع ${courses.length} مقرر بنجاح!`, 'success');
            } else {
                addToast('لم يتم العثور على بيانات صالحة في الملف', 'warning');
            }
        } catch (err) {
            console.error('Error reading template:', err);
            addToast('حدث خطأ أثناء قراءة الملف', 'error');
        }

        e.target.value = '';
    };

    // Clear all template data
    const handleClearTemplateData = () => {
        if (confirm('هل أنت متأكد من حذف جميع بيانات المقررات؟')) {
            setTemplateData([]);
            localStorage.removeItem(TEMPLATE_STORAGE_KEY);
            addToast('تم حذف جميع البيانات', 'success');
        }
    };

    // Download Template for Historical Data Import
    const handleDownloadHistoricalTemplate = () => {
        const templateRows = [
            ['اسم المقرر', 'كود المقرر', 'القسم العلمي', 'أستاذ المقرر', 'السنة الأكاديمية', 'الفصل الدراسي', 'آراء عامة (%)', 'أستاذ المقرر (%)', 'المحاضرات (%)', 'المدرجات/القاعات (%)', 'المعامل (%)', 'الهيئة المعاونة (%)', 'مخرجات التعلم (%)', 'نظام التقويم (%)'],
            ['Applied Statistics', 'STA302', 'بيزنس تكنولوجي', 'د. رويدا علي', '2023/2024', 'Fall', '85', '78', '90', '82', '88', '75', '92', '80'],
            ['', '', '', '', '', '', '', '', '', '', '', '', '', ''],
        ];

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(templateRows);

        ws['!cols'] = [
            { wch: 30 }, // اسم المقرر
            { wch: 12 }, // كود المقرر
            { wch: 20 }, // القسم
            { wch: 20 }, // أستاذ المقرر
            { wch: 15 }, // السنة
            { wch: 12 }, // الفصل
            { wch: 12 }, // المحور 1
            { wch: 12 }, // المحور 2
            { wch: 12 }, // المحور 3
            { wch: 12 }, // المحور 4
            { wch: 12 }, // المحور 5
            { wch: 12 }, // المحور 6
            { wch: 12 }, // المحور 7
            { wch: 12 }, // المحور 8
        ];

        if (!ws['!views']) ws['!views'] = [];
        if (!ws['!views'][0]) ws['!views'][0] = {};
        ws['!views'][0].rightToLeft = true;
        wb.Workbook = { Views: [{ RTL: true }] };

        XLSX.utils.book_append_sheet(wb, ws, 'بيانات تاريخية');

        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
        const uri = 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + wbout;

        const anchor = document.createElement('a');
        anchor.href = uri;
        anchor.download = 'template_historical_data.xlsx';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
    };

    // Import Historical Data from Excel
    const handleImportHistoricalData = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            const data = await file.arrayBuffer();
            const workbook = XLSX.read(data, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

            const records = jsonData.slice(1)
                .filter(row => row[0] && row[0].toString().trim() !== '' && !row[0].toString().includes('مثال'))
                .map(row => ({
                    survey_type: 'course_evaluation',
                    course_name: row[0]?.toString().trim() || '',
                    course_code: row[1]?.toString().trim() || '',
                    department: row[2]?.toString().trim() || '',
                    instructor: row[3]?.toString().trim() || '',
                    academic_year: row[4]?.toString().trim() || '',
                    semester: row[5]?.toString().trim() || '',
                    axis_results: {
                        axis_1: parseFloat(row[6]) || 0,
                        axis_2: parseFloat(row[7]) || 0,
                        axis_3: parseFloat(row[8]) || 0,
                        axis_4: parseFloat(row[9]) || 0,
                        axis_5: parseFloat(row[10]) || 0,
                        axis_6: parseFloat(row[11]) || 0,
                        axis_7: parseFloat(row[12]) || 0,
                        axis_8: parseFloat(row[13]) || 0,
                    }
                }));

            if (records.length > 0) {
                let successCount = 0;
                let errorCount = 0;

                for (const record of records) {
                    try {
                        // Calculate overall score
                        const axisValues = Object.values(record.axis_results).filter(v => v > 0);
                        const overallScore = axisValues.length > 0
                            ? Math.round((axisValues.reduce((a, b) => a + b, 0) / axisValues.length) * 100) / 100
                            : 0;

                        await saveSurveyResult({
                            ...record,
                            overall_score: overallScore
                        });
                        successCount++;
                    } catch (err) {
                        console.error('Error saving record:', err);
                        errorCount++;
                    }
                }

                if (successCount > 0) {
                    addToast(`تم استيراد ${successCount} سجل بنجاح!`, 'success');
                }
                if (errorCount > 0) {
                    addToast(`فشل استيراد ${errorCount} سجل`, 'warning');
                }
            } else {
                addToast('لم يتم العثور على بيانات صالحة في الملف', 'warning');
            }
        } catch (err) {
            console.error('Error importing historical data:', err);
            addToast('حدث خطأ أثناء استيراد البيانات', 'error');
        }

        e.target.value = '';
    };

    // Load available departments and years for comparison
    const loadComparisonOptions = async () => {
        try {
            const [depts, years] = await Promise.all([
                getUniqueDepartments(),
                getUniqueAcademicYears()
            ]);
            setAvailableDepartments(depts);
            setAvailableYears(years);
        } catch (err) {
            console.error('Error loading comparison options:', err);
        }
    };

    // Load options when switching to comparison mode
    useEffect(() => {
        if (reportMode === 'comparison') {
            loadComparisonOptions();
        }
    }, [reportMode]);

    // Generate comparison report
    const handleGenerateComparisonReport = async () => {
        const { department, semester, year1, year2, year3 } = comparisonFilters;

        if (!department || !semester || !year1 || !year2 || !year3) {
            addToast('يرجى اختيار القسم والفصل الدراسي و 3 سنوات أكاديمية', 'warning');
            return;
        }

        setIsLoadingComparison(true);
        try {
            const results = await getSurveyResults({
                survey_type: 'course_evaluation',
                department: department,
                semester: semester,
                academic_years: [year1, year2, year3]
            });

            // Group by course
            const grouped = {};
            results.forEach(r => {
                const key = r.course_code || r.course_name;
                if (!grouped[key]) {
                    grouped[key] = {
                        course_name: r.course_name,
                        course_code: r.course_code,
                        years: {}
                    };
                }
                grouped[key].years[r.academic_year] = r.axis_results;
            });

            setComparisonData(Object.values(grouped));

            if (Object.keys(grouped).length === 0) {
                addToast('لا توجد بيانات للفلاتر المحددة', 'warning');
            }
        } catch (err) {
            console.error('Error generating comparison:', err);
            addToast('حدث خطأ أثناء إنشاء التقرير', 'error');
        } finally {
            setIsLoadingComparison(false);
        }
    };

    // Export comparison table to Excel
    const handleExportComparisonExcel = () => {
        if (comparisonData.length === 0) return;

        const axisNames = ['آراء عامة', 'أستاذ المقرر', 'المحاضرات', 'المدرجات/القاعات', 'المعامل', 'الهيئة المعاونة', 'مخرجات التعلم', 'نظام التقويم'];
        const { year1, year2, year3, department } = comparisonFilters;

        // Build header rows
        const headerRow1 = ['اسم المقرر', 'الكود'];
        const headerRow2 = ['', ''];

        axisNames.forEach(axis => {
            headerRow1.push(axis, '', '');
            headerRow2.push(year1, year2, year3);
        });

        // Build data rows
        const dataRows = comparisonData.map(course => {
            const row = [course.course_name, course.course_code];
            for (let i = 1; i <= 8; i++) {
                row.push(
                    course.years[year1]?.[`axis_${i}`]?.toFixed(1) || '-',
                    course.years[year2]?.[`axis_${i}`]?.toFixed(1) || '-',
                    course.years[year3]?.[`axis_${i}`]?.toFixed(1) || '-'
                );
            }
            return row;
        });

        const allRows = [headerRow1, headerRow2, ...dataRows];

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(allRows);

        // Merge cells for axis headers
        ws['!merges'] = [];
        let colIndex = 2;
        for (let i = 0; i < 8; i++) {
            ws['!merges'].push({ s: { r: 0, c: colIndex }, e: { r: 0, c: colIndex + 2 } });
            colIndex += 3;
        }

        // RTL
        if (!ws['!views']) ws['!views'] = [];
        if (!ws['!views'][0]) ws['!views'][0] = {};
        ws['!views'][0].rightToLeft = true;
        wb.Workbook = { Views: [{ RTL: true }] };

        XLSX.utils.book_append_sheet(wb, ws, 'تقرير المقارنة');

        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
        const uri = 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + wbout;

        const anchor = document.createElement('a');
        anchor.href = uri;
        anchor.download = `comparison_report_${department}_${year1}-${year2}-${year3}.xlsx`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);

        addToast('تم تحميل التقرير بنجاح', 'success');
    };

    // Export comparison table to PDF (Landscape)
    const handleExportComparisonPDF = async () => {
        if (comparisonData.length === 0) return;

        const { jsPDF } = await import('jspdf');
        const html2canvas = (await import('html2canvas')).default;

        const { year1, year2, year3, department } = comparisonFilters;
        const axisNames = ['آراء عامة', 'أستاذ المقرر', 'المحاضرات', 'المدرجات', 'المعامل', 'الهيئة المعاونة', 'المخرجات', 'التقويم'];

        // Create HTML for PDF
        const container = document.createElement('div');
        container.style.cssText = 'position: absolute; left: -9999px; top: 0; width: 1100px; direction: rtl; font-family: Tajawal, sans-serif; background: white; padding: 20px;';

        container.innerHTML = `
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');
                * { font-family: 'Tajawal', sans-serif; }
            </style>
            <div style="text-align: center; margin-bottom: 20px;">
                <h2 style="color: #6366f1; margin: 0;">تقرير مقارنة 3 سنوات</h2>
                <p style="color: #64748b; margin: 5px 0;">القسم: ${department}</p>
                <p style="color: #64748b; margin: 5px 0;">السنوات: ${year1} | ${year2} | ${year3}</p>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 9px; direction: rtl; margin-top: -6px;">
                <tr style="background: #fecaca;">
                    <td style="border: 1px solid #e5e7eb; border-bottom: none; padding: 2px 8px 11px 8px; text-align: center; font-weight: bold; font-size: 11px;">اسم المقرر</td>
                    <td style="border: 1px solid #e5e7eb; border-bottom: none; padding: 2px 8px 11px 8px; text-align: center; font-weight: bold; font-size: 11px;">كود المقرر</td>
                    ${axisNames.map(a => `<td colspan="3" style="border: 1px solid #e5e7eb; padding: 2px 8px 11px 8px; text-align: center; font-weight: bold; font-size: 10px;">${a}</td>`).join('')}
                </tr>
                <tr style="background: #fee2e2;">
                    <td style="border: 1px solid #e5e7eb; border-top: none; padding: 0px 6px 9px 6px; text-align: center; font-size: 9px; background: #fecaca;"></td>
                    <td style="border: 1px solid #e5e7eb; border-top: none; padding: 0px 6px 9px 6px; text-align: center; font-size: 9px; background: #fecaca;"></td>
                    ${[...Array(8)].map(() => `
                        <td style="border: 1px solid #e5e7eb; padding: 0px 6px 9px 6px; text-align: center; font-size: 9px;">${year1?.split('/')[0]}</td>
                        <td style="border: 1px solid #e5e7eb; padding: 0px 6px 9px 6px; text-align: center; font-size: 9px;">${year2?.split('/')[0]}</td>
                        <td style="border: 1px solid #e5e7eb; padding: 0px 6px 9px 6px; text-align: center; font-size: 9px;">${year3?.split('/')[0]}</td>
                    `).join('')}
                </tr>
                <tbody>
                    ${comparisonData.map((course, idx) => `
                        <tr style="background: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                            <td style="border: 1px solid #cbd5e1; padding: 0px 6px 9px 6px; text-align: right;">${course.course_name}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 0px 6px 9px 6px; text-align: center;">${course.course_code}</td>
                            ${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `
                                <td style="border: 1px solid #cbd5e1; padding: 0px 4px 9px 4px; text-align: center; font-size: 9px;">${course.years[year1]?.[`axis_${n}`]?.toFixed(0) || '-'}%</td>
                                <td style="border: 1px solid #cbd5e1; padding: 0px 4px 9px 4px; text-align: center; font-size: 9px;">${course.years[year2]?.[`axis_${n}`]?.toFixed(0) || '-'}%</td>
                                <td style="border: 1px solid #cbd5e1; padding: 0px 4px 9px 4px; text-align: center; font-size: 9px;">${course.years[year3]?.[`axis_${n}`]?.toFixed(0) || '-'}%</td>
                            `).join('')}
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div style="margin-top: 20px; text-align: center; color: #94a3b8; font-size: 10px;">
                تم الإنشاء بواسطة Edumatrix | © Ahmed Ibrahim
            </div>
        `;

        document.body.appendChild(container);

        try {
            const canvas = await html2canvas(container, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });

            const pdf = new jsPDF('l', 'mm', 'a4'); // Landscape
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            const pdfWidth = 297;
            const pdfHeight = 210;
            const imgWidth = canvas.width;
            const imgHeight = canvas.height;
            const ratio = Math.min(pdfWidth / (imgWidth / 2), pdfHeight / (imgHeight / 2));
            const x = (pdfWidth - (imgWidth / 2) * ratio) / 2;
            const y = 10;

            pdf.addImage(imgData, 'JPEG', x, y, (imgWidth / 2) * ratio, (imgHeight / 2) * ratio);
            pdf.save(`comparison_report_${department}_${year1}-${year2}-${year3}.pdf`);

            addToast('تم تحميل PDF بنجاح', 'success');
        } catch (err) {
            console.error('Error generating PDF:', err);
            addToast('حدث خطأ أثناء إنشاء PDF', 'error');
        } finally {
            document.body.removeChild(container);
        }
    };

    // Find matching course from template (by code first, then by name)
    const findMatchingCourse = (courseName, courseCode) => {
        if (templateData.length === 0) return null;

        const normalizedName = courseName?.toString().trim().toLowerCase() || '';
        const normalizedCode = courseCode?.toString().trim().toLowerCase() || '';

        if (normalizedCode) {
            let match = templateData.find(course =>
                course.courseCode.toLowerCase() === normalizedCode
            );
            if (match) return match;
        }

        if (normalizedName) {
            let match = templateData.find(course =>
                course.courseName.toLowerCase() === normalizedName
            );
            if (match) return match;
        }

        if (normalizedName) {
            let match = templateData.find(course =>
                normalizedName.includes(course.courseName.toLowerCase()) ||
                course.courseName.toLowerCase().includes(normalizedName)
            );
            if (match) return match;
        }

        return null;
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setStep('processing');
        setProcessingSteps([]);

        const addStep = (text) => setProcessingSteps(prev => [...prev, text]);

        try {
            addStep("جاري قراءة الملف...");
            const { jsonData, capturedHeaderData, worksheet, finalData, page5Data, page6Data, page7Data, page8Data, page9Data, page10Data, page11Data, page12Data } = await processExcelFile(file);

            setTimeout(() => addStep("تم فك دمج الخلايا"), 500);
            setTimeout(() => addStep("جاري تجهيز البيانات الاساسية"), 1000);

            // Try to find matching course from template (using code first, then name)
            const courseName = capturedHeaderData.B10 || '';
            const courseCode = capturedHeaderData.D10 || '';
            const matched = findMatchingCourse(courseName, courseCode);

            // Extract academic year and semester from Excel
            const academicYearFromExcel = capturedHeaderData.J18 || '';
            const semesterRaw = capturedHeaderData.J20 || '';

            // Convert semester to match select options
            let semesterFromExcel = '';
            if (semesterRaw.toLowerCase().includes('fall') || semesterRaw.includes('خريف')) {
                semesterFromExcel = 'Fall';
            } else if (semesterRaw.toLowerCase().includes('spring') || semesterRaw.includes('ربيع')) {
                semesterFromExcel = 'Spring';
            }

            if (matched) {
                setTimeout(() => addStep(`✓ تم العثور على بيانات "${matched.courseCode ? matched.courseCode + ' - ' : ''}${matched.courseName}" في قاعدة البيانات`), 1200);
            }

            setTimeout(() => {
                setFileData({ jsonData, worksheet, finalData, page5Data, page6Data, page7Data, page8Data, page9Data, page10Data, page11Data, page12Data });
                setMatchedCourse(matched);

                // Auto-fill form data from template if match found
                if (matched) {
                    setFormData({
                        department: matched.department || '',
                        instructor: matched.instructor || '',
                        assistant: matched.assistant || '',
                        courseName: courseName,
                        reviewer: matched.reviewer || '',
                        academicYear: academicYearFromExcel,
                        semester: semesterFromExcel
                    });
                    // Auto-check "no assistant" if assistant is empty or "لا يوجد"
                    if (!matched.assistant || matched.assistant === 'لا يوجد') {
                        setNoAssistant(true);
                    }
                    // Auto-set noLab based on hasLab from template
                    // If hasLab is false, then noLab should be true (no lab for this course)
                    console.log(`Matched course hasLab: ${matched.hasLab}, setting noLab to: ${!matched.hasLab}`);
                    setNoLab(!matched.hasLab);
                } else {
                    setFormData({
                        department: '',
                        instructor: '',
                        assistant: '',
                        courseName: courseName,
                        reviewer: '',
                        academicYear: academicYearFromExcel,
                        semester: semesterFromExcel
                    });
                }
                setStep('verification');
            }, 1500);

        } catch (err) {
            console.error(err);
            addToast("حدث خطأ أثناء معالجة الملف", "error");
            setStep('upload');
        }
    };

    const handleLogoUpload = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (evt) => setLogoBase64(evt.target.result);
            reader.readAsDataURL(file);
        }
    };

    const handleConfirmData = () => {
        setStep('download');
    };

    const handleDownloadPDF = async () => {
        if (!fileData) return;
        setIsGeneratingPdf(true);
        try {
            const capturedHeaderData = {
                A8: formData.department,
                F10: formData.instructor,
                B10: formData.courseName,
                Assistant: noAssistant ? "لا يوجد" : formData.assistant,
                D10: fileData.jsonData[23]?.[3] || '',
                F26: fileData.jsonData[25]?.[5] || '0',
                L26: fileData.jsonData[25]?.[11] || '0',
                J18: fileData.jsonData[17]?.[9] || '',
                J20: fileData.jsonData[19]?.[9] || ''
            };

            await generatePDF(
                fileData.jsonData,
                capturedHeaderData,
                logoBase64,
                fileData.finalData,
                fileData.page5Data,
                fileData.page6Data,
                fileData.page7Data,
                fileData.page8Data,
                fileData.page9Data,
                fileData.page10Data,
                fileData.page11Data,
                fileData.page12Data,
                noAssistant,
                noLab,
                formData.reviewer
            );

            // Calculate axis results for saving
            const calculateAxisAverage = (data) => {
                if (!data || data.length === 0) return 0;
                let totalPercent = 0;
                let count = 0;
                let startIndex = 0;
                const firstCell = data[0]?.[0] ? data[0][0].toString().trim() : "";
                if (firstCell === "العبــارات") startIndex = 2;

                for (let r = startIndex; r < data.length; r++) {
                    const row = data[r];
                    if (row) {
                        let percentStr = row[12] ? row[12].toString() : "0";
                        percentStr = percentStr.replace('%', '');
                        const percentVal = parseFloat(percentStr);
                        if (!isNaN(percentVal)) {
                            totalPercent += percentVal;
                            count++;
                        }
                    }
                }
                return count > 0 ? Math.round((totalPercent / count) * 100) / 100 : 0;
            };

            // Calculate results for all axes
            const axisResults = {
                axis_1: calculateAxisAverage(fileData.finalData), // آراء عامة
                axis_2: calculateAxisAverage(fileData.page5Data), // أستاذ المقرر
                axis_3: calculateAxisAverage(fileData.page6Data), // المحاضرات
                axis_4: calculateAxisAverage(fileData.page7Data), // المدرجات/القاعات
                axis_5: calculateAxisAverage(fileData.page8Data), // المعامل
                axis_6: calculateAxisAverage(fileData.page9Data), // الهيئة المعاونة
                axis_7: calculateAxisAverage(fileData.page10Data), // مخرجات التعلم
                axis_8: calculateAxisAverage(fileData.page11Data), // نظام التقويم
            };

            // Calculate overall score
            const axisValues = Object.values(axisResults).filter(v => v > 0);
            const overallScore = axisValues.length > 0
                ? Math.round((axisValues.reduce((a, b) => a + b, 0) / axisValues.length) * 100) / 100
                : 0;

            // Get course code from the Excel data
            const courseCode = fileData.jsonData[23]?.[3]?.toString().match(/\(([^)]+)\)/)?.[1] || '';

            // Save to database
            try {
                await saveSurveyResult({
                    survey_type: 'course_evaluation',
                    academic_year: formData.academicYear,
                    semester: formData.semester,
                    department: formData.department,
                    course_name: formData.courseName,
                    course_code: courseCode,
                    instructor: formData.instructor,
                    axis_results: axisResults,
                    overall_score: overallScore
                });
                addToast("تم حفظ نتائج التقييم في قاعدة البيانات", "success");
            } catch (saveError) {
                console.error('Error saving survey result:', saveError);
                addToast("تم إنشاء التقرير لكن فشل الحفظ في قاعدة البيانات", "warning");
            }

        } catch (err) {
            addToast("فشل إنشاء PDF", "error");
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    const resetProcess = () => {
        setStep('upload');
        setFileData(null);
        setLogoBase64(null);
        setProcessingSteps([]);
        setFormData({ department: '', instructor: '', assistant: '', courseName: '', reviewer: '', academicYear: '', semester: '' });
        setNoAssistant(false);
        setNoLab(false);
        setMatchedCourse(null);
        // Clear localStorage
        localStorage.removeItem('analytics_step');
        localStorage.removeItem('analytics_fileData');
        localStorage.removeItem('analytics_formData');
        localStorage.removeItem('analytics_isGeneratingPdf');
        // Reset batch mode
        setBatchMode(false);
        setBatchFiles([]);
        setBatchProgress({ current: 0, total: 0, currentFile: '' });
    };

    // Handle folder upload for batch processing
    const handleFolderUpload = (e) => {
        const files = Array.from(e.target.files || []);
        // Filter only Excel files
        const excelFiles = files.filter(f =>
            f.name.endsWith('.xlsx') || f.name.endsWith('.xls')
        );

        if (excelFiles.length === 0) {
            addToast('لم يتم العثور على ملفات Excel في الفولدر', 'warning');
            return;
        }

        setBatchFiles(excelFiles);
        setBatchMode(true);
        addToast(`تم العثور على ${excelFiles.length} ملف Excel`, 'success');
    };

    // Process all files and generate ZIP
    const handleBatchProcess = async () => {
        if (batchFiles.length === 0 || !batchDepartment) {
            addToast('يرجى اختيار القسم وتحميل الملفات', 'warning');
            return;
        }

        setIsBatchProcessing(true);
        const zip = new JSZip();
        const pdfFolder = zip.folder('تقارير_PDF');

        setBatchProgress({ current: 0, total: batchFiles.length, currentFile: '' });

        // Get saved data from localStorage
        const savedFormData = JSON.parse(localStorage.getItem('analytics_formData') || '{}');

        for (let i = 0; i < batchFiles.length; i++) {
            const file = batchFiles[i];
            setBatchProgress({ current: i + 1, total: batchFiles.length, currentFile: file.name });

            try {
                // Process the Excel file
                const { jsonData, capturedHeaderData, worksheet, finalData, page5Data, page6Data, page7Data, page8Data, page9Data, page10Data, page11Data, page12Data } = await processExcelFile(file);

                // Extract course info
                const courseName = capturedHeaderData.B10 || file.name.replace(/\.[^/.]+$/, '');
                const courseCode = capturedHeaderData.D10 || '';
                const academicYearFromExcel = capturedHeaderData.J18 || savedFormData.academicYear || '';

                // Convert semester
                const semesterRaw = capturedHeaderData.J20 || '';
                let semesterFromExcel = savedFormData.semester || '';
                if (semesterRaw.toLowerCase().includes('fall') || semesterRaw.includes('خريف')) {
                    semesterFromExcel = 'Fall';
                } else if (semesterRaw.toLowerCase().includes('spring') || semesterRaw.includes('ربيع')) {
                    semesterFromExcel = 'Spring';
                }

                // Find template match
                const matched = findMatchingCourse(courseName, courseCode);

                // Build header data
                const headerData = {
                    A8: batchDepartment,
                    F10: matched?.instructor || savedFormData.instructor || '',
                    B10: courseName,
                    Assistant: matched?.assistant || savedFormData.assistant || 'لا يوجد',
                    D10: courseCode,
                    F26: jsonData[25]?.[5] || '0',
                    L26: jsonData[25]?.[11] || '0',
                    J18: academicYearFromExcel,
                    J20: semesterFromExcel
                };

                const noAssistantFlag = !matched?.assistant || matched?.assistant === 'لا يوجد';
                // If hasLab is false (or undefined), noLab should be true
                const noLabFlag = matched ? !matched.hasLab : false;
                console.log(`Batch: ${courseName}, hasLab: ${matched?.hasLab}, noLabFlag: ${noLabFlag}`);

                // Generate PDF as blob
                const pdfBlob = await generatePDF(
                    jsonData,
                    headerData,
                    logoBase64,
                    finalData,
                    page5Data,
                    page6Data,
                    page7Data,
                    page8Data,
                    page9Data,
                    page10Data,
                    page11Data,
                    page12Data,
                    noAssistantFlag,
                    noLabFlag, // Use template's hasLab value
                    matched?.reviewer || savedFormData.reviewer || '',
                    true // returnBlob - will need to modify generatePDF to support this
                );

                // Add PDF to ZIP
                const pdfFileName = `${courseCode || courseName}_report.pdf`;
                if (pdfBlob instanceof Blob) {
                    pdfFolder.file(pdfFileName, pdfBlob);
                }

                // Save to database
                const calculateAxisAverage = (data) => {
                    if (!data || data.length === 0) return 0;
                    let totalPercent = 0;
                    let count = 0;
                    let startIndex = 0;
                    const firstCell = data[0]?.[0] ? data[0][0].toString().trim() : "";
                    if (firstCell === "العبــارات") startIndex = 2;

                    for (let r = startIndex; r < data.length; r++) {
                        const row = data[r];
                        if (row) {
                            let percentStr = row[12] ? row[12].toString() : "0";
                            percentStr = percentStr.replace('%', '');
                            const percentVal = parseFloat(percentStr);
                            if (!isNaN(percentVal)) {
                                totalPercent += percentVal;
                                count++;
                            }
                        }
                    }
                    return count > 0 ? Math.round((totalPercent / count) * 100) / 100 : 0;
                };

                const axisResults = {
                    axis_1: calculateAxisAverage(finalData),
                    axis_2: calculateAxisAverage(page5Data),
                    axis_3: calculateAxisAverage(page6Data),
                    axis_4: calculateAxisAverage(page7Data),
                    axis_5: calculateAxisAverage(page8Data),
                    axis_6: calculateAxisAverage(page9Data),
                    axis_7: calculateAxisAverage(page10Data),
                    axis_8: calculateAxisAverage(page11Data),
                };

                const axisValues = Object.values(axisResults).filter(v => v > 0);
                const overallScore = axisValues.length > 0
                    ? Math.round((axisValues.reduce((a, b) => a + b, 0) / axisValues.length) * 100) / 100
                    : 0;

                try {
                    await saveSurveyResult({
                        survey_type: 'course_evaluation',
                        academic_year: academicYearFromExcel,
                        semester: semesterFromExcel,
                        department: batchDepartment,
                        course_name: courseName,
                        course_code: courseCode?.match(/\(([^)]+)\)/)?.[1] || courseCode,
                        instructor: matched?.instructor || savedFormData.instructor || '',
                        axis_results: axisResults,
                        overall_score: overallScore
                    });
                } catch (saveErr) {
                    console.warn('Could not save to database:', saveErr);
                }

                // Yield to main thread to prevent browser freeze/crash
                await new Promise(resolve => setTimeout(resolve, 200));

            } catch (err) {
                console.error(`Error processing file ${file.name}:`, err);
                addToast(`خطأ في معالجة ${file.name}`, 'error');
            }
        }

        // Generate ZIP file
        try {
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(zipBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${batchDepartment}_reports.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            addToast(`تم إنشاء ${batchFiles.length} تقرير بنجاح!`, 'success');
        } catch (zipErr) {
            console.error('Error generating ZIP:', zipErr);
            addToast('حدث خطأ أثناء إنشاء ملف ZIP', 'error');
        }

        setIsBatchProcessing(false);
        setBatchProgress({ current: 0, total: 0, currentFile: '' });
    };

    // Load courses from context (prevents reload on navigation)
    useEffect(() => {
        if (propCourseId) {
            setLoading(false);
            return;
        }

        if (initialLoadDone.current) return;

        const initCourses = async () => {
            // Use global courses if available
            if (globalCourses.length > 0) {
                setCourses(globalCourses);
                if (!selectedCourseId && globalCourses.length > 0) {
                    setSelectedCourseId(globalCourses[0].id);
                }
                setLoading(false);
                initialLoadDone.current = true;
                return;
            }

            try {
                const data = await loadGlobalCourses();
                setCourses(data || []);
                if (!propCourseId && data && data.length > 0 && !selectedCourseId) {
                    setSelectedCourseId(data[0].id);
                }
            } catch (error) {
                console.error('Error loading courses:', error);
            } finally {
                setLoading(false);
                initialLoadDone.current = true;
            }
        };

        initCourses();
    }, [propCourseId]);

    // Sync with global courses when they change
    useEffect(() => {
        if (globalCourses.length > 0 && !propCourseId) {
            setCourses(globalCourses);
            if (!selectedCourseId && globalCourses.length > 0) {
                setSelectedCourseId(globalCourses[0].id);
            }
            setLoading(false);
        }
    }, [globalCourses]);

    useEffect(() => {
        if (propCourseId) {
            setSelectedCourseId(propCourseId);
        }
    }, [propCourseId]);

    const selectedCourse = courses.find(c => c.id === selectedCourseId);

    const tabs = [
        { id: 'course_evaluation', label: 'تقييم المقرر' },
        { id: 'student_satisfaction', label: 'رضا الطلاب' },
        { id: 'faculty_members', label: 'اعضاء هيئة التدريس والمعاونة' },
        { id: 'academic_support', label: 'فاعلية الارشاد والدعم الاكاديمي' },
        { id: 'admin_staff_college', label: 'الجهاز الاداري بالكلية' },
        { id: 'program_coordinator', label: 'اداء منسق البرنامج' },
        { id: 'admin_staff_members', label: 'أعضاء الجهاز الاداري' },
        { id: 'community_alumni', label: 'الاطراف المجتمعية والخريجين' },
        { id: 'alumni_satisfaction', label: 'رضاء الخريجين' },
        { id: 'community_trends', label: 'إتجاهات الأطراف المجتمعية' },
        { id: 'alumni_opinions', label: 'آراء الخريجين عن البرنامج' },
        { id: 'employer_opinions', label: 'آراء جهات التوظف' },
        { id: 'field_training', label: 'التدريب الميداني' },
        { id: 'settings', label: 'الاعدادات' },
    ];

    const renderTabContent = () => {


        switch (activeTab) {
            case 'course_evaluation':
                return (
                    <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm">
                        {/* Header with Mode Toggle */}
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="font-bold text-lg text-slate-800">تقييم المقرر</h3>
                            <div className="flex items-center gap-2">
                                {/* Mode Toggle */}
                                <div className="flex bg-slate-100 rounded-lg p-1">
                                    <button
                                        onClick={() => setReportMode('new')}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${reportMode === 'new'
                                            ? 'bg-white text-indigo-700 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-700'
                                            }`}
                                    >
                                        <FileText className="w-4 h-4" />
                                        تقرير جديد
                                    </button>
                                    <button
                                        onClick={() => setReportMode('comparison')}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${reportMode === 'comparison'
                                            ? 'bg-white text-purple-700 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-700'
                                            }`}
                                    >
                                        <Layers className="w-4 h-4" />
                                        تقرير 3 سنين
                                    </button>
                                </div>
                                {/* Template Manager Button (only in new mode) */}
                                {reportMode === 'new' && (
                                    <button
                                        onClick={() => setShowTemplateManager(!showTemplateManager)}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${showTemplateManager
                                            ? "bg-indigo-600 text-white"
                                            : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                                            }`}
                                    >
                                        <Database className="w-4 h-4" />
                                        إدارة بيانات المقررات
                                        {templateData.length > 0 && (
                                            <span className="bg-white text-indigo-600 px-2 py-0.5 rounded-full text-xs font-bold">
                                                {templateData.length}
                                            </span>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Template Manager Panel */}
                        {reportMode === 'new' && showTemplateManager && (
                            <div className="mb-6 p-6 bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl animate-fade-in-up">
                                <h4 className="text-md font-bold text-gray-800 mb-4 flex items-center gap-2">
                                    <Database className="w-5 h-5 text-indigo-600" />
                                    إدارة قاعدة بيانات المقررات
                                </h4>

                                <p className="text-sm text-gray-600 mb-4">
                                    قم برفع ملف Excel يحتوي على بيانات المقررات (اسم المقرر، الكود، أستاذ المقرر، عضو الهيئة المعاونة، القسم العلمي).
                                    <br />
                                    عند رفع ملف استبيان، سيتم البحث تلقائياً عن بيانات المقرر وتعبئتها.
                                </p>

                                <div className="flex flex-wrap gap-3 mb-4">
                                    <button
                                        onClick={handleDownloadTemplate}
                                        className="flex items-center gap-2 px-4 py-2 bg-white text-indigo-700 border border-indigo-300 rounded-lg text-sm font-medium hover:bg-indigo-50 transition-colors"
                                    >
                                        <Download className="w-4 h-4" />
                                        تحميل Template فارغ
                                    </button>

                                    <label className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors cursor-pointer">
                                        <Upload className="w-4 h-4" />
                                        رفع ملف البيانات
                                        <input
                                            type="file"
                                            accept=".xlsx, .xls"
                                            onChange={handleTemplateUpload}
                                            className="hidden"
                                        />
                                    </label>

                                    {templateData.length > 0 && (
                                        <button
                                            onClick={handleClearTemplateData}
                                            className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                            مسح البيانات
                                        </button>
                                    )}
                                </div>

                                {templateData.length > 0 && (() => {
                                    // Pagination logic
                                    const totalPages = templateRowsPerPage === 'all'
                                        ? 1
                                        : Math.ceil(templateData.length / templateRowsPerPage);
                                    const startIndex = templateRowsPerPage === 'all'
                                        ? 0
                                        : (templatePage - 1) * templateRowsPerPage;
                                    const endIndex = templateRowsPerPage === 'all'
                                        ? templateData.length
                                        : startIndex + templateRowsPerPage;
                                    const paginatedData = templateData.slice(startIndex, endIndex);

                                    return (
                                        <div className="bg-white rounded-lg border border-gray-200">
                                            {/* Header with title and rows per page selector */}
                                            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 flex items-center justify-between">
                                                <h5 className="text-sm font-semibold text-gray-700">
                                                    المقررات المحفوظة ({templateData.length} مقرر)
                                                </h5>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-sm text-gray-600">عرض:</span>
                                                    <div className="w-24">
                                                        <CustomSelect
                                                            value={templateRowsPerPage.toString()}
                                                            onChange={(val) => {
                                                                setTemplateRowsPerPage(val === 'all' ? 'all' : parseInt(val));
                                                                setTemplatePage(1);
                                                            }}
                                                            options={[
                                                                { value: '5', label: '5' },
                                                                { value: '10', label: '10' },
                                                                { value: 'all', label: 'الكل' }
                                                            ]}
                                                            placeholder="5"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Table */}
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm">
                                                    <thead className="bg-gray-50">
                                                        <tr>
                                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">اسم المقرر</th>
                                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">الكود</th>
                                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">أستاذ المقرر</th>
                                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">الهيئة المعاونة</th>
                                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">القسم</th>
                                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">القائم بالمراجعة</th>
                                                            <th className="px-4 py-2 text-center text-gray-600 font-medium">معمل</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100">
                                                        {paginatedData.map((course, idx) => (
                                                            <tr key={startIndex + idx} className="hover:bg-gray-50">
                                                                <td className="px-4 py-2 text-gray-800">{course.courseName}</td>
                                                                <td className="px-4 py-2 text-gray-600">{course.courseCode}</td>
                                                                <td className="px-4 py-2 text-gray-600">{course.instructor}</td>
                                                                <td className="px-4 py-2 text-gray-600">{course.assistant || 'لا يوجد'}</td>
                                                                <td className="px-4 py-2 text-gray-600">{course.department}</td>
                                                                <td className="px-4 py-2 text-gray-600">{course.reviewer || '-'}</td>
                                                                <td className="px-4 py-2 text-center">
                                                                    {course.hasLab === true ? (
                                                                        <span className="text-green-600 font-bold">✓</span>
                                                                    ) : course.hasLab === false ? (
                                                                        <span className="text-red-500 font-bold">✗</span>
                                                                    ) : (
                                                                        <span className="text-gray-400">—</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* Pagination Controls */}
                                            {
                                                templateRowsPerPage !== 'all' && totalPages > 1 && (
                                                    <div className="bg-gray-50 px-4 py-2 border-t border-gray-200 flex items-center justify-between">
                                                        <span className="text-xs text-gray-500">
                                                            عرض {startIndex + 1} - {Math.min(endIndex, templateData.length)} من {templateData.length}
                                                        </span>
                                                        <div className="flex items-center gap-1">
                                                            {/* Previous Button */}
                                                            <button
                                                                onClick={() => setTemplatePage(p => Math.max(1, p - 1))}
                                                                disabled={templatePage === 1}
                                                                className="px-2 py-1 text-xs rounded border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                                            >
                                                                السابق
                                                            </button>

                                                            {/* Page Numbers */}
                                                            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                                                let pageNum;
                                                                if (totalPages <= 5) {
                                                                    pageNum = i + 1;
                                                                } else if (templatePage <= 3) {
                                                                    pageNum = i + 1;
                                                                } else if (templatePage >= totalPages - 2) {
                                                                    pageNum = totalPages - 4 + i;
                                                                } else {
                                                                    pageNum = templatePage - 2 + i;
                                                                }
                                                                return (
                                                                    <button
                                                                        key={pageNum}
                                                                        onClick={() => setTemplatePage(pageNum)}
                                                                        className={`px-2 py-1 text-xs rounded border ${templatePage === pageNum
                                                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                                                            : 'border-gray-300 hover:bg-gray-100'
                                                                            }`}
                                                                    >
                                                                        {pageNum}
                                                                    </button>
                                                                );
                                                            })}

                                                            {/* Next Button */}
                                                            <button
                                                                onClick={() => setTemplatePage(p => Math.min(totalPages, p + 1))}
                                                                disabled={templatePage === totalPages}
                                                                className="px-2 py-1 text-xs rounded border border-gray-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                                            >
                                                                التالي
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                        </div>
                                    );
                                })()}
                            </div>
                        )}

                        {/* 3-Year Comparison Mode */}
                        {
                            reportMode === 'comparison' && (
                                <div className="animate-fade-in-up">
                                    {/* Header with Data Manager Button */}
                                    <div className="flex items-center justify-between mb-4">
                                        <div></div>
                                        <button
                                            onClick={() => setShowHistoricalManager(!showHistoricalManager)}
                                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${showHistoricalManager
                                                ? "bg-purple-600 text-white"
                                                : "bg-purple-50 text-purple-700 hover:bg-purple-100"
                                                }`}
                                        >
                                            <Database className="w-4 h-4" />
                                            إدارة بيانات السنين السابقة
                                        </button>
                                    </div>

                                    <div className="p-6 bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-xl mb-6">
                                        <h4 className="text-md font-bold text-gray-800 mb-4 flex items-center gap-2">
                                            <Layers className="w-5 h-5 text-purple-600" />
                                            تقرير مقارنة 3 سنوات
                                        </h4>
                                        <p className="text-sm text-gray-600 mb-4">
                                            اختر القسم العلمي و 3 سنوات أكاديمية لإنشاء تقرير المقارنة
                                        </p>

                                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">القسم العلمي</label>
                                                <CustomSelect
                                                    value={comparisonFilters.department}
                                                    onChange={(val) => setComparisonFilters({ ...comparisonFilters, department: val })}
                                                    placeholder="اختر القسم"
                                                    options={availableDepartments.map(d => ({ value: d, label: d }))}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">الفصل الدراسي</label>
                                                <CustomSelect
                                                    value={comparisonFilters.semester}
                                                    onChange={(val) => setComparisonFilters({ ...comparisonFilters, semester: val })}
                                                    placeholder="اختر الفصل"
                                                    options={[
                                                        { value: 'Fall', label: 'الفصل الأول (Fall)' },
                                                        { value: 'Spring', label: 'الفصل الثاني (Spring)' }
                                                    ]}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">السنة الأولى</label>
                                                <CustomSelect
                                                    value={comparisonFilters.year1}
                                                    onChange={(val) => setComparisonFilters({ ...comparisonFilters, year1: val })}
                                                    placeholder="اختر السنة"
                                                    options={availableYears.map(y => ({ value: y, label: y }))}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">السنة الثانية</label>
                                                <CustomSelect
                                                    value={comparisonFilters.year2}
                                                    onChange={(val) => setComparisonFilters({ ...comparisonFilters, year2: val })}
                                                    placeholder="اختر السنة"
                                                    options={availableYears.map(y => ({ value: y, label: y }))}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">السنة الثالثة</label>
                                                <CustomSelect
                                                    value={comparisonFilters.year3}
                                                    onChange={(val) => setComparisonFilters({ ...comparisonFilters, year3: val })}
                                                    placeholder="اختر السنة"
                                                    options={availableYears.map(y => ({ value: y, label: y }))}
                                                />
                                            </div>
                                        </div>

                                        <button
                                            onClick={handleGenerateComparisonReport}
                                            disabled={isLoadingComparison}
                                            className="flex items-center gap-2 px-6 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors disabled:bg-gray-400"
                                        >
                                            {isLoadingComparison ? (
                                                <SmoothSpinner className="w-4 h-4 text-white" />
                                            ) : (
                                                <BarChart className="w-4 h-4" />
                                            )}
                                            إنشاء التقرير
                                        </button>
                                    </div>

                                    {/* Historical Data Import Section - Collapsible */}
                                    {showHistoricalManager && (
                                        <div className="mb-6 p-6 bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-xl animate-fade-in-up">
                                            <h4 className="text-md font-bold text-gray-800 mb-4 flex items-center gap-2">
                                                <FileText className="w-5 h-5 text-purple-600" />
                                                إدارة بيانات السنين السابقة
                                            </h4>
                                            <p className="text-sm text-gray-600 mb-4">
                                                قم برفع ملف Excel يحتوي على نتائج تقييم المقررات للسنوات السابقة.
                                                <br />
                                                سيتم حفظها في قاعدة البيانات لإنشاء تقارير المقارنة.
                                            </p>
                                            <div className="flex flex-wrap gap-3">
                                                <button
                                                    onClick={handleDownloadHistoricalTemplate}
                                                    className="flex items-center gap-2 px-4 py-2 bg-white text-purple-700 border border-purple-300 rounded-lg text-sm font-medium hover:bg-purple-50 transition-colors"
                                                >
                                                    <Download className="w-4 h-4" />
                                                    تحميل Template البيانات التاريخية
                                                </button>

                                                <label className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors cursor-pointer">
                                                    <Upload className="w-4 h-4" />
                                                    رفع البيانات التاريخية
                                                    <input
                                                        type="file"
                                                        accept=".xlsx, .xls"
                                                        onChange={handleImportHistoricalData}
                                                        className="hidden"
                                                    />
                                                </label>
                                            </div>
                                        </div>
                                    )}

                                    {/* Comparison Results Table */}
                                    {comparisonData.length > 0 && (
                                        <div>
                                            {/* Download Button */}
                                            <div className="flex justify-end mb-4">
                                                <button
                                                    onClick={handleExportComparisonExcel}
                                                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                                                >
                                                    <Download className="w-4 h-4" />
                                                    تحميل Excel
                                                </button>
                                                <button
                                                    onClick={handleExportComparisonPDF}
                                                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
                                                >
                                                    <FileText className="w-4 h-4" />
                                                    تحميل PDF
                                                </button>
                                            </div>
                                            <div className="overflow-x-auto border border-gray-200 rounded-xl">
                                                <table className="w-full text-sm">
                                                    <thead className="bg-gradient-to-r from-purple-100 to-indigo-100">
                                                        <tr>
                                                            <th rowSpan="2" className="px-3 py-2 text-right font-bold text-gray-800 border-b border-gray-200">المقرر</th>
                                                            <th rowSpan="2" className="px-3 py-2 text-center font-bold text-gray-800 border-b border-gray-200">الكود</th>
                                                            {['آراء عامة', 'أستاذ المقرر', 'المحاضرات', 'المدرجات', 'المعامل', 'الهيئة المعاونة', 'المخرجات', 'التقويم'].map((axis, i) => (
                                                                <th key={i} colSpan="3" className="px-2 py-1 text-center font-bold text-gray-700 border-b border-gray-200 text-xs">{axis}</th>
                                                            ))}
                                                        </tr>
                                                        <tr>
                                                            {[...Array(8)].map((_, i) => (
                                                                <React.Fragment key={i}>
                                                                    <th className="px-1 py-1 text-center text-xs text-purple-600 border-b border-gray-200">{comparisonFilters.year1?.split('/')[0]}</th>
                                                                    <th className="px-1 py-1 text-center text-xs text-indigo-600 border-b border-gray-200">{comparisonFilters.year2?.split('/')[0]}</th>
                                                                    <th className="px-1 py-1 text-center text-xs text-blue-600 border-b border-gray-200">{comparisonFilters.year3?.split('/')[0]}</th>
                                                                </React.Fragment>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {comparisonData.map((course, idx) => (
                                                            <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                                                <td className="px-3 py-2 font-medium text-gray-800">{course.course_name}</td>
                                                                <td className="px-3 py-2 text-center text-gray-600">{course.course_code}</td>
                                                                {[1, 2, 3, 4, 5, 6, 7, 8].map(axisNum => (
                                                                    <React.Fragment key={axisNum}>
                                                                        <td className="px-1 py-2 text-center text-xs">
                                                                            {course.years[comparisonFilters.year1]?.[`axis_${axisNum}`]?.toFixed(0) || '-'}%
                                                                        </td>
                                                                        <td className="px-1 py-2 text-center text-xs">
                                                                            {course.years[comparisonFilters.year2]?.[`axis_${axisNum}`]?.toFixed(0) || '-'}%
                                                                        </td>
                                                                        <td className="px-1 py-2 text-center text-xs">
                                                                            {course.years[comparisonFilters.year3]?.[`axis_${axisNum}`]?.toFixed(0) || '-'}%
                                                                        </td>
                                                                    </React.Fragment>
                                                                ))}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}

                                    {comparisonData.length === 0 && !isLoadingComparison && (
                                        <div className="text-center py-12 text-gray-500">
                                            <Layers className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                                            <p>اختر الفلاتر واضغط "إنشاء التقرير" لعرض المقارنة</p>
                                        </div>
                                    )}
                                </div>
                            )
                        }

                        {/* New Report Mode - Step 1: Upload */}
                        {
                            reportMode === 'new' && step === 'upload' && !batchMode && (
                                <div className="space-y-6">
                                    {/* Single File Upload */}
                                    <div className="border-2 border-dashed border-indigo-300 rounded-xl p-12 flex flex-col items-center justify-center text-center hover:bg-indigo-50/50 transition-colors cursor-pointer group relative">
                                        <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-200">
                                            <Upload className="w-8 h-8 text-indigo-600" />
                                        </div>
                                        <h4 className="text-lg font-semibold text-indigo-600 mb-2">انقر للرفع أو اسحب وأفلت الملف هنا</h4>
                                        <p className="text-sm text-slate-400 dir-ltr">(الحد الأقصى 10 ميجابايت) XLSX, XLS</p>
                                        {templateData.length > 0 && (
                                            <p className="text-xs text-green-600 mt-3">
                                                ✓ قاعدة بيانات المقررات جاهزة ({templateData.length} مقرر) - سيتم ملء البيانات تلقائياً
                                            </p>
                                        )}
                                        <input
                                            type="file"
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                            accept=".xlsx, .xls"
                                            onChange={handleFileUpload}
                                        />
                                    </div>

                                    {/* Divider */}
                                    <div className="flex items-center gap-4">
                                        <div className="flex-1 h-px bg-gray-200"></div>
                                        <span className="text-sm text-gray-400">أو</span>
                                        <div className="flex-1 h-px bg-gray-200"></div>
                                    </div>

                                    {/* Batch Processing Option */}
                                    <div className="p-6 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-xl">
                                        <h4 className="text-lg font-bold text-gray-800 mb-2 flex items-center gap-2">
                                            <FolderOpen className="w-5 h-5 text-amber-600" />
                                            معالجة فولدر كامل (Batch Processing)
                                        </h4>
                                        <p className="text-sm text-gray-600 mb-4">
                                            اختر ملفات Excel متعددة وسيتم إنشاء تقارير PDF لكل ملف وتحميلهم كـ ZIP
                                        </p>
                                        <label className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 transition-colors cursor-pointer">
                                            <FileText className="w-4 h-4" />
                                            اختر ملفات Excel
                                            <input
                                                type="file"
                                                className="hidden"
                                                accept=".xlsx,.xls"
                                                multiple
                                                onChange={handleFolderUpload}
                                            />
                                        </label>
                                        <p className="text-xs text-gray-500 mt-2">
                                            💡 نصيحة: اضغط Ctrl+A لاختيار كل الملفات في الفولدر
                                        </p>
                                    </div>
                                </div>
                            )
                        }

                        {/* Batch Mode UI */}
                        {
                            reportMode === 'new' && step === 'upload' && batchMode && (
                                <div className="p-6 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-xl animate-fade-in-up">
                                    <div className="flex items-center justify-between mb-4">
                                        <h4 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                            <Package className="w-5 h-5 text-amber-600" />
                                            معالجة دفعة ({batchFiles.length} ملف)
                                        </h4>
                                        <button
                                            onClick={() => { setBatchMode(false); setBatchFiles([]); }}
                                            className="text-sm text-gray-500 hover:text-gray-700"
                                        >
                                            ✕ إلغاء
                                        </button>
                                    </div>

                                    {/* Department Selection */}
                                    <div className="mb-4">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">اسم القسم (مطلوب)</label>
                                        <input
                                            type="text"
                                            value={batchDepartment}
                                            onChange={(e) => setBatchDepartment(e.target.value)}
                                            placeholder="أدخل اسم القسم..."
                                            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-amber-500 focus:border-amber-500 text-sm"
                                        />
                                    </div>

                                    {/* Files List */}
                                    <div className="mb-4 max-h-48 overflow-y-auto bg-white rounded-lg border border-gray-200 divide-y divide-gray-100">
                                        {batchFiles.map((file, index) => (
                                            <div key={index} className="px-4 py-2 text-sm text-gray-600 flex items-center gap-2">
                                                <FileText className="w-4 h-4 text-amber-500" />
                                                {file.name}
                                            </div>
                                        ))}
                                    </div>

                                    {/* Progress */}
                                    {isBatchProcessing && (
                                        <div className="mb-4 p-4 bg-white rounded-lg border border-amber-200">
                                            <div className="flex items-center gap-3 mb-2">
                                                <SmoothSpinner className="w-5 h-5 text-amber-600" />
                                                <span className="text-sm font-medium text-gray-700">
                                                    جاري المعالجة: {batchProgress.current} / {batchProgress.total}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500">{batchProgress.currentFile}</p>
                                            <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-amber-500 transition-all duration-300"
                                                    style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                                                ></div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Process Button */}
                                    <button
                                        onClick={handleBatchProcess}
                                        disabled={isBatchProcessing || !batchDepartment}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {isBatchProcessing ? (
                                            <>
                                                <SmoothSpinner className="w-5 h-5 text-white" />
                                                جاري المعالجة...
                                            </>
                                        ) : (
                                            <>
                                                <Download className="w-5 h-5" />
                                                إنشاء التقارير وتحميل ZIP
                                            </>
                                        )}
                                    </button>
                                </div>
                            )
                        }

                        {/* Step 2: Processing */}
                        {
                            reportMode === 'new' && step === 'processing' && (
                                <div className="p-12 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col items-center justify-center text-center">
                                    <SmoothSpinner className="w-16 h-16 text-indigo-600 mb-6" />
                                    <h3 className="text-xl font-bold text-gray-800">جاري تجهيز البيانات الاساسية...</h3>
                                    <div className="mt-4 space-y-2">
                                        {processingSteps.map((stepText, index) => (
                                            <p key={index} className="text-sm text-slate-500 animate-fade-in">{stepText}</p>
                                        ))}
                                    </div>
                                </div>
                            )
                        }

                        {/* Step 3: Verification */}
                        {
                            reportMode === 'new' && step === 'verification' && (
                                <div className="bg-white p-6 border border-gray-200 rounded-lg shadow-sm animate-fade-in-up">
                                    <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                                        <RefreshCw className="text-indigo-600 w-5 h-5" />
                                        مراجعة وتعديل البيانات الأساسية
                                    </h2>

                                    {/* Matched Course Indicator */}
                                    {matchedCourse && (
                                        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
                                            <CheckCircle className="w-5 h-5 text-green-600" />
                                            <span className="text-sm text-green-700">
                                                تم ملء البيانات تلقائياً من قاعدة البيانات للمقرر: <strong>{matchedCourse.courseCode ? matchedCourse.courseCode + ' - ' : ''}{matchedCourse.courseName}</strong>
                                            </span>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">القسم العلمي</label>
                                            <input
                                                type="text"
                                                value={formData.department}
                                                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">أستاذ المقرر</label>
                                            <input
                                                type="text"
                                                value={formData.instructor}
                                                onChange={(e) => setFormData({ ...formData, instructor: e.target.value })}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">عضو الهيئة المعاونة</label>
                                            <input
                                                type="text"
                                                value={formData.assistant}
                                                onChange={(e) => setFormData({ ...formData, assistant: e.target.value })}
                                                disabled={noAssistant}
                                                className={`w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm ${noAssistant ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : ''}`}
                                            />
                                            <div className="flex items-center mt-2 gap-2">
                                                <input
                                                    id="no-assistant-checkbox"
                                                    type="checkbox"
                                                    checked={noAssistant}
                                                    onChange={(e) => {
                                                        setNoAssistant(e.target.checked);
                                                        if (e.target.checked) {
                                                            setFormData(prev => ({ ...prev, assistant: '' }));
                                                        }
                                                    }}
                                                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer"
                                                />
                                                <label htmlFor="no-assistant-checkbox" className="text-sm text-gray-700 cursor-pointer select-none">
                                                    لا يوجد عضو هيئة معاونة لهذا المقرر
                                                </label>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">اسم المقرر</label>
                                            <input
                                                type="text"
                                                value={formData.courseName}
                                                onChange={(e) => setFormData({ ...formData, courseName: e.target.value })}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                            />
                                            <div className="flex items-center mt-2 gap-2">
                                                <input
                                                    id="no-lab-checkbox"
                                                    type="checkbox"
                                                    checked={noLab}
                                                    onChange={(e) => setNoLab(e.target.checked)}
                                                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer"
                                                />
                                                <label htmlFor="no-lab-checkbox" className="text-sm text-gray-700 cursor-pointer select-none">
                                                    لا يوجد لاب / معمل لهذا المقرر
                                                </label>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">القائم بالمراجعة</label>
                                            <input
                                                type="text"
                                                value={formData.reviewer}
                                                onChange={(e) => setFormData({ ...formData, reviewer: e.target.value })}
                                                placeholder="أدخل اسم القائم بالمراجعة"
                                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">السنة الأكاديمية <span className="text-red-500">*</span></label>
                                            <input
                                                type="text"
                                                value={formData.academicYear}
                                                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                                                placeholder="مثال: 2024/2025"
                                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">الفصل الدراسي <span className="text-red-500">*</span></label>
                                            <CustomSelect
                                                value={formData.semester}
                                                onChange={(val) => setFormData({ ...formData, semester: val })}
                                                placeholder="اختر الفصل الدراسي"
                                                options={[
                                                    { value: 'Fall', label: 'الفصل الأول (Fall)' },
                                                    { value: 'Spring', label: 'الفصل الثاني (Spring)' }
                                                ]}
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-8 flex justify-end gap-3">
                                        <button onClick={resetProcess} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-md">إلغاء</button>
                                        <button
                                            onClick={handleConfirmData}
                                            disabled={
                                                !formData.department ||
                                                !formData.instructor ||
                                                !formData.courseName ||
                                                (!noAssistant && !formData.assistant) ||
                                                !formData.academicYear ||
                                                !formData.semester
                                            }
                                            className={`px-6 py-2 text-sm text-white rounded-md shadow-sm font-semibold transition-colors ${!formData.department ||
                                                !formData.instructor ||
                                                !formData.courseName ||
                                                (!noAssistant && !formData.assistant) ||
                                                !formData.academicYear ||
                                                !formData.semester
                                                ? 'bg-gray-400 cursor-not-allowed'
                                                : 'bg-indigo-600 hover:bg-indigo-700'
                                                }`}
                                        >
                                            إنشاء التحليل
                                        </button>
                                    </div>
                                </div>
                            )
                        }

                        {/* Step 4: Download */}
                        {
                            reportMode === 'new' && step === 'download' && (
                                <div className="mt-8 text-center animate-fade-in-up">
                                    <div className="flex flex-col items-center justify-center gap-4">
                                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg w-full max-w-md">
                                            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
                                            <h2 className="text-lg font-bold text-green-700 mb-1">تم عمل التحليل وانشاء التقرير بنجاح</h2>
                                            <p className="text-sm text-gray-600 mb-4">الملف جاهز الآن... شكراً لاستخدامك Edumatrix</p>

                                            <div className="flex gap-3 justify-center mb-4">
                                                <button
                                                    onClick={handleDownloadPDF}
                                                    disabled={isGeneratingPdf}
                                                    className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
                                                >
                                                    {isGeneratingPdf ? <div className="spinner border-white w-4 h-4"></div> : <FileText className="h-4 w-4" />}
                                                    {isGeneratingPdf ? 'جاري الإنشاء...' : 'تحميل تقرير PDF'}
                                                </button>
                                                <button onClick={resetProcess} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 hover:text-gray-900 transition-colors">
                                                    <RefreshCw className="w-4 h-4" />
                                                    رفع ملف آخر
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )
                        }
                    </div >
                );
            case 'student_satisfaction':
                return <StudentSatisfaction />;
            case 'faculty_members':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">اعضاء هيئة التدريس والمعاونة</h3><p className="text-slate-500">محتوى اعضاء هيئة التدريس والمعاونة سيظهر هنا...</p></div>;
            case 'academic_support':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">فاعلية الارشاد والدعم الاكاديمي</h3><p className="text-slate-500">محتوى فاعلية الارشاد والدعم الاكاديمي سيظهر هنا...</p></div>;
            case 'admin_staff_college':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">الجهاز الاداري بالكلية</h3><p className="text-slate-500">محتوى الجهاز الاداري بالكلية سيظهر هنا...</p></div>;
            case 'program_coordinator':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">اداء منسق البرنامج</h3><p className="text-slate-500">محتوى اداء منسق البرنامج سيظهر هنا...</p></div>;
            case 'admin_staff_members':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">أعضاء الجهاز الاداري</h3><p className="text-slate-500">محتوى أعضاء الجهاز الاداري سيظهر هنا...</p></div>;
            case 'community_alumni':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">الاطراف المجتمعية والخريجين</h3><p className="text-slate-500">محتوى الاطراف المجتمعية والخريجين سيظهر هنا...</p></div>;
            case 'alumni_satisfaction':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">رضاء الخريجين</h3><p className="text-slate-500">محتوى رضاء الخريجين سيظهر هنا...</p></div>;
            case 'community_trends':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">إتجاهات الأطراف المجتمعية وجهات التوظف</h3><p className="text-slate-500">محتوى إتجاهات الأطراف المجتمعية وجهات التوظف سيظهر هنا...</p></div>;
            case 'alumni_opinions':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">آراء الخريجين عن البرنامج</h3><p className="text-slate-500">محتوى آراء الخريجين عن البرنامج سيظهر هنا...</p></div>;
            case 'employer_opinions':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">آراء جهات التوظف عن مستوى كفاءة الخريج</h3><p className="text-slate-500">محتوى آراء جهات التوظف عن مستوى كفاءة الخريج سيظهر هنا...</p></div>;
            case 'field_training':
                return <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm"><h3 className="font-bold text-lg mb-4">التدريب الميداني</h3><p className="text-slate-500">محتوى التدريب الميداني سيظهر هنا...</p></div>;
            case 'settings':
                return (
                    <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm animate-fade-in-up">
                        <h3 className="font-bold text-lg mb-6 text-slate-800 flex items-center gap-2">
                            <Settings className="w-5 h-5 text-indigo-600" />
                            إعدادات التقارير والتحليلات
                        </h3>

                        <div className="space-y-8">
                            {/* Basic Info Section */}
                            <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
                                <h4 className="font-semibold text-slate-700 mb-4">البيانات الأساسية</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">اسم الجامعة</label>
                                        <input
                                            type="text"
                                            value={settings.universityName}
                                            onChange={(e) => handleSettingsChange('universityName', e.target.value)}
                                            placeholder="مثال: الجامعة المصرية الروسية"
                                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">اسم الكلية</label>
                                        <input
                                            type="text"
                                            value={settings.collegeName}
                                            onChange={(e) => handleSettingsChange('collegeName', e.target.value)}
                                            placeholder="مثال: كلية الذكاء الاصطناعي"
                                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Branding Section */}
                            <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
                                <h4 className="font-semibold text-slate-700 mb-4">الهوية البصرية</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    {/* Logo Upload */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">شعار الجامعة / الكلية</label>
                                        <div className="flex items-center gap-4">
                                            <div className="relative w-24 h-24 bg-white border-2 border-dashed border-slate-300 rounded-lg flex items-center justify-center overflow-hidden group hover:border-indigo-500 transition-colors">
                                                {settings.logo ? (
                                                    <img src={settings.logo} alt="Logo" className="w-full h-full object-contain" />
                                                ) : (
                                                    <Upload className="w-8 h-8 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                                                )}
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={handleSettingsLogoUpload}
                                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                />
                                            </div>
                                            <div className="text-sm text-slate-500">
                                                <p>اضغط لرفع الشعار</p>
                                                <p className="text-xs text-slate-400 mt-1">PNG, JPG (الحد الأقصى 2 ميجابايت)</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Color Picker */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">اللون الأساسي للتقارير</label>
                                        <div className="flex items-center gap-3">
                                            <input
                                                type="color"
                                                value={settings.primaryColor}
                                                onChange={(e) => handleSettingsChange('primaryColor', e.target.value)}
                                                className="w-12 h-12 p-1 rounded-lg cursor-pointer border border-slate-300"
                                            />
                                            <span className="text-sm font-mono text-slate-600 dir-ltr">{settings.primaryColor}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Chart Settings Section */}
                            <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
                                <h4 className="font-semibold text-slate-700 mb-4">إعدادات الرسومات البيانية</h4>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-3">نوع الرسم البياني الافتراضي</label>
                                    <div className="flex gap-4">
                                        {[
                                            { id: 'bar', label: 'أعمدة (Bar Chart)', icon: BarChart },
                                            { id: 'line', label: 'خطوط (Line Chart)', icon: LineChart },
                                            { id: 'pie', label: 'دائري (Pie Chart)', icon: PieChart },
                                        ].map(type => (
                                            <button
                                                key={type.id}
                                                onClick={() => handleSettingsChange('chartType', type.id)}
                                                className={`flex items-center gap-2 px-4 py-3 rounded-lg border transition-all ${settings.chartType === type.id
                                                    ? 'bg-indigo-50 border-indigo-500 text-indigo-700 ring-1 ring-indigo-500'
                                                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                                                    }`}
                                            >
                                                <type.icon className="w-5 h-5" />
                                                <span className="text-sm font-medium">{type.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Save Button */}
                            <div className="flex justify-end pt-4">
                                <button className="bg-indigo-600 text-white px-8 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors font-medium shadow-sm flex items-center gap-2">
                                    <CheckCircle className="w-5 h-5" />
                                    حفظ الإعدادات
                                </button>
                            </div>
                        </div>
                    </div>
                );
            default:
                return null;
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-slate-500">جاري التحميل...</div>;
    }

    return (
        <div className="space-y-6 p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-indigo-50 rounded-lg flex items-center justify-center">
                        <Activity className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800">التحليلات والتقارير</h2>
                        <p className="text-slate-500">نظرة عامة على إحصائيات الجودة والأداء</p>
                    </div>
                </div>

                {!propCourseId && (
                    <div className="w-full md:w-64">
                        <CustomSelect
                            value={selectedCourseId}
                            onChange={setSelectedCourseId}
                            options={courses.map(c => ({ value: c.id, label: c.name }))}
                            placeholder="اختر المقرر"
                        />
                    </div>
                )}
            </div>

            <div className="space-y-6">
                {/* Tabs with 'More' Dropdown */}
                <div className="bg-white rounded-xl border border-slate-200 px-4">
                    <nav className="flex items-center gap-8" dir="rtl">
                        {/* First 6 Tabs */}
                        {tabs.slice(0, 6).map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-4 text-sm font-medium border-b-2 transition-all duration-200 whitespace-nowrap ${activeTab === tab.id
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}

                        {/* 'More' Dropdown */}
                        <div className="relative group">
                            <button
                                className={`flex items-center gap-1 py-4 text-sm font-medium border-b-2 transition-all duration-200 whitespace-nowrap ${tabs.slice(6).some(t => t.id === activeTab)
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                                    }`}
                            >
                                المزيد
                                <ChevronDown className="w-4 h-4" />
                            </button>

                            {/* Dropdown Menu */}
                            <div className="absolute top-full right-0 mt-1 w-64 bg-white rounded-xl shadow-xl border border-slate-100 py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                                {tabs.slice(6).map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`w-full text-right px-4 py-2.5 text-sm hover:bg-slate-50 transition-colors ${activeTab === tab.id
                                            ? 'text-indigo-600 font-medium bg-indigo-50'
                                            : 'text-slate-600'
                                            }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </nav>
                </div>

                {/* Tab Content */}
                <div className="min-h-[400px]">
                    {renderTabContent()}
                </div>
            </div>
        </div>
    );
};

export default AttendanceAnalytics;
