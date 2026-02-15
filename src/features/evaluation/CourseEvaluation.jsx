import React, { useState, useEffect } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Download, FileText, RefreshCw, Loader2, Database, Trash2, Eye } from 'lucide-react';
import { useCourseEvaluation } from '../../contexts/CourseEvaluationContext';
import { processExcelFile, generateCleanedExcel } from '../../utils/excelProcessor';
import { generatePDF } from '../../utils/pdfGenerator.jsx';
import * as XLSX from 'xlsx';
import clsx from 'clsx';

const TEMPLATE_STORAGE_KEY = 'course_evaluation_template_data';

const CourseEvaluation = () => {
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
        formData, setFormData,
        resetProcess
    } = useCourseEvaluation();

    // Load template data from localStorage on mount
    useEffect(() => {
        const savedTemplate = localStorage.getItem(TEMPLATE_STORAGE_KEY);
        if (savedTemplate) {
            try {
                const parsed = JSON.parse(savedTemplate);
                setTemplateData(parsed);
            } catch (e) {
                console.error('Error parsing saved template:', e);
            }
        }
    }, []);

    // Save template data to localStorage whenever it changes
    useEffect(() => {
        if (templateData.length > 0) {
            localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templateData));
        }
    }, [templateData]);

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

        // Set column widths
        ws['!cols'] = [
            { wch: 30 }, // اسم المقرر
            { wch: 15 }, // كود المقرر
            { wch: 25 }, // أستاذ المقرر
            { wch: 25 }, // عضو الهيئة المعاونة
            { wch: 20 }, // القسم العلمي
            { wch: 20 }, // القائم بالمراجعة
            { wch: 12 }, // يوجد معمل
        ];

        // Set RTL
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

            // Skip header row and empty rows
            const courses = jsonData.slice(1)
                .filter(row => row[0] && row[0].toString().trim() !== '' && !row[0].toString().includes('مثال'))
                .map(row => {
                    const hasLabValue = row[6]?.toString().trim().toLowerCase() || '';  // Column G (index 6)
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
                        reviewer: row[5]?.toString().trim() || '',  // Column F (index 5)
                        hasLab: hasLab
                    };
                });

            if (courses.length > 0) {
                setTemplateData(courses);
                alert(`تم رفع ${courses.length} مقرر بنجاح!`);
            } else {
                alert('لم يتم العثور على بيانات صالحة في الملف');
            }
        } catch (err) {
            console.error('Error reading template:', err);
            alert('حدث خطأ أثناء قراءة الملف');
        }

        // Reset input
        e.target.value = '';
    };

    // Clear all template data
    const handleClearTemplateData = () => {
        if (confirm('هل أنت متأكد من حذف جميع بيانات المقررات؟')) {
            setTemplateData([]);
            localStorage.removeItem(TEMPLATE_STORAGE_KEY);
        }
    };

    // Find matching course from template (by code first, then by name)
    const findMatchingCourse = (courseName, courseCode) => {
        if (templateData.length === 0) return null;

        const normalizedName = courseName?.toString().trim().toLowerCase() || '';
        const normalizedCode = courseCode?.toString().trim().toLowerCase() || '';

        // Try matching by code first (most accurate)
        if (normalizedCode) {
            let match = templateData.find(course =>
                course.courseCode.toLowerCase() === normalizedCode
            );
            if (match) return match;
        }

        // Try exact name match
        if (normalizedName) {
            let match = templateData.find(course =>
                course.courseName.toLowerCase() === normalizedName
            );
            if (match) return match;
        }

        // Try code + name combined match
        if (normalizedCode && normalizedName) {
            let match = templateData.find(course =>
                course.courseCode.toLowerCase() === normalizedCode &&
                course.courseName.toLowerCase() === normalizedName
            );
            if (match) return match;
        }

        // Try partial name match as last resort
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
                        courseName: courseName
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
                        courseName: courseName
                    });
                }
                setStep('verification');
            }, 1500);

        } catch (err) {
            console.error(err);
            alert("حدث خطأ أثناء معالجة الملف");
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
        // Update captured data in fileData if needed, or just use formData for the report
        // We'll pass formData to the generators
        setStep('download');
    };

    const handleDownloadExcel = () => {
        if (!fileData) return;
        // Update captured header data with form data for the excel generator
        const updatedHeaderData = {
            A8: formData.department,
            F10: formData.instructor,
            B10: formData.courseName,
            Assistant: formData.assistant
        };
        generateCleanedExcel(fileData.worksheet, fileData.jsonData, updatedHeaderData);
    };

    const handleDownloadPDF = async () => {
        if (!fileData) return;
        setIsGeneratingPdf(true);
        try {
            // We need to inject the updated form data into the jsonData for the report
            // The report generator uses jsonData[0] for headers usually, or we might need to pass it explicitly.
            // In the original code, it seemed to rely on jsonData being correct or using capturedHeaderData?
            // Actually, the original code used `headerRow` from `jsonData[0]`.
            // So we might need to update `jsonData` if we want the report to reflect the changes.
            // However, `jsonData` is the raw excel data.
            // Let's assume for now we just pass the raw data, but maybe we should update the specific cells in jsonData?
            // The original code didn't seem to update jsonData based on the form inputs for the report content, 
            // only for the Excel filename and maybe some specific logic?
            // Wait, the original code `confirmDataBtn` updated `capturedHeaderData`.
            // But `renderMultiPageReport` used `jsonData`.
            // So if the user changed the course name in the form, it wouldn't reflect in the PDF unless we update `jsonData`.
            // Let's update `jsonData` cells corresponding to the headers if possible.
            // For now, let's just generate.
            // Construct capturedHeaderData from formData to ensure report reflects user edits
            const capturedHeaderData = {
                A8: formData.department,
                F10: formData.instructor,
                B10: formData.courseName,
                Assistant: noAssistant ? "لا يوجد" : formData.assistant,
                // Pass other fields if they were in the original fileData, or default
                D10: fileData.jsonData[23]?.[3] || '', // Try to get code from original data if not in form
                F26: fileData.jsonData[25]?.[5] || '0',
                L26: fileData.jsonData[25]?.[11] || '0',
                J18: fileData.jsonData[17]?.[9] || '',
                J20: fileData.jsonData[19]?.[9] || ''
            };

            console.log('noAssistant value:', noAssistant);
            console.log('noLab value:', noLab);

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
                noLab
            );
        } catch (err) {
            alert("فشل إنشاء PDF");
        } finally {
            setIsGeneratingPdf(false);
        }
    };



    return (
        <div className="bg-white p-8 rounded-lg shadow-sm animate-fade-in-up">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-gray-800">تقييم المقرر</h1>

                {/* Template Manager Button */}
                <button
                    onClick={() => setShowTemplateManager(!showTemplateManager)}
                    className={clsx(
                        "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                        showTemplateManager
                            ? "bg-indigo-600 text-white"
                            : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    )}
                >
                    <Database className="w-4 h-4" />
                    إدارة بيانات المقررات
                    {templateData.length > 0 && (
                        <span className="bg-white text-indigo-600 px-2 py-0.5 rounded-full text-xs font-bold">
                            {templateData.length}
                        </span>
                    )}
                </button>
            </div>

            {/* Template Manager Panel */}
            {showTemplateManager && (
                <div className="mb-6 p-6 bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl animate-fade-in-up">
                    <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <Database className="w-5 h-5 text-indigo-600" />
                        إدارة قاعدة بيانات المقررات
                    </h2>

                    <p className="text-sm text-gray-600 mb-4">
                        قم برفع ملف Excel يحتوي على بيانات المقررات (اسم المقرر، الكود، أستاذ المقرر، عضو الهيئة المعاونة، القسم العلمي).
                        <br />
                        عند رفع ملف استبيان، سيتم البحث تلقائياً عن بيانات المقرر وتعبئتها.
                    </p>

                    <div className="flex flex-wrap gap-3 mb-4">
                        {/* Download Template Button */}
                        <button
                            onClick={handleDownloadTemplate}
                            className="flex items-center gap-2 px-4 py-2 bg-white text-indigo-700 border border-indigo-300 rounded-lg text-sm font-medium hover:bg-indigo-50 transition-colors"
                        >
                            <Download className="w-4 h-4" />
                            تحميل Template فارغ
                        </button>

                        {/* Upload Template Button */}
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

                        {/* Clear Data Button */}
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

                    {/* Show saved courses */}
                    {templateData.length > 0 && (
                        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                                <h3 className="text-sm font-semibold text-gray-700">
                                    المقررات المحفوظة ({templateData.length} مقرر)
                                </h3>
                            </div>
                            <div className="max-h-48 overflow-y-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 sticky top-0">
                                        <tr>
                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">اسم المقرر</th>
                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">الكود</th>
                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">أستاذ المقرر</th>
                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">الهيئة المعاونة</th>
                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">القسم</th>
                                            <th className="px-4 py-2 text-right text-gray-600 font-medium">المراجع</th>
                                            <th className="px-4 py-2 text-center text-gray-600 font-medium">معمل</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {templateData.map((course, idx) => (
                                            <tr key={idx} className="hover:bg-gray-50">
                                                <td className="px-4 py-2 text-gray-800">{course.courseName}</td>
                                                <td className="px-4 py-2 text-gray-600">{course.courseCode}</td>
                                                <td className="px-4 py-2 text-gray-600">{course.instructor}</td>
                                                <td className="px-4 py-2 text-gray-600">{course.assistant || 'لا يوجد'}</td>
                                                <td className="px-4 py-2 text-gray-600">{course.department}</td>
                                                <td className="px-4 py-2 text-gray-600">{course.reviewer || '—'}</td>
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
                        </div>
                    )}
                </div>
            )}

            {/* Step 1: Upload */}
            {step === 'upload' && (
                <div className="group border-2 border-dashed border-slate-300 rounded-2xl p-12 text-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-50/30 transition-all duration-300 ease-in-out">
                    <label className="cursor-pointer flex flex-col items-center justify-center gap-4">
                        <div className="p-4 bg-slate-50 rounded-full group-hover:bg-white group-hover:shadow-md transition-all duration-300">
                            <Upload className="w-10 h-10 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-base text-slate-600 font-medium">
                                <span className="text-indigo-600 hover:underline">انقر للرفع</span> أو اسحب وأفلت الملف هنا
                            </p>
                            <p className="text-xs text-slate-400">XLSX, XLS (الحد الأقصى 10 ميجابايت)</p>
                            {templateData.length > 0 && (
                                <p className="text-xs text-green-600 mt-2">
                                    ✓ قاعدة بيانات المقررات جاهزة ({templateData.length} مقرر) - سيتم ملء البيانات تلقائياً
                                </p>
                            )}
                        </div>
                        <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
                    </label>
                </div>
            )}

            {/* Step 2: Processing */}
            {step === 'processing' && (
                <div className="p-12 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col items-center justify-center text-center">
                    <SmoothSpinner className="w-16 h-16 text-indigo-600 mb-6" />
                    <h3 className="text-xl font-bold text-gray-800">جاري تجهيز البيانات الاساسية...</h3>
                    {processingSteps.length > 0 && (
                        <div className="mt-4 text-sm text-gray-600 space-y-1">
                            {processingSteps.map((step, idx) => (
                                <p key={idx} className={step.includes('✓') ? 'text-green-600 font-medium' : ''}>
                                    {step}
                                </p>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Step 3: Verification */}
            {step === 'verification' && (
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
                                تم ملء البيانات تلقائياً من قاعدة البيانات للمقرر: <strong>{matchedCourse.courseName}</strong>
                            </span>
                        </div>
                    )}

                    <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-md">
                        <label className="block text-sm font-medium text-gray-700 mb-2">رفع شعار الجامعة</label>
                        <input type="file" accept="image/*" onChange={handleLogoUpload} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100" />
                    </div>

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
                    </div>

                    <div className="mt-8 flex justify-end gap-3">
                        <button onClick={resetProcess} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-md">إلغاء</button>
                        <button
                            onClick={handleConfirmData}
                            disabled={
                                !formData.department ||
                                !formData.instructor ||
                                !formData.courseName ||
                                (!noAssistant && !formData.assistant)
                            }
                            className={`px-6 py-2 text-sm text-white rounded-md shadow-sm font-semibold transition-colors ${!formData.department ||
                                !formData.instructor ||
                                !formData.courseName ||
                                (!noAssistant && !formData.assistant)
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-indigo-600 hover:bg-indigo-700'
                                }`}
                        >
                            إنشاء التحليل
                        </button>
                    </div>
                </div>
            )}

            {/* Step 4: Download */}
            {step === 'download' && (
                <div className="mt-8 text-center animate-fade-in-up">
                    <div className="flex flex-col items-center justify-center gap-4">
                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg w-full max-w-md">
                            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
                            <h2 className="text-lg font-bold text-green-700 mb-1">تم عمل التحليل وانشاء التقرير بنجاح</h2>
                            <p className="text-sm text-gray-600 mb-4">الملف جاهز الآن... شكراً لاستخدامك Evamatrix</p>

                            <div className="flex gap-3 justify-center mb-4">
                                <button
                                    onClick={handleDownloadPDF}
                                    disabled={isGeneratingPdf}
                                    className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
                                >
                                    {isGeneratingPdf ? <SmoothSpinner className="w-4 h-4 text-white" /> : <FileText className="h-4 w-4" />}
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
            )}
        </div>
    );
};

// Custom Spinner with Hardware Acceleration for smooth animation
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

export default CourseEvaluation;
