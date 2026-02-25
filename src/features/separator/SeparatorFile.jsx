import React, { useState, useEffect, useRef } from 'react';
import { FileStack, Plus, Settings, Download, Loader2, FolderOpen, Cloud, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { fetchCourses } from '../../lib/api/courses';
import { pb } from '../../lib/pocketbase';
import CustomSelect from '../../components/ui/CustomSelect';
import { generateSeparatorPdf } from '../../utils/separatorPdfGenerator';
import { getEffectiveUserId } from '../../lib/impersonation';
import { useToast } from '../../contexts/ToastContext';
import { useData } from '../../contexts/DataContext';
import * as googleDriveApi from '../../lib/googleDrive';

const SeparatorFile = () => {
    const { addToast } = useToast();
    const { courses: globalCourses, coursesLoading, loadCourses: loadGlobalCourses } = useData();
    const initialLoadDone = useRef(false);

    const [courses, setCourses] = useState([]);
    const [selectedCourseId, setSelectedCourseId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [progress, setProgress] = useState({ percent: 0, message: '' });
    const [driveConnected, setDriveConnected] = useState(false);
    const [courseFileData, setCourseFileData] = useState(null);

    const selectedCourse = courses.find(c => c.id === selectedCourseId);

    // Load courses from context (prevents reload on navigation)
    useEffect(() => {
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
                if (data?.length > 0) {
                    setSelectedCourseId(data[0].id);
                }
            } catch (error) {
                console.error('Error loading courses:', error);
                addToast('فشل تحميل المقررات', 'error');
            } finally {
                setLoading(false);
                initialLoadDone.current = true;
            }
        };
        initCourses();
    }, []);

    // Sync with global courses when they change
    useEffect(() => {
        if (globalCourses.length > 0) {
            setCourses(globalCourses);
            if (!selectedCourseId && globalCourses.length > 0) {
                setSelectedCourseId(globalCourses[0].id);
            }
            setLoading(false);
        }
    }, [globalCourses]);

    // Check Google Drive connection when course changes
    useEffect(() => {
        const checkDriveConnection = async () => {
            if (!selectedCourse) return;

            const connected = googleDriveApi.isGoogleConnected();
            setDriveConnected(connected);

            if (connected && selectedCourse.course_file_folder_id) {
                try {
                    const folders = await googleDriveApi.listFilesInFolder(selectedCourse.course_file_folder_id);
                    setCourseFileData({
                        folderId: selectedCourse.course_file_folder_id,
                        folders: folders || []
                    });
                } catch (error) {
                    console.error('Error fetching course file folders:', error);
                    setCourseFileData(null);
                }
            } else {
                setCourseFileData(null);
            }
        };
        checkDriveConnection();
    }, [selectedCourse]);

    // Connect to Google Drive
    const handleConnectDrive = async () => {
        try {
            await googleDriveApi.loadGoogleAPI();
            await googleDriveApi.requestGoogleAccess();
            setDriveConnected(true);
            addToast('تم الاتصال بـ Google Drive بنجاح', 'success');
        } catch (error) {
            console.error('Error connecting to Drive:', error);
            addToast('فشل الاتصال بـ Google Drive', 'error');
        }
    };

    // Generate PDF
    const handleGeneratePDF = async () => {
        if (!selectedCourse || !courseFileData) {
            addToast('يرجى تحديد مقرر متصل بـ Google Drive', 'error');
            return;
        }

        setGenerating(true);
        setProgress({ percent: 0, message: 'جاري التجهيز...' });

        try {
            const pdfSettings = {
                universityName: selectedCourse.pdf_settings?.universityName || 'Egyptian Russian University',
                facultyName: selectedCourse.pdf_settings?.facultyName || 'Faculty of Management, Economics and Business Technology',
                logoUrl: selectedCourse.pdf_settings?.logoUrl || '/ERU_Logo_Final.png',
                stripColorStart: selectedCourse.pdf_settings?.stripColorStart || '#fecaca',
                stripColorEnd: selectedCourse.pdf_settings?.stripColorEnd || '#fecaca',
                courseCode: selectedCourse.code
            };

            await generateSeparatorPdf(
                courseFileData,
                selectedCourse.id,
                googleDriveApi,
                pdfSettings,
                (progressData) => {
                    setProgress({
                        percent: progressData.percent || 0,
                        message: progressData.message || ''
                    });
                }
            );

            addToast('تم إنشاء ملف الفواصل بنجاح!', 'success');
        } catch (error) {
            console.error('Error generating separator PDF:', error);
            addToast('فشل إنشاء ملف الفواصل: ' + error.message, 'error');
        } finally {
            setGenerating(false);
            setProgress({ percent: 0, message: '' });
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <div className="p-6 max-w-7xl mx-auto" dir="rtl">
            {/* Header */}
            <div className="mb-8">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-3 bg-indigo-100 rounded-xl">
                        <FileStack className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">ملف الفواصل</h1>
                        <p className="text-sm text-slate-500">إنشاء ملف PDF يحتوي على فواصل وملفات المقرر</p>
                    </div>
                </div>
            </div>

            {/* Course Selection */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
                <h2 className="text-lg font-bold text-slate-800 mb-4">اختر المقرر</h2>
                <CustomSelect
                    options={courses.map(c => ({ value: c.id, label: `${c.name} (${c.code})` }))}
                    value={selectedCourseId}
                    onChange={setSelectedCourseId}
                    placeholder="اختر مقرر..."
                />
            </div>

            {selectedCourse && (
                <>
                    {/* Google Drive Status */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Cloud className={`w-5 h-5 ${driveConnected ? 'text-green-500' : 'text-slate-400'}`} />
                                <div>
                                    <h3 className="font-semibold text-slate-800">Google Drive</h3>
                                    <p className="text-sm text-slate-500">
                                        {driveConnected ? 'متصل' : 'غير متصل'}
                                    </p>
                                </div>
                            </div>
                            {!driveConnected && (
                                <button
                                    onClick={handleConnectDrive}
                                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium text-sm"
                                >
                                    اتصل الآن
                                </button>
                            )}
                        </div>

                        {driveConnected && !selectedCourse.course_file_folder_id && (
                            <div className="mt-4 p-4 bg-amber-50 rounded-lg border border-amber-200">
                                <div className="flex items-center gap-2 text-amber-700">
                                    <AlertCircle className="w-5 h-5" />
                                    <span className="font-medium">لا يوجد مجلد ملف المقرر على Google Drive</span>
                                </div>
                                <p className="text-sm text-amber-600 mt-1">
                                    يرجى إضافة مجلد ملف المقرر من صفحة الحضور والغياب أولاً
                                </p>
                            </div>
                        )}

                        {driveConnected && courseFileData && (
                            <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
                                <div className="flex items-center gap-2 text-green-700">
                                    <CheckCircle className="w-5 h-5" />
                                    <span className="font-medium">تم العثور على {courseFileData.folders?.length || 0} مجلد</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Generate Button */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                        <div className="text-center">
                            <button
                                onClick={handleGeneratePDF}
                                disabled={generating || !driveConnected || !courseFileData}
                                className="inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-xl hover:from-indigo-700 hover:to-indigo-800 transition-all duration-300 shadow-lg font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {generating ? (
                                    <>
                                        <Loader2 className="w-6 h-6 animate-spin" />
                                        جاري الإنشاء...
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-6 h-6" />
                                        إنشاء ملف الفواصل
                                    </>
                                )}
                            </button>

                            {generating && (
                                <div className="mt-6">
                                    <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                                        <div
                                            className="bg-gradient-to-r from-indigo-500 to-indigo-600 h-full rounded-full transition-all duration-300"
                                            style={{ width: `${progress.percent}%` }}
                                        />
                                    </div>
                                    <p className="text-sm text-slate-600 mt-2">{progress.message}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default SeparatorFile;
