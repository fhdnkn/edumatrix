import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Calendar, Users, BookOpen, ChevronLeft, Save, AlertTriangle, Search, CheckCircle, XCircle, X, Zap, ArrowRight, Plus, Minus, Upload, FileSpreadsheet, Download, FileText, ChevronDown, ChevronUp, Edit2, Settings, Trash2, QrCode, MapPin, Clock, GraduationCap, Copy, UserPlus, Monitor, Camera, Link, Lock, RefreshCw, FolderOpen, FolderPlus, Cloud, ExternalLink, Loader2, ArrowLeft, File, Folder, ChevronRight, MoreVertical, Eye, Share2, Send } from 'lucide-react';
import { MOCK_COURSES, MOCK_STUDENTS, MOCK_ENROLLMENTS, MOCK_ATTENDANCE_LOGS, MOCK_GRADE_ITEMS, MOCK_STUDENT_GRADES } from './data/mockData';
import CustomSelect from '../../components/ui/CustomSelect';
import { pb } from '../../lib/pocketbase';
import { generateExcel } from '../../lib/excelGenerator';
import { generateSimplePDF } from '../../utils/simplePdfGenerator';
import { generateCourseFilePDF } from '../../utils/courseFilePDFGenerator';
import { generateSeparatorPdf } from '../../utils/separatorPdfGenerator';

import { fetchCourses, createCourse, updateCourse, deleteCourse, getCourse, updateCourseDriveFolder } from '../../lib/api/courses';
import { fetchStudents, createStudent, searchStudents, bulkCreateStudents } from '../../lib/api/students';
import { fetchEnrollments, enrollStudent, bulkEnrollStudents } from '../../lib/api/enrollments';
import { fetchAttendanceRecords, markAttendance, updateAttendanceStatus, bulkMarkAttendance, deleteAttendanceRecord, deleteAttendanceByComposite, deleteAttendanceSecure, deleteAttendanceCompositeSecure, unenrollStudentsFromCourse } from '../../lib/api/attendance';
import { fetchGradeItems, createGradeItem, updateGradeItem, deleteGradeItem, fetchStudentGrades, upsertStudentGrade } from '../../lib/api/grades';
import { getEffectiveUserId } from '../../lib/impersonation';
import { fetchCourseCollaborators, fetchCourseInvitations, cancelCourseInvitation, removeCollaborator } from '../../lib/api/invitations';
import { cancelSession, uncancelSession, upsertSession, fetchSessions } from '../../lib/api/sessions';
import * as XLSX from 'xlsx';
import { saveToCache, loadFromCache } from '../../utils/cache';
import { useToast } from '../../contexts/ToastContext';
import { useSeparatorPdf } from '../../contexts/SeparatorPdfContext';
import { useData } from '../../contexts/DataContext';

const CHECKLIST_ITEMS = [
    { id: 1, label: 'Course specification', role: 'lecturer' },
    { id: 2, label: 'Essential book of the Course', role: 'lecturer' },
    { id: 3, label: 'Lectures Material', role: 'lecturer' },
    { id: 4, label: 'Tutorials Material', role: 'assistant' },
    { id: 5, label: 'Marks of classwork items', role: 'assistant' },
    {
        id: 6,
        label: 'Classwork activities',
        role: 'mixed',
        subItems: [
            { id: '6a', label: 'Quizzes', role: 'assistant' },
            { id: '6b', label: 'Quizzes model answer', role: 'lecturer' },
            { id: '6c', label: 'Samples (best + avg + worst)', role: 'assistant' },
            { id: '6d', label: 'Assignments/ tasks', role: 'assistant' },
            { id: '6e', label: 'Assignments/ tasks model answer', role: 'lecturer' },
            { id: '6f', label: 'Samples (best + avg + worst)', role: 'assistant' },
            { id: '6g', label: 'Projects samples', role: 'assistant' }
        ]
    },
    { id: 7, label: 'Midterm', role: 'lecturer' },
    { id: 8, label: 'Midterm Model Answer', role: 'lecturer' },
    { id: 9, label: 'Samples (best + avg + worst)', role: 'assistant' },
    { id: 10, label: 'Final Exam', role: 'lecturer' },
    { id: 11, label: 'Final Exam Model Answer', role: 'lecturer' },
    { id: 12, label: 'Samples (best + avg + worst)', role: 'assistant' },
    { id: 13, label: 'Final Exam Evaluation (ILOs BLUEPRINT)', role: 'lecturer' },
    { id: 14, label: 'Marks of the students in the course', role: 'assistant' },
    { id: 15, label: 'Report on course grade statistics', role: 'lecturer' },
    { id: 16, label: 'Course report', role: 'lecturer' },
    { id: 17, label: 'Results of students\' course evaluations', role: 'assistant' },
    { id: 18, label: 'LMS', role: 'assistant' }
];



const Attendance = () => {
    const { addToast } = useToast();
    const { progress: separatorPdfProgress, isGenerating: isSeparatorGenerating, setGoogleDriveApi, startGeneration: startSeparatorGeneration, closeProgress: closeSeparatorProgress } = useSeparatorPdf();

    // --- Use Global Data Context ---
    const { courses: globalCourses, coursesLoading: globalCoursesLoading, loadCourses: loadGlobalCourses, refreshCourses, setCourses: setGlobalCourses } = useData();

    // --- Local State derived from global ---
    const [courses, setCourses] = useState([]);
    const [loadingCourses, setLoadingCourses] = useState(true);
    const [coursesError, setCoursesError] = useState(null);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [expandedRows, setExpandedRows] = useState({});
    const [copiedLink, setCopiedLink] = useState(null); // Track which link was copied for visual feedback

    // --- Checklist Tab State & Logic ---
    const [checklistCheckedItems, setChecklistCheckedItems] = useState({});
    const [checklistFormData, setChecklistFormData] = useState({
        semester: '',
        academicYear: '',
        level: '',
        department: '',
        courseCode: '',
        courseName: ''
    });
    // Initialize checklistSubTab from localStorage
    const [checklistSubTab, setChecklistSubTabInternal] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('checklistSubTab');
            return saved || 'checklist';
        }
        return 'checklist';
    });

    // Wrapper to persist checklistSubTab
    const setChecklistSubTab = (tab) => {
        setChecklistSubTabInternal(tab);
        localStorage.setItem('checklistSubTab', tab);
    };

    // --- Course File (Google Drive) State ---
    const [courseFileDriveConnected, setCourseFileDriveConnected] = useState(false);
    const [courseFileLoading, setCourseFileLoading] = useState(false);
    const [courseFileData, setCourseFileData] = useState(null);
    const [uploadFolderTarget, setUploadFolderTarget] = useState(null);
    const fileInputRef = useRef(null);
    const studentFileInputRef = useRef(null); // For uploading student template in attendance tab

    // Import Google Drive helpers dynamically
    const googleDriveRef = useRef(null);

    // Load Google Drive API on mount
    useEffect(() => {
        const loadDriveAPI = async () => {
            try {
                const googleDriveModule = await import('../../lib/googleDrive');
                googleDriveRef.current = googleDriveModule;
                setGoogleDriveApi(googleDriveModule); // Pass to Context for Separator PDF
                await googleDriveModule.loadGoogleAPI();
                // Check if already connected
                if (googleDriveModule.isGoogleConnected()) {
                    setCourseFileDriveConnected(true);
                }
            } catch (error) {
                console.log('Google Drive API not loaded yet:', error);
            }
        };
        loadDriveAPI();
    }, [setGoogleDriveApi]);



    // Handle Google Drive connection
    const handleConnectGoogleDrive = async () => {
        if (!googleDriveRef.current) {
            setNotification({ type: 'error', message: 'Google Drive API لم يتم تحميله بعد' });
            return;
        }

        setCourseFileLoading(true);
        try {
            if (courseFileDriveConnected) {
                // Disconnect - but keep courseFileData so folder reference is preserved
                googleDriveRef.current.revokeGoogleAccess();
                setCourseFileDriveConnected(false);
                // Note: We intentionally DO NOT clear courseFileData here
                // so the folder structure is remembered when user reconnects
                setNotification({ type: 'success', message: 'تم قطع الاتصال بـ Google Drive' });
            } else {
                // Connect
                await googleDriveRef.current.requestGoogleAccess();
                setCourseFileDriveConnected(true);

                // Restore course file data from localStorage if not already in state
                if (!courseFileData && selectedCourse?.id) {
                    const storageKey = `courseFile_${selectedCourse.id}`;
                    const savedData = localStorage.getItem(storageKey);
                    if (savedData) {
                        try {
                            const parsed = JSON.parse(savedData);
                            setCourseFileData(parsed);
                            console.log('✅ Restored course file data from localStorage after reconnect');
                        } catch (e) {
                            console.log('Failed to parse saved course file data');
                        }
                    }
                }

                setNotification({ type: 'success', message: 'تم الاتصال بـ Google Drive بنجاح!' });
            }
        } catch (error) {
            console.error('Google Drive connection error:', error);
            setNotification({ type: 'error', message: 'فشل الاتصال بـ Google Drive' });
        } finally {
            setCourseFileLoading(false);
        }
    };

    // Handle creating course file structure
    const handleCreateCourseFile = async () => {
        console.log('=== Creating Course File ===');
        console.log('googleDriveRef.current:', googleDriveRef.current);
        console.log('selectedCourse:', selectedCourse);
        console.log('courseFileDriveConnected:', courseFileDriveConnected);

        if (!googleDriveRef.current) {
            setNotification({ type: 'error', message: 'Google Drive API غير محمّل. حاول قطع الاتصال وإعادة الاتصال.' });
            return;
        }

        if (!selectedCourse) {
            setNotification({ type: 'error', message: 'لم يتم تحديد مقرر' });
            return;
        }

        setCourseFileLoading(true);
        try {
            console.log('Calling createCourseFileStructure with:', selectedCourse.code, selectedCourse.name);
            const result = await googleDriveRef.current.createCourseFileStructure(
                selectedCourse.code,
                selectedCourse.name
            );
            console.log('Course file created successfully:', result);
            setCourseFileData(result);

            // Save to localStorage for quick local access
            const storageKey = `courseFile_${selectedCourse.id}`;
            localStorage.setItem(storageKey, JSON.stringify(result));

            // Also save to database so all users can access the same course file
            try {
                await updateCourseDriveFolder(selectedCourse.id, result);
                console.log('✅ Course file data saved to database');
            } catch (dbError) {
                console.error('Failed to save to database (will use localStorage):', dbError);
            }

            setNotification({ type: 'success', message: 'تم إنشاء ملف المقرر بنجاح! 🎉' });
        } catch (error) {
            console.error('Error creating course file:', error);
            setNotification({ type: 'error', message: 'فشل إنشاء ملف المقرر: ' + error.message });
        } finally {
            setCourseFileLoading(false);
        }
    };

    // Handle upload to specific folder
    const handleUploadToFolder = (folder) => {
        setUploadFolderTarget(folder);
        if (fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    // Handle file selection and upload
    const handleCourseFileUpload = async (event) => {
        const file = event.target.files?.[0];
        if (!file || !uploadFolderTarget || !googleDriveRef.current) return;

        setCourseFileLoading(true);
        try {
            await googleDriveRef.current.uploadFile(file, uploadFolderTarget.id);
            setNotification({ type: 'success', message: `تم رفع "${file.name}" بنجاح!` });
        } catch (error) {
            console.error('Error uploading file:', error);
            setNotification({ type: 'error', message: 'فشل رفع الملف' });
        } finally {
            setCourseFileLoading(false);
            setUploadFolderTarget(null);
            if (event.target) event.target.value = '';
            // Refresh folder contents
            if (currentCourseFolder) {
                await fetchFolderContents(currentCourseFolder.id);
            }
        }
    };

    // --- Course File Navigation State ---
    const [currentCourseFolder, setCurrentCourseFolderInternal] = useState(null); // Currently viewed folder
    const [folderContents, setFolderContents] = useState([]); // Files/folders in current folder
    const [folderStack, setFolderStackInternal] = useState([]); // Breadcrumb navigation

    // Simple setters (no persistence - always start at root)
    const setCurrentCourseFolder = (folder) => {
        setCurrentCourseFolderInternal(folder);
    };

    const setFolderStack = (stackOrFn) => {
        setFolderStackInternal(prev => {
            const newStack = typeof stackOrFn === 'function' ? stackOrFn(prev) : stackOrFn;
            return newStack;
        });
    };
    const [editingFolderId, setEditingFolderId] = useState(null); // Folder being renamed
    const [editingFolderName, setEditingFolderName] = useState(''); // New name for folder
    const [newFolderModalOpen, setNewFolderModalOpen] = useState(false); // Add folder modal
    const [newFolderName, setNewFolderName] = useState(''); // New folder name
    const [completedFolders, setCompletedFolders] = useState([]); // Track completed/checked folders
    const [coordinatorEmail, setCoordinatorEmail] = useState(''); // Electronic Archive Coordinator Email
    const [isCoordinatorEmailLocked, setIsCoordinatorEmailLocked] = useState(false); // Lock email after confirmation
    const [showEmailConfirmModal, setShowEmailConfirmModal] = useState(false); // Show confirmation modal
    const [pendingCoordinatorEmail, setPendingCoordinatorEmail] = useState(''); // Email pending confirmation
    const [shareSuccess, setShareSuccess] = useState(false); // Animation for share success
    const [showResetChecklistModal, setShowResetChecklistModal] = useState(false); // Reset checklist confirmation modal


    // Fetch folder contents
    const fetchFolderContents = async (folderId) => {
        if (!googleDriveRef.current || !courseFileDriveConnected) return;

        setCourseFileLoading(true);
        try {
            const files = await googleDriveRef.current.listFilesInFolder(folderId);
            // Sort: folders first, then files
            const sorted = files.sort((a, b) => {
                const aIsFolder = a.mimeType === 'application/vnd.google-apps.folder';
                const bIsFolder = b.mimeType === 'application/vnd.google-apps.folder';
                if (aIsFolder && !bIsFolder) return -1;
                if (!aIsFolder && bIsFolder) return 1;
                return a.name.localeCompare(b.name);
            });
            setFolderContents(sorted);
        } catch (error) {
            console.error('Error fetching folder contents:', error);
            setNotification({ type: 'error', message: 'فشل تحميل محتويات الفولدر' });
        } finally {
            setCourseFileLoading(false);
        }
    };

    // Navigate into a folder
    const handleEnterFolder = async (folder) => {
        if (!courseFileDriveConnected) {
            setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive لعرض المحتويات' });
            return;
        }

        console.log('Entering folder:', folder.name);

        if (currentCourseFolder) {
            setFolderStack(prev => [...prev, currentCourseFolder]);
        }

        setCurrentCourseFolder(folder);
        await fetchFolderContents(folder.id);
    };

    // Navigate back
    const handleGoBack = async () => {
        if (folderStack.length === 0) {
            // Back to root
            setCurrentCourseFolder(null);
            setFolderContents([]);
        } else {
            const newStack = [...folderStack];
            const parentFolder = newStack.pop();
            setFolderStack(newStack);
            setCurrentCourseFolder(parentFolder);
            if (parentFolder?.id) {
                await fetchFolderContents(parentFolder.id);
            } else {
                setFolderContents([]);
            }
        }
    };

    // Create new folder
    const handleCreateNewFolder = async () => {
        if (!newFolderName.trim() || !googleDriveRef.current) return;

        setCourseFileLoading(true);
        try {
            const parentId = currentCourseFolder?.id || courseFileData?.mainFolder?.id;
            await googleDriveRef.current.createFolder(newFolderName.trim(), parentId);
            setNewFolderModalOpen(false);
            setNewFolderName('');
            setNotification({ type: 'success', message: 'تم إنشاء الفولدر بنجاح!' });
            // Refresh
            if (parentId) {
                await fetchFolderContents(parentId);
            }
        } catch (error) {
            console.error('Error creating folder:', error);
            setNotification({ type: 'error', message: 'فشل إنشاء الفولدر' });
        } finally {
            setCourseFileLoading(false);
        }
    };

    // Rename folder
    const handleRenameFolder = async (folderId) => {
        if (!editingFolderName.trim() || !googleDriveRef.current) return;

        setCourseFileLoading(true);
        try {
            await googleDriveRef.current.renameFile(folderId, editingFolderName.trim());
            setEditingFolderId(null);
            setEditingFolderName('');
            setNotification({ type: 'success', message: 'تم تغيير الاسم بنجاح!' });
            // Refresh
            const parentId = currentCourseFolder?.id || courseFileData?.mainFolder?.id;
            if (parentId) {
                await fetchFolderContents(parentId);
            }
            // Also update courseFileData if it's a subfolder
            if (courseFileData?.subfolders) {
                setCourseFileData(prev => ({
                    ...prev,
                    subfolders: prev.subfolders.map(f =>
                        f.id === folderId ? { ...f, name: editingFolderName.trim() } : f
                    )
                }));
            }
        } catch (error) {
            console.error('Error renaming folder:', error);
            setNotification({ type: 'error', message: 'فشل تغيير الاسم' });
        } finally {
            setCourseFileLoading(false);
        }
    };

    // Refresh main course file structure
    const handleRefreshCourseFile = async () => {
        if (!courseFileDriveConnected || !googleDriveRef.current || !courseFileData?.mainFolder?.id) {
            setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive أولاً' });
            return;
        }

        setCourseFileLoading(true);
        try {
            const files = await googleDriveRef.current.listFilesInFolder(courseFileData.mainFolder.id);
            const subfolders = files
                .filter(f => f.mimeType === 'application/vnd.google-apps.folder')
                .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

            const newFileData = {
                ...courseFileData,
                subfolders: subfolders
            };

            setCourseFileData(newFileData);

            if (selectedCourse?.id) {
                localStorage.setItem(`courseFile_${selectedCourse.id}`, JSON.stringify(newFileData));
            }

            setNotification({ type: 'success', message: 'تم تحديث البيانات بنجاح' });

        } catch (error) {
            console.error('Error refreshing course file:', error);
            setNotification({ type: 'error', message: 'فشل تحديث البيانات' });
        } finally {
            setCourseFileLoading(false);
        }
    };

    // Save coordinator email (show confirmation)
    const handleSaveCoordinatorEmail = () => {
        if (!pendingCoordinatorEmail.trim()) {
            setNotification({ type: 'error', message: 'الرجاء إدخال البريد الإلكتروني' });
            return;
        }
        // Show confirmation modal
        setShowEmailConfirmModal(true);
    };

    // Confirm and lock coordinator email
    const handleConfirmCoordinatorEmail = () => {
        if (selectedCourse?.id) {
            localStorage.setItem(`coordinatorEmail_${selectedCourse.id}`, pendingCoordinatorEmail.trim());
            localStorage.setItem(`coordinatorEmailLocked_${selectedCourse.id}`, 'true');
            setCoordinatorEmail(pendingCoordinatorEmail.trim());
            setIsCoordinatorEmailLocked(true);
            setPendingCoordinatorEmail('');
        }
        setShowEmailConfirmModal(false);
        setNotification({ type: 'success', message: 'تم تثبيت البريد الإلكتروني بنجاح' });
    };

    // Delete coordinator email
    const handleDeleteCoordinatorEmail = () => {
        if (selectedCourse?.id) {
            localStorage.removeItem(`coordinatorEmail_${selectedCourse.id}`);
            localStorage.removeItem(`coordinatorEmailLocked_${selectedCourse.id}`);
            setCoordinatorEmail('');
            setIsCoordinatorEmailLocked(false);
        }
        setNotification({ type: 'info', message: 'تم حذف البريد الإلكتروني' });
    };

    // Share course file with coordinator
    const handleShareCourseFile = async () => {
        if (!coordinatorEmail.trim()) {
            setNotification({ type: 'error', message: 'الرجاء إدخال البريد الإلكتروني' });
            return;
        }
        if (!courseFileData?.mainFolder?.id || !googleDriveRef.current) {
            setNotification({ type: 'error', message: 'يجب إنشاء ملف المقرر أولاً' });
            return;
        }

        setCourseFileLoading(true);
        try {
            await googleDriveRef.current.shareFolder(courseFileData.mainFolder.id, coordinatorEmail.trim());

            // Show success animation
            setShareSuccess(true);
            setTimeout(() => setShareSuccess(false), 3000);

            setNotification({ type: 'success', message: `تمت مشاركة الملف مع ${coordinatorEmail} بنجاح` });

        } catch (error) {
            console.error('Error sharing folder:', error);
            setNotification({ type: 'error', message: 'فشل مشاركة الملف: ' + error.message });
        } finally {
            setCourseFileLoading(false);
        }
    };


    // Download Course File as ZIP
    const handleDownloadCourseZip = async () => {
        if (!courseFileData?.mainFolder?.id || !googleDriveRef.current) return;

        setCourseFileLoading(true);
        setNotification({ type: 'info', message: 'جاري تحضير الملف المضغوط... قد يستغرق هذا وقتاً حسب حجم الملفات' });

        try {
            await googleDriveRef.current.downloadFolderAsZip(
                courseFileData.mainFolder.id,
                courseFileData.mainFolder.name
            );
            setNotification({ type: 'success', message: 'تم بدء التحميل' });
        } catch (error) {
            console.error('Error downloading zip:', error);
            setNotification({ type: 'error', message: 'فشل تحميل الملف' });
        } finally {
            setCourseFileLoading(false);
        }
    };

    // Delete file/folder
    const handleDeleteFile = async (fileId, isFolder) => {
        if (!googleDriveRef.current) return;

        const confirmed = window.confirm(isFolder ? 'هل تريد حذف هذا الفولدر؟' : 'هل تريد حذف هذا الملف؟');
        if (!confirmed) return;

        setCourseFileLoading(true);
        try {
            await googleDriveRef.current.deleteFile(fileId);
            setNotification({ type: 'success', message: 'تم الحذف بنجاح!' });
            // Refresh
            const parentId = currentCourseFolder?.id || courseFileData?.mainFolder?.id;
            if (parentId) {
                await fetchFolderContents(parentId);
            }
        } catch (error) {
            console.error('Error deleting file:', error);
            setNotification({ type: 'error', message: 'فشل الحذف' });
        } finally {
            setCourseFileLoading(false);
        }
    };

    const handleDownloadCourseFilePDF = async () => {
        try {
            // Merge course data with checklist form data for PDF
            const courseDataForPDF = {
                ...selectedCourse,
                code: checklistFormData.courseCode || selectedCourse?.code,
                name: checklistFormData.courseName || selectedCourse?.name,
                semester: checklistFormData.semester || selectedCourse?.semester,
                academic_year: checklistFormData.academicYear || selectedCourse?.academic_year,
                level: checklistFormData.level || selectedCourse?.level,
                department: checklistFormData.department || selectedCourse?.department
            };

            await generateCourseFilePDF(
                courseDataForPDF,
                CHECKLIST_ITEMS,
                checklistCheckedItems,
                selectedCourse?.pdf_settings?.logo_url || selectedCourse?.pdf_settings?.logoUrl
            );
        } catch (error) {
            console.error('Error generating PDF:', error);
            setNotification({ type: 'error', message: 'حدث خطأ أثناء إنشاء التقرير.' });
        }
    };

    // Reset checklist data - show modal
    const handleResetChecklist = () => {
        setShowResetChecklistModal(true);
    };

    // Confirm reset checklist
    const confirmResetChecklist = () => {
        // Clear checked items
        setChecklistCheckedItems({});

        // Clear form data
        setChecklistFormData({
            semester: '',
            academicYear: '',
            level: '',
            department: '',
            courseCode: '',
            courseName: ''
        });

        // Remove from localStorage
        if (selectedCourse?.id) {
            localStorage.removeItem(`checklist_items_${selectedCourse.id}`);
            localStorage.removeItem(`checklist_form_${selectedCourse.id}`);
        }

        setShowResetChecklistModal(false);
        setNotification({ type: 'success', message: 'تم إعادة تعيين البيانات بنجاح' });
    };


    // Generate Separator PDF (ملف الفواصل) - Using App-Level Context
    const handleGenerateSeparatorPdf = () => {
        startSeparatorGeneration(
            courseFileData,
            courseId,
            () => setNotification({ type: 'success', message: 'تم إنشاء ملف الفواصل بنجاح!' }),
            (errorMsg) => setNotification({ type: 'error', message: 'فشل إنشاء ملف الفواصل: ' + errorMsg })
        );
    };

    const toggleRow = (studentId) => {
        setExpandedRows(prev => ({
            ...prev,
            [studentId]: !prev[studentId]
        }));
    };

    // Fetch courses from DataContext on mount
    useEffect(() => {
        const initCourses = async () => {
            try {
                const userId = await getEffectiveUserId();
                console.log('Attendance: Loading courses for user:', userId);
                if (userId) {
                    setCurrentUserId(userId);
                }

                // Use global courses if available (prevents reload on navigation)
                if (globalCourses.length > 0) {
                    setCourses(globalCourses);
                    setLoadingCourses(false);
                    console.log('Attendance: Using cached courses from context:', globalCourses.length);
                    return;
                }

                // Load from context (will use cache internally)
                setLoadingCourses(true);
                const data = await loadGlobalCourses();
                console.log('Attendance: Loaded courses via context:', data?.length);
                setCourses(data || []);
            } catch (error) {
                console.error('Attendance: Error loading courses:', error);
                setCoursesError(error.message);
            } finally {
                setLoadingCourses(false);
            }
        };
        initCourses();
    }, []);

    // Sync with global courses when they change
    useEffect(() => {
        if (globalCourses.length > 0) {
            setCourses(globalCourses);
            setLoadingCourses(false);
        }
    }, [globalCourses]);

    const [students, setStudents] = useState([]);
    const [enrollments, setEnrollments] = useState([]);
    const [loadingData, setLoadingData] = useState(false);
    const [showQRDisplay, setShowQRDisplay] = useState(false);

    // Ref to track the course ID that data was loaded for (prevents reload on tab changes)
    const dataLoadedForCourseRef = useRef(null);

    const [searchParams, setSearchParams] = useSearchParams();

    // Derived State from URL (courseId only - tabs are local state now)
    const courseId = searchParams.get('courseId');

    // Local state for active tab (prevents page refresh when switching tabs)
    // Initialize from localStorage to remember tab when switching browser tabs
    const [activeTab, setActiveTabState] = useState(() => {
        if (typeof window !== 'undefined') {
            const savedTab = localStorage.getItem(`activeTab_${searchParams.get('courseId')}`);
            return savedTab || 'attendance';
        }
        return 'attendance';
    });

    const selectedCourse = useMemo(() => {
        console.log('Attendance: computing selectedCourse. courseId:', courseId, 'courses:', courses.length);
        if (!courseId || !courses.length) return null;
        const found = courses.find(c => c.id === courseId) || null;
        console.log('Attendance: found course:', found ? found.name : 'null');
        return found;
    }, [courseId, courses]);

    // Note: separatorPdfProgress is now managed by SeparatorPdfContext (App-level)

    // Ref to track if checklist data has been loaded for current course (prevents save-before-load bug)
    const checklistLoadedForCourseRef = useRef(null);

    // Save checklist data to localStorage when it changes
    useEffect(() => {
        // Only save if: course is selected, there's data, AND data was loaded for THIS course
        if (selectedCourse?.id &&
            Object.keys(checklistCheckedItems).length > 0 &&
            checklistLoadedForCourseRef.current === selectedCourse.id) {
            const key = `checklist_items_${selectedCourse.id}`;
            localStorage.setItem(key, JSON.stringify(checklistCheckedItems));
        }
    }, [checklistCheckedItems, selectedCourse?.id]);

    // Save checklist form data to localStorage when it changes
    useEffect(() => {
        // Only save if data was loaded for THIS course
        if (selectedCourse?.id &&
            checklistLoadedForCourseRef.current === selectedCourse.id &&
            (checklistFormData.semester || checklistFormData.academicYear || checklistFormData.level || checklistFormData.department)) {
            const key = `checklist_form_${selectedCourse.id}`;
            localStorage.setItem(key, JSON.stringify(checklistFormData));
        }
    }, [checklistFormData, selectedCourse?.id]);

    // Load checklist data from localStorage when course changes
    useEffect(() => {
        if (selectedCourse?.id) {
            // Reset ref before loading to prevent stale saves
            checklistLoadedForCourseRef.current = null;

            // Load checked items
            const itemsKey = `checklist_items_${selectedCourse.id}`;
            const savedItems = localStorage.getItem(itemsKey);
            if (savedItems) {
                try {
                    setChecklistCheckedItems(JSON.parse(savedItems));
                } catch (e) {
                    console.error('Error loading checklist items:', e);
                    setChecklistCheckedItems({});
                }
            } else {
                setChecklistCheckedItems({});
            }

            // Load form data
            const formKey = `checklist_form_${selectedCourse.id}`;
            const savedForm = localStorage.getItem(formKey);
            if (savedForm) {
                try {
                    setChecklistFormData(JSON.parse(savedForm));
                } catch (e) {
                    console.error('Error loading checklist form:', e);
                }
            } else {
                setChecklistFormData({
                    semester: '',
                    academicYear: '',
                    level: '',
                    department: '',
                    courseCode: '',
                    courseName: ''
                });
            }

            // Mark that data has been loaded for THIS course (enables saving)
            checklistLoadedForCourseRef.current = selectedCourse.id;
        }
    }, [selectedCourse?.id]);

    // Load saved course file data when course changes
    // Priority: 1. Database (shared across users) -> 2. LocalStorage (local cache)
    useEffect(() => {
        if (selectedCourse?.id) {
            const storageKey = `courseFile_${selectedCourse.id}`;

            // First, check if course has drive_folder_data from database
            if (selectedCourse.drive_folder_data) {
                console.log('✅ Loading course file data from database');
                setCourseFileData(selectedCourse.drive_folder_data);
                // Also update localStorage cache
                localStorage.setItem(storageKey, JSON.stringify(selectedCourse.drive_folder_data));
            } else {
                // Fall back to localStorage
                const savedData = localStorage.getItem(storageKey);
                if (savedData) {
                    try {
                        const parsed = JSON.parse(savedData);
                        setCourseFileData(parsed);
                        console.log('📂 Loaded course file data from localStorage');
                    } catch (e) {
                        console.log('Failed to parse saved course file data');
                        setCourseFileData(null);
                    }
                } else {
                    setCourseFileData(null);
                }
            }

            // Always start at root folder (don't persist folder navigation)
            setCurrentCourseFolderInternal(null);
            setFolderStackInternal([]);
            setFolderContents([]);
        }
    }, [selectedCourse?.id, selectedCourse?.drive_folder_data]);

    // Load coordinator email
    useEffect(() => {
        if (selectedCourse?.id) {
            const savedEmail = localStorage.getItem(`coordinatorEmail_${selectedCourse.id}`);
            const isLocked = localStorage.getItem(`coordinatorEmailLocked_${selectedCourse.id}`) === 'true';
            if (savedEmail) {
                setCoordinatorEmail(savedEmail);
                setIsCoordinatorEmailLocked(isLocked);
            } else {
                setCoordinatorEmail('');
                setIsCoordinatorEmailLocked(false);
            }
        }
    }, [selectedCourse?.id]);

    // Load completed folders from localStorage
    useEffect(() => {
        if (selectedCourse?.id) {
            const key = `completedFolders_${selectedCourse.id}`;
            const saved = localStorage.getItem(key);
            if (saved) {
                try {
                    setCompletedFolders(JSON.parse(saved));
                } catch (e) {
                    setCompletedFolders([]);
                }
            } else {
                setCompletedFolders([]);
            }
        }
    }, [selectedCourse?.id]);

    const toggleFolderCompletion = (folderId, e) => {
        if (e) e.stopPropagation();

        // Find folder name to map to checklist
        const subfolders = courseFileData?.subfolders || [];
        const folder = subfolders.find(f => f.id === folderId);

        setCompletedFolders(prev => {
            const isCompleted = prev.includes(folderId);
            const newCompleted = isCompleted
                ? prev.filter(id => id !== folderId)
                : [...prev, folderId];

            // Save to localStorage immediately
            if (selectedCourse?.id) {
                localStorage.setItem(`completedFolders_${selectedCourse.id}`, JSON.stringify(newCompleted));
            }

            // Sync with Checklist Item
            if (folder && selectedCourse?.id) {
                const cleanName = folder.name.replace(/^\d+\.\s*\w+\s*/, '').trim().toLowerCase();

                // Map logical folder names to Checklist IDs
                const mapping = {
                    'course specification': ['1'],
                    'essential book of the course': ['2'],
                    'lectures material': ['3'],
                    'course and sections materials': ['3', '4'],
                    'marks of classwork items': ['5'],
                    'classwork and self learning activities': ['6'],
                    'sample of students work': ['6c', '6f', '9', '12'],
                    'quizzes and their model answers': ['6a', '6b'],
                    'midterm and model answer': ['7', '8'],
                    'final exam and model answer': ['10', '11'],
                    'final exam evaluation': ['13'],
                    'marks of the student in the course': ['14'],
                    'classwork marks of the students': ['5'],
                    'report on course grade statistics': ['15'],
                    'course report': ['16'],
                    'results of students course evaluation': ['17'],
                    'lms': ['18']
                };

                let targetIds = mapping[cleanName];

                // Fuzzy matching if exact match fails
                if (!targetIds) {
                    if (cleanName.includes('course specification')) targetIds = ['1'];
                    else if (cleanName.includes('essential book')) targetIds = ['2'];
                    else if (cleanName.includes('midterm')) targetIds = ['7', '8'];
                    else if (cleanName.includes('final exam')) targetIds = ['10', '11'];
                }

                if (targetIds && targetIds.length > 0) {
                    setChecklistCheckedItems(prevChecklist => {
                        const newState = { ...prevChecklist };
                        const shouldCheck = !isCompleted; // Toggling

                        targetIds.forEach(id => {
                            if (shouldCheck) {
                                newState[`${id}-pass`] = true;
                                newState[`${id}-fail`] = false;
                                newState[`${id}-na`] = false;
                            } else {
                                newState[`${id}-pass`] = false;
                            }
                        });

                        localStorage.setItem(`checklist_${selectedCourse.id}`, JSON.stringify(newState));
                        return newState;
                    });
                }
            }

            return newCompleted;
        });
    };

    // Helpers to update URL state
    const setSelectedCourse = (course) => {
        const newParams = new URLSearchParams(searchParams);
        if (course) {
            newParams.set('courseId', course.id);
            // Default to attendance tab if not set
            if (!newParams.get('tab')) newParams.set('tab', 'attendance');
        } else {
            newParams.delete('courseId');
            newParams.delete('tab');
        }
        setSearchParams(newParams);
    };

    // Use local state for tab changes (no URL update = no page refresh)
    // Also persist to localStorage so tab is remembered when switching browser tabs
    const setActiveTab = (tab) => {
        setActiveTabState(tab);
        if (courseId) {
            localStorage.setItem(`activeTab_${courseId}`, tab);
        }
    };

    // Reset pagination and restore saved tab when course changes
    useEffect(() => {
        setCurrentPage(1);
        setCurrentClassWorkPage(1);

        // Restore saved tab for this course (or default to attendance)
        if (courseId) {
            const savedTab = localStorage.getItem(`activeTab_${courseId}`);
            setActiveTabState(savedTab || 'attendance');
        } else {
            setActiveTabState('attendance');
        }
    }, [courseId]);

    // Fetch students and enrollments when selectedCourse changes or on mount
    useEffect(() => {
        const loadData = async () => {
            if (!selectedCourse) return;

            // Skip if data is already loaded for this course (prevents reload on tab changes)
            if (dataLoadedForCourseRef.current === selectedCourse.id && enrollments.length > 0) {
                console.log('Attendance: Skipping data reload - already loaded for course:', selectedCourse.id);
                return;
            }

            try {
                // 1. Try Cache
                const studentsCacheKey = 'all_students_cache'; // Global students cache
                const enrollmentsCacheKey = `enrollments_${selectedCourse.id}`;

                const cachedStudents = loadFromCache(studentsCacheKey);
                const cachedEnrollments = selectedCourse ? loadFromCache(enrollmentsCacheKey) : null;

                if (cachedStudents) {
                    // Fix: Handle legacy cache structure where students might be { data: [], count: ... }
                    const validStudents = Array.isArray(cachedStudents)
                        ? cachedStudents
                        : (cachedStudents.data && Array.isArray(cachedStudents.data))
                            ? cachedStudents.data
                            : [];

                    if (validStudents.length > 0) {
                        setStudents(validStudents);
                    }
                }

                if (cachedEnrollments) setEnrollments(cachedEnrollments);

                if (!cachedStudents || (!cachedEnrollments && selectedCourse)) {
                    setLoadingData(true);
                } else {
                    setLoadingData(false); // Show content immediately if we have cache
                }

                console.log('Loading data for course:', selectedCourse?.id);

                // 2. Fetch Fresh (Parallel)
                const promises = [fetchStudents()];
                if (selectedCourse) {
                    promises.push(fetchEnrollments(selectedCourse.id));
                }

                const [studentsData, enrollmentsData] = await Promise.all(promises);

                console.log('Students fetched:', studentsData?.data?.length);
                setStudents(studentsData.data || []);
                saveToCache(studentsCacheKey, studentsData.data || [], 60);

                if (selectedCourse && enrollmentsData) {
                    console.log('Enrollments fetched:', enrollmentsData?.length);
                    setEnrollments(enrollmentsData);
                    saveToCache(enrollmentsCacheKey, enrollmentsData, 30);

                    // Fetch sessions metadata (cancelled sessions, etc.)
                    try {
                        const sessions = await fetchSessions(selectedCourse.id);
                        console.log('Sessions metadata fetched:', sessions?.length);
                        setSessionsMetadata(sessions || []);
                        // Mark data as loaded for this course
                        dataLoadedForCourseRef.current = selectedCourse.id;
                    } catch (sessionsError) {
                        console.error('Error fetching sessions:', sessionsError);
                        // Non-critical, don't show error to user
                    }
                }

            } catch (error) {
                console.error('Error loading data:', error);
                setNotification({ type: 'error', message: `فشل تحميل البيانات: ${error.message || 'خطأ غير معروف'}` });
            } finally {
                setLoadingData(false);
            }
        };
        loadData();

        // Debug Connection
        const checkConnection = async () => {
            try {
                await pb.collection('students').getList(1, 1, { fields: 'id' });
                console.log('Database Connection Verified');
            } catch (error) {
                console.error('Connection Check Failed:', error);
                setNotification({ type: 'error', message: `خطأ في الاتصال بقاعدة البيانات: ${error.message}` });
            }
        };
        checkConnection();
    }, [selectedCourse?.id]);


    // --- State for Attendance ---
    // Instead of just date, we now track session metadata
    // --- State for Attendance ---
    // Instead of just date, we now track session metadata
    const [sessionType, setSessionType] = useState('lecture');
    const [sessionNumber, setSessionNumber] = useState(1);

    // Restore session state when course changes
    useEffect(() => {
        if (selectedCourse?.id) {
            const savedState = localStorage.getItem(`attendance_state_${selectedCourse.id}`);
            if (savedState) {
                try {
                    const { type, number } = JSON.parse(savedState);
                    if (type) setSessionType(type);
                    if (number) setSessionNumber(parseInt(number));
                } catch (e) {
                    console.error('Failed to parse saved session state');
                }
            } else {
                // Default if no saved state
                setSessionType('lecture');
                setSessionNumber(1);
            }
        }
    }, [selectedCourse?.id]);

    // Save session state on change
    useEffect(() => {
        if (selectedCourse?.id) {
            localStorage.setItem(`attendance_state_${selectedCourse.id}`, JSON.stringify({
                type: sessionType,
                number: sessionNumber
            }));
        }
    }, [sessionType, sessionNumber, selectedCourse?.id]);

    const [isSessionTypeOpen, setIsSessionTypeOpen] = useState(false);
    const [isQrConfirmationModalOpen, setIsQrConfirmationModalOpen] = useState(false);

    // Track session metadata (cancelled status, dates, etc.)
    // Structure: { id: 'courseId-type-number', course_id, type, number, date, status: 'active' | 'cancelled' }
    // Track session metadata (cancelled status, dates, etc.)
    // Structure: { id: 'courseId-type-number', course_id, type, number, date, status: 'active' | 'cancelled', reason: '' }
    // Track session metadata
    const [sessionsMetadata, setSessionsMetadata] = useState([]);
    const [attendanceData, setAttendanceData] = useState([]);
    const [exportDates, setExportDates] = useState({ start: '', end: '' });
    const [exportSignatures, setExportSignatures] = useState({ instructorName: '', taName: '' });

    // Absent Modal State
    const [isAbsentModalOpen, setIsAbsentModalOpen] = useState(false);
    const [absentStudentsList, setAbsentStudentsList] = useState([]);
    const [isLoadingSettings, setIsLoadingSettings] = useState(false);
    const [sessionPin, setSessionPin] = useState(null); // For Smart Instructor Link
    const [isSmartLinkCopied, setIsSmartLinkCopied] = useState(false); // For copy button feedback

    // Auto-fill signatures from course defaults
    useEffect(() => {
        if (selectedCourse?.pdf_settings) {
            setExportSignatures({
                instructorName: selectedCourse.pdf_settings.instructorName || '',
                taName: selectedCourse.pdf_settings.taName || ''
            });
        }
    }, [selectedCourse?.id, selectedCourse?.pdf_settings?.instructorName, selectedCourse?.pdf_settings?.taName]);

    const [isFetchingData, setIsFetchingData] = useState(false);

    // Fetch attendance records when selectedCourse changes
    useEffect(() => {
        if (!selectedCourse) return;

        const loadCourseData = async () => {
            const attendanceCacheKey = `attendance_records_${selectedCourse.id}`;
            const gradesCacheKey = `student_grades_${selectedCourse.id}`;
            const itemsCacheKey = `grade_items_${selectedCourse.id}`;

            const cachedAttendance = loadFromCache(attendanceCacheKey);
            const cachedGrades = loadFromCache(gradesCacheKey);
            const cachedItems = loadFromCache(itemsCacheKey);

            // Instant Render from Cache
            const hasCache = cachedAttendance && cachedGrades && cachedItems;

            if (hasCache) {
                setAttendanceData(cachedAttendance);
                setStudentGrades(cachedGrades);
                setGradeItems(cachedItems.map(item => ({ ...item, category: item.type })));
                // Don't show spinner if we have data
                setIsFetchingData(false);
            } else {
                setIsFetchingData(true);
            }

            try {
                // Parallel fetch for speed
                const [attendancePromise, gradesPromise, gradeItemsPromise] = [
                    fetchAttendanceRecords(selectedCourse.id),
                    fetchStudentGrades(selectedCourse.id),
                    fetchGradeItems(selectedCourse.id)
                ];

                const [attendanceRecords, grades, items] = await Promise.all([
                    attendancePromise,
                    gradesPromise,
                    gradeItemsPromise
                ]);

                // Update state
                setAttendanceData(attendanceRecords);
                setStudentGrades(grades);

                const mappedItems = items.map(item => ({ ...item, category: item.type }));
                setGradeItems(mappedItems);

                // Update Cache
                saveToCache(attendanceCacheKey, attendanceRecords, 5); // 5 mins
                saveToCache(gradesCacheKey, grades, 10); // 10 mins
                saveToCache(itemsCacheKey, items, 30); // 30 mins (structure changes less often)

            } catch (error) {
                console.error('Error loading course data:', error);
                // Only show error notification if we don't have cached data to show
                if (!hasCache) {
                    setNotification({ type: 'error', message: 'فشل تحميل بيانات المقرر' });
                }
            } finally {
                setIsFetchingData(false);
            }
        };

        loadCourseData();

        // Real-time Subscription using PocketBase
        let unsubscribe;
        const setupSubscription = async () => {
            try {
                unsubscribe = await pb.collection('attendance_records').subscribe('*', (e) => {
                    // Only process events for this course
                    if (e.record.course_id !== selectedCourse.id) return;

                    if (e.action === 'create') {
                        setAttendanceData(prev => {
                            const exists = prev.some(item =>
                                item.id === e.record.id ||
                                (item.id.startsWith('temp-') &&
                                    item.student_id === e.record.student_id &&
                                    item.course_id === e.record.course_id &&
                                    item.type === e.record.type &&
                                    item.session_number === e.record.session_number)
                            );
                            if (exists) {
                                return prev.map(item => {
                                    if (item.id.startsWith('temp-') &&
                                        item.student_id === e.record.student_id &&
                                        item.course_id === e.record.course_id &&
                                        item.type === e.record.type &&
                                        item.session_number === e.record.session_number) {
                                        return e.record;
                                    }
                                    return item;
                                });
                            }
                            return [...prev, e.record];
                        });
                    } else if (e.action === 'update') {
                        setAttendanceData(prev => prev.map(item => item.id === e.record.id ? e.record : item));
                    } else if (e.action === 'delete') {
                        setAttendanceData(prev => prev.filter(item => item.id !== e.record.id));
                    }
                });
            } catch (err) {
                console.warn('Real-time subscription failed:', err);
            }
        };
        setupSubscription();

        return () => {
            if (unsubscribe) {
                pb.collection('attendance_records').unsubscribe();
            }
        };
    }, [selectedCourse?.id]);


    const [rapidAttendanceId, setRapidAttendanceId] = useState('');
    const [lastMarkedStudent, setLastMarkedStudent] = useState(null);
    const [isEditCourseModalOpen, setIsEditCourseModalOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);

    // --- State for Class Work ---
    const [gradeItems, setGradeItems] = useState([]);
    const [studentGrades, setStudentGrades] = useState([]);
    const [rapidGradeId, setRapidGradeId] = useState('');

    // --- State for Search Modal ---
    const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchedStudent, setSearchedStudent] = useState(null);

    const [isCreateCourseModalOpen, setIsCreateCourseModalOpen] = useState(false);
    const [newCourseData, setNewCourseData] = useState({ name: '', code: '', department: '', collaborators: [] });
    const [courseCreationFile, setCourseCreationFile] = useState(null);
    const [inviteEmail, setInviteEmail] = useState('');
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
    const [inviteCourseId, setInviteCourseId] = useState(null);
    const [isInviteSending, setIsInviteSending] = useState(false);
    const [isCreatingCourse, setIsCreatingCourse] = useState(false);
    const [tempSettings, setTempSettings] = useState({ weights: { lecture: 1, section: 1, lab: 1 }, thresholds: { warning1: 2, warning2: 4, deprivation: 6 } });

    // Ref to track the last course ID we loaded settings for (prevents reloading on every selectedCourse change)
    const settingsLoadedForCourseRef = useRef(null);

    // Initialize settings when FIRST entering settings tab for a course (not on every change)
    useEffect(() => {
        // Only load settings if:
        // 1. We're on the settings tab
        // 2. We have a selected course
        // 3. We haven't already loaded settings for this course
        if (activeTab === 'settings' && selectedCourse && settingsLoadedForCourseRef.current !== selectedCourse.id) {
            settingsLoadedForCourseRef.current = selectedCourse.id;
            const weights = selectedCourse.attendanceWeights || selectedCourse.attendance_weights || {};
            const thresholds = selectedCourse.warningThresholds || selectedCourse.warning_thresholds || {};
            const caps = selectedCourse.categoryCaps || selectedCourse.category_caps || {};
            const startDates = selectedCourse.startDates || selectedCourse.start_dates || {};
            const gradingRules = selectedCourse.gradingRules || selectedCourse.grading_rules || {};

            setTempSettings({
                attendanceWeights: {
                    lecture: parseFloat(weights.lecture) || 1,
                    section: parseFloat(weights.section) || 1,
                    lab: parseFloat(weights.lab) || 1
                },
                warningThresholds: {
                    warning1: parseInt(thresholds.warning1) || 2,
                    warning2: parseInt(thresholds.warning2) || 4,
                    deprivation: parseInt(thresholds.deprivation) || 6
                },
                structure: selectedCourse.structure || 'lecture_section',
                categoryCaps: {
                    quiz: caps.quiz || 0,
                    assignment: caps.assignment || 0,
                    project: caps.project || 0,
                    midterm: caps.midterm || 0,
                    final: caps.final || 0,
                    bonus: caps.bonus || 0,
                    participation: caps.participation || 0,
                    yearWork: caps.yearWork || caps.year_work || 0
                },
                gradingRules: {
                    quiz: gradingRules.quiz || { method: 'sum', count: 0 },
                    assignment: gradingRules.assignment || { method: 'sum', count: 0 }
                },
                startDates: {
                    lecture: startDates.lecture || null,
                    section: startDates.section || null,
                    lab: startDates.lab || null
                },
                pdfSettings: {
                    universityName: selectedCourse.pdf_settings?.universityName || "Egyptian Russian University",
                    facultyName: selectedCourse.pdf_settings?.facultyName || "Faculty of Management, Economics and Business Technology",
                    stripColorStart: selectedCourse.pdf_settings?.stripColorStart || "#ffd6d6",
                    stripColorEnd: selectedCourse.pdf_settings?.stripColorEnd || "#ffcccc",
                    logoUrl: selectedCourse.pdf_settings?.logoUrl || null,
                    footerText: selectedCourse.pdf_settings?.footerText || "© Edumatrix",
                    footerLogo: selectedCourse.pdf_settings?.footerLogo || null,
                    pageNumberStyle: selectedCourse.pdf_settings?.pageNumberStyle || "page_x_of_y",
                    defaultInstructorName: selectedCourse.pdf_settings?.instructorName || '',
                    defaultTaName: selectedCourse.pdf_settings?.taName || ''
                }
            });

            // Always sync signatures with the source of truth (selectedCourse) when entering the tab
            const pdfSettings = selectedCourse.pdfSettings || selectedCourse.pdf_settings || {};

            setExportSignatures({
                instructorName: pdfSettings.instructorName || '',
                taName: pdfSettings.taName || ''
            });
        }
    }, [activeTab, selectedCourse?.id]); // Only re-run when tab or course changes, not on every property change
    const [settingsError, setSettingsError] = useState(null);

    // Team Management State
    const [teamData, setTeamData] = useState({ collaborators: [], invitations: [] });
    const [loadingTeam, setLoadingTeam] = useState(false);

    // Fetch team data when modal opens
    useEffect(() => {
        if (isInviteModalOpen && inviteCourseId) {
            fetchTeamData();
        }
    }, [isInviteModalOpen, inviteCourseId]);

    const fetchTeamData = async () => {
        setLoadingTeam(true);
        try {
            const [collabs, invites] = await Promise.all([
                fetchCourseCollaborators(inviteCourseId),
                fetchCourseInvitations(inviteCourseId)
            ]);
            setTeamData({ collaborators: collabs, invitations: invites });
        } catch (error) {
            console.error('Error fetching team data:', error);
            const msg = error.message || error.details || error.hint || 'فشل تحميل بيانات الفريق';
            setNotification({ type: 'error', message: msg });
        } finally {
            setLoadingTeam(false);
        }
    };

    const handleCancelInvitation = (invitationId) => {
        setConfirmModal({
            isOpen: true,
            title: 'إلغاء الدعوة',
            message: 'هل أنت متأكد من إلغاء هذه الدعوة؟',
            type: 'warning',
            onConfirm: async () => {
                try {
                    await cancelCourseInvitation(invitationId);
                    setTeamData(prev => ({
                        ...prev,
                        invitations: prev.invitations.filter(i => i.id !== invitationId)
                    }));
                    setNotification({ type: 'success', message: 'تم إلغاء الدعوة بنجاح' });
                } catch (error) {
                    console.error('Error cancelling invitation:', error);
                    setNotification({ type: 'error', message: 'فشل إلغاء الدعوة' });
                }
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
        });
    };

    const handleRevokeTeamMember = (userId) => {
        setConfirmModal({
            isOpen: true,
            title: 'إزالة مدرس',
            message: 'هل أنت متأكد من إزالة هذا المدرس من الفريق؟ سيتم سحب جميع صلاحياته من المقرر.',
            type: 'danger',
            onConfirm: async () => {
                try {
                    await removeCollaborator(inviteCourseId, userId);
                    setTeamData(prev => ({
                        ...prev,
                        collaborators: prev.collaborators.filter(c => c.user_id !== userId)
                    }));
                    setNotification({ type: 'success', message: 'تمت إزالة المدرس بنجاح' });
                } catch (error) {
                    console.error('Error removing collaborator:', error);
                    setNotification({ type: 'error', message: 'فشل إزالة المدرس' });
                }
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
        });
    };

    // State for Add Student Modal
    const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);
    const [newStudentData, setNewStudentData] = useState({ name: '', university_id: '' });

    // State for Add Grade Item Modal
    const [isAddGradeItemModalOpen, setIsAddGradeItemModalOpen] = useState(false);
    const [newGradeItemData, setNewGradeItemData] = useState({ name: '', max_score: 10, category: 'quiz', session_type: 'lecture' });

    // State for Save Button
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    // State for Rapid Grade Entry
    const [rapidGradeData, setRapidGradeData] = useState({ studentId: '', gradeItemId: '', score: '' });
    const [lastGradedStudent, setLastGradedStudent] = useState(null);
    const [selectedReportGradeItem, setSelectedReportGradeItem] = useState('');
    const [selectedReportWeek, setSelectedReportWeek] = useState(1);
    const [selectedReportSessionType, setSelectedReportSessionType] = useState('all');

    // State for Edit Grade Item Modal
    const [isEditGradeItemModalOpen, setIsEditGradeItemModalOpen] = useState(false);
    const [editingGradeItem, setEditingGradeItem] = useState(null);
    const [cancellationReason, setCancellationReason] = useState('');
    const [isCancellationModalOpen, setIsCancellationModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);

    // State for QR Code
    const [qrConfig, setQrConfig] = useState({
        type: 'lecture',
        week: 1,
        hours: 2,
        minutes: 0,
        date: new Date().toISOString().split('T')[0]
    });
    const [generatedQr, setGeneratedQr] = useState(null);
    const [isCopied, setIsCopied] = useState(false);
    const [notification, setNotification] = useState(null);
    // State for Export Modal
    const [exportModalConfig, setExportModalConfig] = useState({ isOpen: false, type: '', data: null, selectedItems: [] });
    // State for Device Details Modal
    const [viewingDevicesFor, setViewingDevicesFor] = useState(null);
    const [timeLeft, setTimeLeft] = useState(null);
    const [selectedStudents, setSelectedStudents] = useState([]);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [currentClassWorkPage, setCurrentClassWorkPage] = useState(1);
    const [studentsPerPage, setStudentsPerPage] = useState(10); // Restored!
    const [isStudentsPerPageOpen, setIsStudentsPerPageOpen] = useState(false);
    const [isClassWorkStudentsPerPageOpen, setIsClassWorkStudentsPerPageOpen] = useState(false);

    // Absent Students Modal Pagination
    const [absentStudentsPage, setAbsentStudentsPage] = useState(1);
    const [absentStudentsPerPage, setAbsentStudentsPerPage] = useState(10);
    const [isAbsentStudentsPerPageOpen, setIsAbsentStudentsPerPageOpen] = useState(false);

    // Bulk Grade Modal State
    const [bulkGradeModal, setBulkGradeModal] = useState({
        isOpen: false,
        gradeItemId: '',
        score: ''
    });

    // Ref for debounced grade saving
    // Ref for debounced grade saving
    const gradeSaveTimeouts = React.useRef({});

    // Confirmation Modal State
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        type: 'info', // 'info', 'warning', 'danger'
        onConfirm: null
    });

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedStudents(enrolledStudents.map(s => s.id));
        } else {
            setSelectedStudents([]);
        }
    };

    const handleSelectStudent = (studentId) => {
        setSelectedStudents(prev => {
            if (prev.includes(studentId)) {
                return prev.filter(id => id !== studentId);
            } else {
                return [...prev, studentId];
            }
        });
    };

    const handleBulkAction = async (status) => {
        if (selectedStudents.length === 0) return;

        const actionText = status === 'delete' ? 'إلغاء تسجيل' :
            status === 'present' ? 'تسجيل حضور' :
                status === 'absent' ? 'تسجيل غياب' : 'تسجيل عذر';

        const actionType = status === 'delete' ? 'danger' : 'warning';

        const actionDescription = status === 'delete'
            ? 'سيتم حذف جميع سجلات الحضور للطلاب المحددين من هذا المقرر، وإلغاء تسجيلهم. الطلاب غير المسجلين في كورسات أخرى سيتم حذفهم نهائياً.'
            : `سيتم ${actionText} لجميع الطلاب المحددين.`;

        // Show confirmation modal
        setConfirmModal({
            isOpen: true,
            title: `${actionText} - ${selectedStudents.length} طالب`,
            message: actionDescription,
            type: actionType,
            onConfirm: async () => {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                await executeAction(status);
            }
        });
    };

    const executeAction = async (status) => {
        try {
            if (status === 'delete') {
                console.log('🗑️ Unenrolling students from course:', selectedStudents);

                // Use the new unenroll function
                const result = await unenrollStudentsFromCourse(selectedCourse.id, selectedStudents);

                console.log('✅ Unenroll result:', result);

                if (result.enrollments_deleted === 0) {
                    throw new Error('لم يتم حذف أي طلاب. قد يكونوا غير مسجلين في هذا المقرر.');
                }

                // Optimistic Update: Remove from local state
                setAttendanceData(prev => prev.filter(log =>
                    !(selectedStudents.includes(log.student_id) && log.course_id === selectedCourse.id)
                ));

                // Show success message
                const messages = [
                    `تم إلغاء تسجيل ${result.enrollments_deleted} طالب من المقرر`,
                    `تم حذف ${result.attendance_deleted} سجل حضور`
                ];

                if (result.students_deleted > 0) {
                    messages.push(`تم حذف ${result.students_deleted} طالب نهائياً من النظام (غير مسجلين في كورسات أخرى)`);
                }

                setNotification({
                    type: 'success',
                    message: messages.join(' • ')
                });
                setTimeout(() => setNotification(null), 5000);
                setSelectedStudents([]);

                // Refresh enrollments to update UI
                const updatedEnrollments = await fetchEnrollments(selectedCourse.id);
                setEnrollments(prev => prev.filter(e =>
                    !(e.course_id === selectedCourse.id && selectedStudents.includes(e.student_id))
                ));

            } else {
                // Existing logic for Present/Absent/Excused
                // Optimistic Update
                const updatedData = [...attendanceData];
                const recordsToInsert = [];

                for (const studentId of selectedStudents) {
                    const existingIndex = updatedData.findIndex(log =>
                        log.course_id === selectedCourse.id &&
                        log.student_id === studentId &&
                        log.type === sessionType &&
                        (log.session_number === sessionNumber || log.week === sessionNumber)
                    );

                    if (existingIndex >= 0) {
                        updatedData[existingIndex] = { ...updatedData[existingIndex], status };
                        // We need to update this on server too
                        await updateAttendanceStatus(updatedData[existingIndex].id, status);
                    } else {
                        const newRecord = {
                            course_id: selectedCourse.id,
                            student_id: studentId,
                            date: new Date().toISOString().split('T')[0],
                            status,
                            type: sessionType,
                            session_number: sessionNumber,
                            week: sessionNumber
                        };
                        updatedData.push({ ...newRecord, id: 'temp-' + Math.random() });
                        // We need to insert this on server
                        await markAttendance(newRecord);
                    }
                }
                setAttendanceData(updatedData);

                // Show success notification
                setNotification({ type: 'success', message: 'تم تنفيذ العملية بنجاح' });
                setTimeout(() => setNotification(null), 3000);
                setSelectedStudents([]);
            }

        } catch (error) {
            console.error('Error in bulk action:', error);
            setNotification({ type: 'error', message: 'حدث خطأ: ' + (error.message || 'خطأ غير معروف') });
            // Ideally revert optimistic update here, but for simplicity we'll just show error
            // A full revert would require storing previous state
        }
    };

    // Ref to track active IDs for rotation
    const activeIdsRef = React.useRef([]);

    // Effect for Dynamic QR Rotation
    useEffect(() => {
        let intervalId;

        if (generatedQr) {
            const updateQr = () => {
                const expiresAt = Date.now() + 15000; // Valid for 15 seconds (10s rotation + 5s grace)
                const payload = {
                    c: selectedCourse.id,
                    t: qrConfig.type,
                    w: qrConfig.week,
                    x: expiresAt,
                    r: Math.random().toString(36).substring(7) // Random salt
                };

                // Encode payload to Base64 to act as the "Secure Token"
                const token = btoa(JSON.stringify(payload));

                // For the instructor view, we still use the API to render the QR, but the CONTENT is now just the token
                // The student app will scan this token, decode it, and use the data
                const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(token)}`;

                setGeneratedQr({ link: token, qrUrl, shortId: 'SECURE-QR' });
            };

            // Initial update
            updateQr();

            // Rotate every 10 seconds
            intervalId = setInterval(updateQr, 10000);
        }

        return () => {
            if (intervalId) clearInterval(intervalId);
        };
    }, [generatedQr?.shortId]); // Depend on the existence of a QR session, not the content itself to avoid loops

    const handleSessionEnd = async () => {
        if (!selectedCourse) return;

        const currentSessionType = qrConfig.type;
        const currentSessionNumber = qrConfig.week;

        // Get all students enrolled in this course
        // Safety check: Ensure students is an array
        const studentsList = Array.isArray(students) ? students : (students?.data || []);

        const enrolledStudents = enrollments
            .filter(e => e.course_id === selectedCourse.id)
            .map(e => studentsList.find(s => s.id === e.student_id))
            .filter(Boolean);

        const absentRecords = [];

        enrolledStudents.forEach(student => {
            // Check if student already has a record for this session
            const hasRecord = attendanceData.some(log =>
                log.course_id === selectedCourse.id &&
                log.student_id === student.id &&
                log.type === currentSessionType &&
                (log.session_number === currentSessionNumber || log.week === currentSessionNumber)
            );

            if (!hasRecord) {
                // Mark as absent
                absentRecords.push({
                    course_id: selectedCourse.id,
                    student_id: student.id,
                    date: new Date().toISOString().split('T')[0],
                    status: 'absent',
                    type: currentSessionType,
                    session_number: currentSessionNumber
                });
            }
        });

        if (absentRecords.length > 0) {
            try {
                await bulkMarkAttendance(absentRecords);
                setNotification({ type: 'info', message: `تم انتهاء الجلسة. تم تسجيل ${absentRecords.length} طالب كغائبين تلقائياً.` });

                // Show absent students modal
                const absentDetails = enrolledStudents
                    .filter(s => absentRecords.some(r => r.student_id === s.id))
                    .sort((a, b) => (a.university_id || '').localeCompare(b.university_id || ''));

                setAbsentStudentsList(absentDetails);
                setIsAbsentModalOpen(true);

            } catch (error) {
                console.error('Error auto-marking absent:', error);
                setNotification({ type: 'error', message: 'حدث خطأ أثناء تسجيل الغياب التلقائي' });
            }
        } else {
            setNotification({ type: 'info', message: 'تم انتهاء الجلسة. جميع الطلاب مسجلين بالفعل.' });
        }

        // Clear QR and Timer
        setGeneratedQr(null);
        setTimeLeft(null);
        setTimeout(() => setNotification(null), 5000);
    };
    // --- Timer Effect ---
    useEffect(() => {
        let interval;
        if (generatedQr && timeLeft > 0) {
            interval = setInterval(() => {
                setTimeLeft((prev) => {
                    if (prev <= 1000) {
                        clearInterval(interval);
                        handleSessionEnd();
                        return 0;
                    }
                    return prev - 1000;
                });
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [generatedQr, timeLeft]);

    const enrolledStudents = useMemo(() => {
        if (!selectedCourse) return [];
        return enrollments
            .filter(e => e.course_id === selectedCourse.id)
            .map(e => e.student || students.find(s => s.id === e.student_id))
            .filter(Boolean);
    }, [selectedCourse, enrollments, students]);

    const isSessionCancelled = useMemo(() => {
        if (!selectedCourse) return false;
        const session = sessionsMetadata.find(s =>
            s.course_id === selectedCourse.id &&
            s.type === sessionType &&
            (s.number === sessionNumber || s.session_number === sessionNumber) &&
            s.status === 'cancelled'
        );
        return !!session;
    }, [selectedCourse, sessionsMetadata, sessionType, sessionNumber]);

    // --- Excel Import/Export Handlers ---
    const handleDownloadTemplate = () => {
        const ws = XLSX.utils.aoa_to_sheet([
            ['الاسم', 'الرقم الجامعي']
        ]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Students");
        XLSX.writeFile(wb, "students_template.xlsx");
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (evt) => {
            const bstr = evt.target.result;
            const wb = XLSX.read(bstr, { type: 'binary' });
            const wsname = wb.SheetNames[0];
            const ws = wb.Sheets[wsname];
            const data = XLSX.utils.sheet_to_json(ws);

            if (!data || data.length === 0) {
                setNotification({ type: 'warning', message: 'الملف فارغ أو لا يحتوي على بيانات صالحة' });
                setTimeout(() => setNotification(null), 3000);
                return;
            }

            try {
                setNotification({ type: 'info', message: 'جاري معالجة البيانات...' });

                // 1. Prepare Data
                const potentialStudents = data.map(row => {
                    const name = row['name'] || row['Name'] || row['الاسم'];
                    const uid = row['university_id'] || row['University ID'] || row['الرقم الجامعي'] || row['id'];
                    if (name && uid) {
                        return { name, university_id: String(uid) }; // Ensure ID is string
                    }
                    return null;
                }).filter(Boolean);

                if (potentialStudents.length === 0) {
                    setNotification({ type: 'error', message: 'لم يتم العثور على أعمدة صالحة (الاسم، الرقم الجامعي)' });
                    setTimeout(() => setNotification(null), 3000);
                    return;
                }

                // 2. Bulk Create/Upsert Students (Handles Duplicates Intelligently)
                // This will return ALL students (newly created OR existing ones found by ID)
                const processedStudents = await bulkCreateStudents(potentialStudents, currentUserId);

                if (!processedStudents || processedStudents.length === 0) {
                    throw new Error('No students returned from processing');
                }

                // 3. Bulk Enroll in Current Course
                // Only enroll students who are not already enrolled
                const currentEnrollmentIds = new Set(enrollments.filter(e => e.course_id === selectedCourse.id).map(e => e.student_id));
                const studentsToEnroll = processedStudents
                    .filter(s => !currentEnrollmentIds.has(s.id))
                    .map(s => s.id);

                let enrolledCount = 0;
                if (studentsToEnroll.length > 0) {
                    const createdEnrollments = await bulkEnrollStudents(selectedCourse.id, studentsToEnroll);
                    setEnrollments(prev => [...prev, ...createdEnrollments]);
                    enrolledCount = createdEnrollments.length;

                    // Update global students state with any new students that weren't there before
                    setStudents(prev => {
                        const existingIds = new Set(prev.map(s => s.id));
                        const uniqueNewStudents = processedStudents.filter(s => !existingIds.has(s.id));
                        return [...prev, ...uniqueNewStudents];
                    });
                }

                setNotification({ type: 'success', message: `تمت المعالجة: ${processedStudents.length} طالب. (تم تسجيل ${enrolledCount} جدد في المقرر)` });

            } catch (error) {
                console.error('Error processing file:', error);
                setNotification({ type: 'error', message: 'حدث خطأ أثناء معالجة الملف: ' + (error.message || 'خطأ غير معروف') });
            }
            setTimeout(() => setNotification(null), 5000);
        };
        reader.readAsBinaryString(file);
    };

    // --- Course & Settings Handlers ---
    const handleAddStudent = async (e) => {
        e.preventDefault();
        if (newStudentData.name && newStudentData.university_id) {
            try {
                // 1. Check if student exists or create new
                let student = students.find(s => s.university_id === newStudentData.university_id);

                if (!student) {
                    const user = pb.authStore.record;
                    if (user) {
                        student = await createStudent(newStudentData, user.id);
                        setStudents(prev => [...prev, student]);
                    }
                }

                // 2. Enroll in course
                const isEnrolled = enrollments.some(e => e.course_id === selectedCourse.id && e.student_id === student.id);
                if (!isEnrolled) {
                    const newEnrollment = await enrollStudent(selectedCourse.id, student.id);
                    setEnrollments(prev => [...prev, newEnrollment]);
                    setNotification({ type: 'success', message: 'تم إضافة الطالب بنجاح' });
                } else {
                    setNotification({ type: 'warning', message: 'الطالب مسجل بالفعل في هذا المقرر' });
                }

                setNewStudentData({ name: '', university_id: '' });
                setIsAddStudentModalOpen(false);
                setRapidAttendanceId(student.university_id);
            } catch (error) {
                console.error('Error adding student:', error);
                setNotification({ type: 'error', message: 'حدث خطأ أثناء إضافة الطالب' });
            }
            setTimeout(() => setNotification(null), 3000);
        }
    };

    const handleOpenSettings = async () => {
        if (!selectedCourse || isLoadingSettings) return;

        setIsLoadingSettings(true);

        // Use the local selectedCourse data (already updated after save)
        // Don't fetch from API as it may return stale data
        const courseData = selectedCourse;

        const pdfSettings = courseData.pdfSettings || courseData.pdf_settings || {};

        setTempSettings({
            attendanceWeights: courseData.attendanceWeights || courseData.attendance_weights || { lecture: 1, section: 1, lab: 1 },
            warningThresholds: courseData.warningThresholds || courseData.warning_thresholds || { warning1: 10, warning2: 20, deprivation: 25 },
            categoryCaps: courseData.categoryCaps || courseData.category_caps || {},
            structure: courseData.structure || 'lecture_section',
            startDates: courseData.startDates || courseData.start_dates || {},
            gradingRules: courseData.gradingRules || courseData.grading_rules || {},
            pdfSettings: pdfSettings,
            smartPin: courseData.smartPin || courseData.smart_pin || ''
        });

        // Load default signatures from pdf_settings
        setExportSignatures({
            instructorName: pdfSettings.instructorName || '',
            taName: pdfSettings.taName || ''
        });

        // Reset the settings loaded ref to allow reloading when entering settings tab again
        settingsLoadedForCourseRef.current = null;

        setActiveTab('settings');
        setIsLoadingSettings(false);
    };

    const handleSaveWeights = (e) => {
        if (e) e.preventDefault();
        if (!selectedCourse) return;

        // Validation: Year Work Total
        const caps = tempSettings.categoryCaps || {};
        const yearWorkTotal = caps.yearWork || 0;
        const componentsSum = (caps.quiz || 0) + (caps.assignment || 0) + (caps.bonus || 0) + (caps.participation || 0) + (caps.project || 0);

        console.log('=== SAVE SETTINGS DEBUG ===');
        console.log('tempSettings:', tempSettings);
        console.log('categoryCaps:', caps);
        console.log('yearWorkTotal:', yearWorkTotal);
        console.log('componentsSum:', componentsSum);
        console.log('Validation check:', componentsSum, '!==', yearWorkTotal, '=', componentsSum !== yearWorkTotal);

        if (componentsSum !== yearWorkTotal) {
            console.log('❌ VALIDATION FAILED - Components sum does not match yearWork total');
            setSettingsError(`مجموع بنود أعمال السنة (${componentsSum}) لا يساوي المجموع الكلي المحدد (${yearWorkTotal}). يرجى تعديل القيم.`);
            return;
        }

        console.log('✅ VALIDATION PASSED - Proceeding with save');

        setSettingsError(null);
        setIsSaving(true);

        const handleSave = async () => {
            try {
                // Clean and validate data before saving
                const cleanWeights = {
                    lecture: Number(tempSettings.attendanceWeights?.lecture ?? 1),
                    section: Number(tempSettings.attendanceWeights?.section ?? 1),
                    lab: Number(tempSettings.attendanceWeights?.lab ?? 1)
                };

                const cleanThresholds = {
                    warning1: Number(tempSettings.warningThresholds?.warning1 ?? 2),
                    warning2: Number(tempSettings.warningThresholds?.warning2 ?? 4),
                    deprivation: Number(tempSettings.warningThresholds?.deprivation ?? 6)
                };

                const cleanCaps = {
                    quiz: Number(tempSettings.categoryCaps?.quiz ?? 0),
                    assignment: Number(tempSettings.categoryCaps?.assignment ?? 0),
                    bonus: Number(tempSettings.categoryCaps?.bonus ?? 0),
                    participation: Number(tempSettings.categoryCaps?.participation ?? 0),
                    project: Number(tempSettings.categoryCaps?.project ?? 0),
                    midterm: Number(tempSettings.categoryCaps?.midterm ?? 0),
                    final: Number(tempSettings.categoryCaps?.final ?? 0),
                    yearWork: Number(tempSettings.categoryCaps?.yearWork ?? 0)
                };

                console.log('=== CLEAN VALUES BEFORE SAVE ===');
                console.log('tempSettings.categoryCaps:', tempSettings.categoryCaps);
                console.log('cleanCaps:', cleanCaps);

                // Prepare clean update data
                const currentPdfSettings = tempSettings.pdfSettings || {};
                const updatedPdfSettings = {
                    ...(selectedCourse.pdf_settings || {}),
                    ...currentPdfSettings,
                    instructorName: currentPdfSettings.defaultInstructorName || exportSignatures.instructorName || '',
                    taName: currentPdfSettings.defaultTaName || exportSignatures.taName || ''
                };
                delete updatedPdfSettings.defaultInstructorName;
                delete updatedPdfSettings.defaultTaName;

                const updateData = {
                    attendance_weights: cleanWeights,
                    warning_thresholds: cleanThresholds,
                    structure: tempSettings.structure || selectedCourse.structure,
                    grading_rules: tempSettings.gradingRules || selectedCourse.gradingRules,
                    category_caps: cleanCaps,
                    start_dates: tempSettings.startDates || selectedCourse.startDates,
                    pdf_settings: updatedPdfSettings,
                    smart_pin: tempSettings.smartPin
                };

                console.log('Saving course settings:', updateData);

                const savedCourse = await updateCourse(selectedCourse.id, updateData);

                console.log('=== SAVE RESPONSE ===');
                console.log('savedCourse:', savedCourse);
                console.log('savedCourse.category_caps:', savedCourse?.category_caps);
                console.log('savedCourse.attendance_weights:', savedCourse?.attendance_weights);

                const updatedLocalCourse = {
                    ...selectedCourse,
                    // From RPC response (snake_case)
                    ...savedCourse,
                    // Also set camelCase versions for local state consistency
                    attendanceWeights: savedCourse?.attendance_weights || cleanWeights,
                    attendance_weights: savedCourse?.attendance_weights || cleanWeights,
                    warningThresholds: savedCourse?.warning_thresholds || cleanThresholds,
                    warning_thresholds: savedCourse?.warning_thresholds || cleanThresholds,
                    categoryCaps: savedCourse?.category_caps || cleanCaps,
                    category_caps: savedCourse?.category_caps || cleanCaps,
                    gradingRules: savedCourse?.grading_rules || tempSettings.gradingRules || selectedCourse.gradingRules,
                    grading_rules: savedCourse?.grading_rules || tempSettings.gradingRules || selectedCourse.gradingRules,
                    startDates: savedCourse?.start_dates || tempSettings.startDates || selectedCourse.startDates,
                    start_dates: savedCourse?.start_dates || tempSettings.startDates || selectedCourse.startDates,
                    structure: savedCourse?.structure || tempSettings.structure || selectedCourse.structure,
                    pdf_settings: savedCourse?.pdf_settings || updatedPdfSettings,
                    pdfSettings: savedCourse?.pdf_settings || updatedPdfSettings,
                    smartPin: savedCourse?.smart_pin || tempSettings.smartPin,
                    smart_pin: savedCourse?.smart_pin || tempSettings.smartPin
                };

                const updatedCourses = courses.map(c =>
                    c.id === selectedCourse.id ? updatedLocalCourse : c
                );

                setCourses(updatedCourses);

                // Also update global DataContext courses so they persist after refresh
                if (setGlobalCourses) {
                    setGlobalCourses(updatedCourses);
                }

                // Note: selectedCourse is derived via useMemo from courses array, 
                // so no need to call setSelectedCourse which would change URL

                if (currentUserId) {
                    // Save to BOTH cache keys to ensure consistency
                    saveToCache(`attendance_courses_${currentUserId}`, updatedCourses, 60);
                    saveToCache(`data_courses_${currentUserId}`, updatedCourses, 60);
                }

                setExportSignatures({
                    instructorName: updatedPdfSettings.instructorName || '',
                    taName: updatedPdfSettings.taName || ''
                });

                // Update tempSettings with the saved clean values to keep them synced
                setTempSettings(prev => ({
                    ...prev,
                    attendanceWeights: cleanWeights,
                    warningThresholds: cleanThresholds,
                    categoryCaps: cleanCaps
                }));

                setIsSaving(false);
                setSaveSuccess(true);
                setNotification({ type: 'success', message: 'تم حفظ إعدادات المقرر بنجاح' });
                setTimeout(() => setNotification(null), 3000);
                setTimeout(() => setSaveSuccess(false), 3000);

            } catch (error) {
                console.error('Error saving course settings:', error);
                setSettingsError('فشل حفظ الإعدادات. يرجى المحاولة مرة أخرى (SQL Error Check DB).');
                setIsSaving(false);
            }
        };

        handleSave();
    };

    // Validation function for email
    const validateEmail = (email) => {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    };

    // Add collaborator handler
    const handleAddCollaborator = () => {
        const trimmedEmail = inviteEmail.trim();

        if (!trimmedEmail) {
            setNotification({ type: 'error', message: 'الرجاء إدخال بريد إلكتروني' });
            setTimeout(() => setNotification(null), 3000);
            return;
        }

        if (!validateEmail(trimmedEmail)) {
            setNotification({ type: 'error', message: 'الرجاء إدخال بريد إلكتروني صحيح' });
            setTimeout(() => setNotification(null), 3000);
            return;
        }

        if (newCourseData.collaborators.includes(trimmedEmail)) {
            setNotification({ type: 'error', message: 'هذا البريد الإلكتروني مضاف بالفعل' });
            setTimeout(() => setNotification(null), 3000);
            return;
        }

        setNewCourseData({
            ...newCourseData,
            collaborators: [...newCourseData.collaborators, trimmedEmail]
        });
        setInviteEmail('');
        setNotification({ type: 'success', message: 'تم إضافة المدرس بنجاح' });
        setTimeout(() => setNotification(null), 3000);
    };

    // Remove collaborator handler
    const handleRemoveCollaborator = (email) => {
        setNewCourseData({
            ...newCourseData,
            collaborators: newCourseData.collaborators.filter(e => e !== email)
        });
    };

    const handleLogoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            // Upload to PocketBase - store as a file on the course record
            const formData = new FormData();
            formData.append('logo', file);

            const updatedCourse = await pb.collection('courses').update(selectedCourse.id, formData);
            const publicUrl = pb.files.getUrl(updatedCourse, updatedCourse.logo);

            setTempSettings({
                ...tempSettings,
                pdfSettings: {
                    ...tempSettings.pdfSettings,
                    logoUrl: publicUrl
                }
            });

            setNotification({ type: 'success', message: 'تم رفع اللوجو بنجاح' });
            setTimeout(() => setNotification(null), 3000);

        } catch (error) {
            console.error('Error uploading logo:', error);
            setNotification({ type: 'error', message: 'فشل رفع اللوجو: ' + error.message });
        }
    };





    const handleCreateCourse = async (e) => {
        e.preventDefault();
        if (!newCourseData.name || !newCourseData.code) return;

        // Prevent duplicate submissions
        if (isCreatingCourse) {
            console.log('Course creation already in progress, ignoring duplicate submission');
            return;
        }

        setIsCreatingCourse(true);

        try {
            const user = pb.authStore.record;
            if (!user) throw new Error('User not authenticated');

            // Check for duplicate course code
            let existingCourse = null;
            try {
                existingCourse = await pb.collection('courses').getFirstListItem(
                    `code = "${newCourseData.code}" && creator_id = "${user.id}"`
                );
            } catch (e) {
                // Not found is expected
            }

            if (existingCourse) {
                setNotification({ type: 'error', message: `المقرر بكود "${newCourseData.code}" موجود بالفعل! الرجاء استخدام كود مختلف.` });
                setTimeout(() => setNotification(null), 5000);
                setIsCreatingCourse(false);
                return;
            }

            // 1. Create the Course
            const courseData = {
                name: newCourseData.name,
                code: newCourseData.code,
                department: newCourseData.department || null,
                collaborators: newCourseData.collaborators || [],
                settings: {
                    weights: { lecture: 1, section: 1, lab: 1 },
                    thresholds: { warning1: 2, warning2: 4, deprivation: 6 },
                    structure: 'lecture_section',
                    gradingRules: {
                        quiz: { method: 'sum', count: 0 },
                        assignment: { method: 'sum', count: 0 }
                    },
                    categoryCaps: { quiz: 10, assignment: 10, project: 20, midterm: 20, final: 40, bonus: 5 }
                }
            };

            const newCourse = await createCourse(courseData, user.id);
            console.log('Course created:', newCourse);

            // 2. Handle File Upload (if any)
            if (courseCreationFile) {
                console.log('Processing Excel file...');
                const reader = new FileReader();
                reader.onload = async (evt) => {
                    try {
                        const bstr = evt.target.result;
                        const wb = XLSX.read(bstr, { type: 'binary' });
                        const wsname = wb.SheetNames[0];
                        const ws = wb.Sheets[wsname];
                        const data = XLSX.utils.sheet_to_json(ws);
                        console.log('===== Excel Processing Debug =====');
                        console.log('Total rows in Excel:', data.length);
                        console.log('First 3 rows:', data.slice(0, 3));

                        if (data.length > 0) {
                            console.log('Column names found:', Object.keys(data[0]));
                        }

                        const studentsToCreate = [];
                        data.forEach((row, index) => {
                            const name = row['name'] || row['Name'] || row['الاسم'] || row['اسم'];
                            const uid = row['university_id'] || row['University ID'] || row['الرقم الجامعي'] || row['id'] || row['رقم'];

                            console.log(`Row ${index + 1}:`, {
                                rawRow: row,
                                extractedName: name,
                                extractedUID: uid
                            });

                            if (name && uid) {
                                studentsToCreate.push({
                                    name: String(name).trim(),
                                    university_id: String(uid).trim()
                                });
                            } else {
                                console.warn(`Row ${index + 1} skipped - Missing name or UID:`, { name, uid });
                            }
                        });

                        console.log('===== Processing Results =====');
                        console.log('Valid students to create:', studentsToCreate.length);
                        console.log('Students data:', studentsToCreate.slice(0, 5));

                        if (studentsToCreate.length > 0) {
                            // Bulk create students (returns created/existing students with IDs)
                            console.log('Calling bulkCreateStudents...');
                            const createdStudents = await bulkCreateStudents(studentsToCreate, user.id);
                            console.log('✓ Students created/updated:', createdStudents.length);

                            // Update local state
                            setStudents(prev => {
                                const existingIds = new Set(prev.map(s => s.id));
                                const newStudents = createdStudents.filter(s => !existingIds.has(s.id));
                                console.log('New students to add to state:', newStudents.length);
                                return [...prev, ...newStudents];
                            });

                            // Bulk enroll them
                            console.log('===== Starting Enrollment =====');
                            console.log('Course ID:', newCourse.id);
                            const studentIds = createdStudents.map(s => s.id);
                            console.log('Student IDs to enroll:', studentIds);

                            try {
                                const enrollments = await bulkEnrollStudents(newCourse.id, studentIds);
                                console.log('✓ Students enrolled successfully:', enrollments.length);
                                console.log('Enrollment details:', enrollments.slice(0, 3));

                                // Update enrollments state
                                setEnrollments(prev => {
                                    console.log('Previous enrollments count:', prev.length);
                                    const updated = [...prev, ...enrollments];
                                    console.log('Updated enrollments count:', updated.length);
                                    return updated;
                                });

                                // Finalize with success message
                                finalizeCreation(newCourse, studentsToCreate.length);
                            } catch (enrollError) {
                                console.error('❌ Enrollment failed:', enrollError);
                                console.error('Error details:', {
                                    message: enrollError.message,
                                    code: enrollError.code,
                                    details: enrollError.details
                                });
                                setNotification({
                                    type: 'error',
                                    message: `تم إنشاء المقرر ولكن فشل تسجيل الطلاب: ${enrollError.message}`
                                });
                                setTimeout(() => setNotification(null), 5000);
                                finalizeCreation(newCourse, 0);
                            }
                        } else {
                            console.warn('No valid students found in Excel file');
                            setNotification({ type: 'warning', message: 'لم يتم العثور على طلاب صالحين في الملف' });
                            finalizeCreation(newCourse, 0);
                        }

                    } catch (fileError) {
                        console.error('Error processing file:', fileError);
                        setNotification({ type: 'error', message: 'حدث خطأ أثناء معالجة الملف: ' + fileError.message });
                        setTimeout(() => setNotification(null), 5000);
                    }
                };
                reader.readAsBinaryString(courseCreationFile);
            } else {
                finalizeCreation(newCourse, 0);
            }

        } catch (error) {
            console.error('Error creating course:', error);
            setNotification({ type: 'error', message: 'حدث خطأ أثناء إنشاء المقرر: ' + error.message });
            setTimeout(() => setNotification(null), 3000);
        } finally {
            setIsCreatingCourse(false);
        }
    };

    const finalizeCreation = async (newCourse, studentCount = 0) => {
        // Close modal and reset form
        setNewCourseData({ name: '', code: '', department: '', collaborators: [] });
        setCourseCreationFile(null);
        setInviteEmail('');
        setIsCreateCourseModalOpen(false);
        setIsCreatingCourse(false);

        // Show success message
        addToast('تم إضافة المقرر بنجاح', 'success');

        // Remove local notification setting since we use toast
        // setNotification({ type: 'success', message });
        // setTimeout(() => setNotification(null), 5000);

        // Re-fetch courses using DataContext's refreshCourses to update global state
        // This ensures the course persists when navigating between tabs
        try {
            const updatedCourses = await refreshCourses();
            console.log('✓ Courses refreshed via DataContext with updated enrollment counts:', updatedCourses?.length);
        } catch (error) {
            console.error('Error refreshing courses:', error);
            // Fallback: just add the new course to local state (might show 0 enrollments until page refresh)
            setCourses(prev => [newCourse, ...prev]);
        }
    };

    const handleEditCourse = (course) => {
        setEditingCourse({ ...course });
        setIsEditCourseModalOpen(true);
    };

    const handleSaveEditedCourse = async (e) => {
        e.preventDefault();
        if (!editingCourse.name || !editingCourse.code) return;

        try {
            await pb.collection('courses').update(editingCourse.id, {
                name: editingCourse.name,
                code: editingCourse.code,
                department: editingCourse.department
            });

            setCourses(prev => prev.map(c => c.id === editingCourse.id ? editingCourse : c));
            if (selectedCourse?.id === editingCourse.id) {
                setSelectedCourse(editingCourse);
            }

            setIsEditCourseModalOpen(false);
            setEditingCourse(null);
            setNotification({ type: 'success', message: 'تم تحديث بيانات المقرر بنجاح' });
            setTimeout(() => setNotification(null), 3000);

        } catch (error) {
            console.error('Error updating course:', error);
            setNotification({ type: 'error', message: 'فشل تحديث المقرر: ' + error.message });
        }
    }; const handleInviteToCourse = (courseId) => {
        setInviteCourseId(courseId);
        setInviteEmail('');
        setIsInviteModalOpen(true);
    };

    const handleSendInvite = async () => {
        const trimmedEmail = inviteEmail.trim();

        console.log('=== handleSendInvite called ===');
        console.log('Email:', trimmedEmail);
        console.log('Course ID:', inviteCourseId);

        if (!trimmedEmail) {
            setNotification({ type: 'error', message: 'الرجاء إدخال بريد إلكتروني' });
            setTimeout(() => setNotification(null), 3000);
            return;
        }

        if (!validateEmail(trimmedEmail)) {
            setNotification({ type: 'error', message: 'الرجاء إدخال بريد إلكتروني صحيح' });
            setTimeout(() => setNotification(null), 3000);
            return;
        }

        setIsInviteSending(true);

        try {
            console.log('Importing invitations API...');
            const { sendCourseInvitation } = await import('../../lib/api/invitations');

            console.log('Sending invitation...');
            await sendCourseInvitation(inviteCourseId, trimmedEmail);

            console.log('Invitation sent successfully!');
            setNotification({
                type: 'success',
                message: 'تم ارسال الدعوة بنجاح، في انتظار قبول الدعوة.'
            });
            setTimeout(() => setNotification(null), 3000);

            // Clear input but keep modal open to show the new invite in the list
            setInviteEmail('');

            // Refresh the team list to show the new invitation
            await fetchTeamData();
        } catch (error) {
            console.error('=== Error sending invitation ===');
            console.error('Error object:', error);
            console.error('Error message:', error.message);

            const errorMessage = error.message || 'فشل إرسال الدعوة';
            setNotification({
                type: 'error',
                message: errorMessage
            });
            setTimeout(() => setNotification(null), 5000);

            // Also show toast as fallback
            addToast('خطأ: ' + errorMessage, 'error');
        } finally {
            console.log('Setting isInviteSending to false');
            setIsInviteSending(false);
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();

        if (!searchQuery.trim()) {
            setNotification({ type: 'warning', message: 'يرجى إدخال اسم الطالب أو الرقم الجامعي' });
            return;
        }

        const query = searchQuery.trim().toLowerCase();

        // If a course is selected, search in enrolled students
        if (selectedCourse && enrolledStudents.length > 0) {
            const found = enrolledStudents.find(student =>
                student.name?.toLowerCase().includes(query) ||
                student.university_id?.toLowerCase().includes(query) ||
                student.universityId?.toLowerCase().includes(query)
            );

            if (found) {
                setSearchedStudent(found);
                setNotification({ type: 'success', message: `تم العثور على الطالب: ${found.name}` });
            } else {
                setSearchedStudent(null);
                setNotification({ type: 'error', message: 'لم يتم العثور على الطالب في هذا المقرر' });
            }
        } else {
            // Search in all students across all courses
            const found = students.find(student =>
                student.name?.toLowerCase().includes(query) ||
                student.university_id?.toLowerCase().includes(query) ||
                student.universityId?.toLowerCase().includes(query)
            );

            if (found) {
                setSearchedStudent(found);
                // Find which course this student belongs to
                const studentCourse = courses.find(c =>
                    enrollments.some(e => e.student_id === found.id && e.course_id === c.id)
                );
                const courseInfo = studentCourse ? ` (${studentCourse.name})` : '';
                setNotification({ type: 'success', message: `تم العثور على الطالب: ${found.name}${courseInfo}` });
            } else {
                setSearchedStudent(null);
                setNotification({ type: 'error', message: 'لم يتم العثور على الطالب' });
            }
        }

        setTimeout(() => setNotification(null), 3000);
    };

    const getStudentDevices = (studentId) => {
        if (!selectedCourse) return [];

        // Filter logs for this student in this specific session
        const sessionLogs = attendanceData.filter(log =>
            log.course_id === selectedCourse.id &&
            log.student_id === studentId &&
            log.type === sessionType &&
            (log.session_number === sessionNumber || log.week === sessionNumber) &&
            log.device_id // Only logs with device info
        );

        // Deduplicate by device_id
        const uniqueDevices = [];
        const seenDeviceIds = new Set();

        sessionLogs.forEach(log => {
            if (!seenDeviceIds.has(log.device_id)) {
                seenDeviceIds.add(log.device_id);
                uniqueDevices.push({
                    id: log.device_id,
                    info: log.device_info || 'جهاز غير معروف',
                    timestamp: log.timestamp,
                    location: log.location || {},
                    address: log.location?.address || 'غير متوفر'
                });
            }
        });

        return uniqueDevices;
    };

    const handleDeleteDevice = (deviceId, studentId) => {
        if (!confirm('هل أنت متأكد من حذف هذا الجهاز؟ سيتم حذف سجل الحضور المرتبط به.')) return;

        const updatedLogs = attendanceData.filter(log =>
            !(log.device_id === deviceId &&
                log.student_id === studentId &&
                log.course_id === selectedCourse.id &&
                log.type === sessionType &&
                (log.session_number === sessionNumber || log.week === sessionNumber))
        );

        setAttendanceData(updatedLogs);

        // Update viewingDevicesFor to reflect removal immediately
        if (viewingDevicesFor && viewingDevicesFor.studentId === studentId) {
            const updatedDevices = viewingDevicesFor.devices.filter(d => d.id !== deviceId);
            if (updatedDevices.length === 0) {
                setViewingDevicesFor(null);
            } else {
                setViewingDevicesFor({ ...viewingDevicesFor, devices: updatedDevices });
            }
        }
    };

    const getStudentStatus = (studentId) => {
        const log = attendanceData.find(log =>
            log.course_id === selectedCourse.id &&
            log.student_id === studentId &&
            log.type === sessionType &&
            (log.session_number === sessionNumber || log.week === sessionNumber)
        );
        return log ? log.status : null;
    };

    const handleAttendanceChange = async (studentId, status) => {
        if (isSessionCancelled) return;

        // Optimistic Update
        const previousData = [...attendanceData];
        const existingLogIndex = attendanceData.findIndex(log =>
            log.course_id === selectedCourse.id &&
            log.student_id === studentId &&
            log.type === sessionType &&
            (log.session_number === sessionNumber || log.week === sessionNumber)
        );

        let optimisticLog;
        let isDelete = false;

        if (existingLogIndex >= 0) {
            const existingRecord = attendanceData[existingLogIndex];
            if (existingRecord.status === status) {
                // Toggle off (Delete)
                isDelete = true;
                const updatedData = [...attendanceData];
                updatedData.splice(existingLogIndex, 1);
                setAttendanceData(updatedData);
            } else {
                // Update existing
                const updatedData = [...attendanceData];
                updatedData[existingLogIndex] = { ...updatedData[existingLogIndex], status };
                setAttendanceData(updatedData);
                optimisticLog = updatedData[existingLogIndex];
            }
        } else {
            // Add new - Check if already exists to prevent duplicates (double click protection)
            const isAlreadyExists = attendanceData.some(log =>
                log.course_id === selectedCourse.id &&
                log.student_id === studentId &&
                log.type === sessionType &&
                (log.session_number === sessionNumber || log.week === sessionNumber)
            );

            if (isAlreadyExists) return; // Prevent double submission

            optimisticLog = {
                id: 'temp-' + Date.now(),
                course_id: selectedCourse.id,
                student_id: studentId,
                date: new Date().toISOString().split('T')[0],
                status,
                type: sessionType,
                session_number: sessionNumber,
                week: sessionNumber,
                timestamp: new Date().toISOString()
            };
            setAttendanceData([...attendanceData, optimisticLog]);
        }

        try {
            if (existingLogIndex >= 0) {
                if (isDelete) {
                    await deleteAttendanceRecord(previousData[existingLogIndex].id);
                } else {
                    await updateAttendanceStatus(previousData[existingLogIndex].id, status);
                }
            } else {
                const newRecord = await markAttendance({
                    course_id: selectedCourse.id,
                    student_id: studentId,
                    date: new Date().toISOString().split('T')[0],
                    status,
                    type: sessionType,
                    session_number: sessionNumber,
                    week: sessionNumber
                });

                // Replace temp ID with real ID - Use functional update to avoid dependency on stale state
                setAttendanceData(prev => prev.map(item => item.id === optimisticLog.id ? newRecord : item));
            }
        } catch (error) {
            console.error('Error updating attendance:', error);
            setNotification({ type: 'error', message: `فشل تحديث الحضور: ${error.message || 'خطأ غير معروف'}` });
            // Revert on error - Use functional update
            setAttendanceData(prev => {
                // If it was a delete, add it back
                if (isDelete) return [...prev, previousData[existingLogIndex]];
                // If it was an update, revert to old status
                if (existingLogIndex >= 0) {
                    const reverted = [...prev];
                    reverted[existingLogIndex] = previousData[existingLogIndex];
                    return reverted;
                }
                // If it was a new add, remove it
                return prev.filter(item => item.id !== optimisticLog.id);
            });
        }
    };

    const handleRapidAttendanceSubmit = (e) => {
        e.preventDefault();
        if (isSessionCancelled) return;

        const cleanId = rapidAttendanceId.trim();

        // 1. Check if student is in the Enrolled List (Visible in table)
        // This is the most reliable check matching the UI
        const enrolledStudent = enrolledStudents.find(s => String(s.university_id) === String(cleanId));

        if (enrolledStudent) {
            // Check for duplicate entry
            const isAlreadyPresent = attendanceData.some(log =>
                log.course_id === selectedCourse.id &&
                log.student_id === enrolledStudent.id &&
                log.type === sessionType &&
                (log.session_number === sessionNumber || log.week === sessionNumber) &&
                log.status === 'present'
            );

            if (isAlreadyPresent) {
                setLastMarkedStudent({ name: enrolledStudent.name, status: 'duplicate' });
            } else {
                handleAttendanceChange(enrolledStudent.id, 'present');
                setLastMarkedStudent({ name: enrolledStudent.name, status: 'success' });
            }
        } else {
            // Student NOT in Enrolled List
            // Check if they exist in global students list to give specific error
            const studentInSystem = students.find(s => String(s.university_id) === String(cleanId));

            if (studentInSystem) {
                // Not enrolled in this course
                setLastMarkedStudent({ name: studentInSystem.name, status: 'not_enrolled' });
            } else {
                // Not found at all
                setLastMarkedStudent({ name: cleanId, status: 'not_found' });
            }
        }
        setRapidAttendanceId('');
    };





    // --- Grade Logic ---
    const handleAddGradeItem = () => {
        setNewGradeItemData({ name: '', max_score: 10, category: 'quiz', session_type: 'lecture' });
        setIsAddGradeItemModalOpen(true);
    };

    const handleSaveGradeItem = async (e) => {
        e.preventDefault();
        if (newGradeItemData.name && newGradeItemData.max_score) {
            try {
                const newItem = {
                    course_id: selectedCourse.id,
                    name: newGradeItemData.name,
                    max_score: parseFloat(newGradeItemData.max_score),
                    type: newGradeItemData.category // Map category to type column
                };

                // Schema check: type IN ('quiz', 'assignment', 'midterm', 'final', 'project', 'bonus', 'participation')
                // The UI uses 'category' state which matches these values.

                const createdItem = await createGradeItem(newItem);
                const mappedCreatedItem = { ...createdItem, category: createdItem.type };
                setGradeItems([...gradeItems, mappedCreatedItem]);
                setIsAddGradeItemModalOpen(false);
                setNotification({ type: 'success', message: 'تم إضافة بند التقييم بنجاح' });
                setTimeout(() => setNotification(null), 3000);
            } catch (error) {
                console.error('Error creating grade item:', error);
                setNotification({ type: 'error', message: 'فشل إضافة بند التقييم' });
            }
        }
    };

    const handleEditGradeItem = (item) => {
        setEditingGradeItem({ ...item });
        setIsEditGradeItemModalOpen(true);
    };

    const handleSaveEditedGradeItem = async (e) => {
        e.preventDefault();
        if (editingGradeItem && editingGradeItem.name && editingGradeItem.max_score) {
            try {
                const updates = {
                    name: editingGradeItem.name,
                    max_score: parseFloat(editingGradeItem.max_score)
                };
                console.log('Saving edited grade item:', { id: editingGradeItem.id, updates });

                const updatedItem = await updateGradeItem(editingGradeItem.id, updates);
                const mappedUpdatedItem = { ...updatedItem, category: updatedItem.type };

                const updatedItems = gradeItems.map(i =>
                    i.id === editingGradeItem.id ? mappedUpdatedItem : i
                );
                setGradeItems(updatedItems);
                setIsEditGradeItemModalOpen(false);
                setEditingGradeItem(null);
                setNotification({ type: 'success', message: 'تم تحديث بند التقييم بنجاح' });
                setTimeout(() => setNotification(null), 3000);
            } catch (error) {
                console.error('Error updating grade item:', error);
                setNotification({ type: 'error', message: `فشل تحديث بند التقييم: ${error.message || 'خطأ غير معروف'}` });
            }
        }
    };

    const handleGradeChange = (studentId, itemId, value) => {
        // Find the grade item to check max score
        const item = gradeItems.find(i => i.id === itemId);
        if (!item) return;

        const score = parseFloat(value);

        // Validation: Check if score exceeds max_score
        if (!isNaN(score) && score > item.max_score) {
            setNotification({ type: 'error', message: `الدرجة لا يمكن أن تتجاوز ${item.max_score}` });
            setTimeout(() => setNotification(null), 3000);
            return;
        }

        if (value !== '' && isNaN(score)) return; // Allow empty string to clear, but block invalid numbers

        const existingGradeIndex = studentGrades.findIndex(g =>
            g.student_id === studentId && g.grade_item_id === itemId
        );

        let newGrades = [...studentGrades];
        let gradeToSave = null;

        if (existingGradeIndex >= 0) {
            newGrades[existingGradeIndex] = { ...newGrades[existingGradeIndex], score: value === '' ? null : score };
            gradeToSave = newGrades[existingGradeIndex];
        } else {
            gradeToSave = {
                student_id: studentId,
                grade_item_id: itemId,
                score: value === '' ? null : score
            };
            newGrades.push(gradeToSave);
        }

        setStudentGrades(newGrades);

        // Debounced Save
        const timeoutKey = `${studentId}-${itemId}`;
        if (gradeSaveTimeouts.current[timeoutKey]) {
            clearTimeout(gradeSaveTimeouts.current[timeoutKey]);
        }

        gradeSaveTimeouts.current[timeoutKey] = setTimeout(async () => {
            try {
                await upsertStudentGrade({
                    student_id: studentId,
                    grade_item_id: itemId,
                    score: value === '' ? null : score
                });
            } catch (error) {
                console.error('Error saving grade:', error);
                setNotification({ type: 'error', message: 'فشل حفظ الدرجة' });
            }
            delete gradeSaveTimeouts.current[timeoutKey];
        }, 1000); // 1 second debounce
    };

    // Apply a grade to ALL enrolled students for a specific grade item
    const handleBulkGradeApply = async () => {
        const { gradeItemId, score } = bulkGradeModal;

        if (!gradeItemId || score === '') {
            setNotification({ type: 'error', message: 'يرجى اختيار البند وإدخال الدرجة' });
            return;
        }

        const item = gradeItems.find(i => i.id === gradeItemId);
        if (!item) return;

        const numericScore = parseFloat(score);
        if (isNaN(numericScore)) {
            setNotification({ type: 'error', message: 'يرجى إدخال درجة صحيحة' });
            return;
        }

        if (numericScore > item.max_score) {
            setNotification({ type: 'error', message: `الدرجة لا يمكن أن تتجاوز ${item.max_score}` });
            return;
        }

        try {
            // Update grades for all enrolled students
            const newGrades = [...studentGrades];

            for (const student of enrolledStudents) {
                const existingGradeIndex = newGrades.findIndex(g =>
                    g.student_id === student.id && g.grade_item_id === gradeItemId
                );

                if (existingGradeIndex >= 0) {
                    newGrades[existingGradeIndex] = { ...newGrades[existingGradeIndex], score: numericScore };
                } else {
                    newGrades.push({
                        student_id: student.id,
                        grade_item_id: gradeItemId,
                        score: numericScore
                    });
                }

                // Save to database
                await upsertStudentGrade({
                    student_id: student.id,
                    grade_item_id: gradeItemId,
                    score: numericScore
                });
            }

            setStudentGrades(newGrades);
            setBulkGradeModal({ isOpen: false, gradeItemId: '', score: '' });
            setNotification({
                type: 'success',
                message: `تم تطبيق ${numericScore} درجة على ${enrolledStudents.length} طالب بنجاح`
            });
            setTimeout(() => setNotification(null), 3000);
        } catch (error) {
            console.error('Error applying bulk grade:', error);
            setNotification({ type: 'error', message: 'فشل تطبيق الدرجات' });
        }
    };

    const calculateCategoryScore = (studentId, category) => {
        if (!selectedCourse) return 0;

        const categoryItems = gradeItems.filter(
            item => item.course_id === selectedCourse.id && item.category === category
        );

        if (categoryItems.length === 0) return 0;

        const studentScores = categoryItems.map(item => {
            const grade = studentGrades.find(
                g => g.student_id === studentId && g.grade_item_id === item.id
            );
            return grade ? parseFloat(grade.score) : 0;
        });

        const gradingRules = selectedCourse.gradingRules || selectedCourse.grading_rules || {};
        const rule = gradingRules[category] || { method: 'sum' };

        // Calculate Raw Score based on rule
        let rawScore = 0;
        if (rule.method === 'sum') {
            rawScore = studentScores.reduce((a, b) => a + b, 0);
        } else if (rule.method === 'average') {
            rawScore = studentScores.reduce((a, b) => a + b, 0) / studentScores.length;
        } else if (rule.method === 'best_n') {
            const count = rule.count || 1;
            rawScore = studentScores
                .sort((a, b) => b - a)
                .slice(0, count)
                .reduce((a, b) => a + b, 0);
        }

        // Apply Scaling if needed
        const caps = selectedCourse.categoryCaps || selectedCourse.category_caps || {};
        const cap = caps[category];

        if (cap !== undefined && cap > 0) {
            // Calculate Total Max Possible Score for this category
            let totalMaxScore = 0;
            if (rule.method === 'sum') {
                totalMaxScore = categoryItems.reduce((sum, item) => sum + item.max_score, 0);
            } else if (rule.method === 'average') {
                totalMaxScore = categoryItems.reduce((sum, item) => sum + item.max_score, 0) / categoryItems.length;
            } else if (rule.method === 'best_n') {
                const count = rule.count || 1;
                totalMaxScore = categoryItems
                    .map(i => i.max_score)
                    .sort((a, b) => b - a)
                    .slice(0, count)
                    .reduce((a, b) => a + b, 0);
            }

            if (totalMaxScore > 0) {
                // Scale: (Raw / Max) * Cap
                return (rawScore / totalMaxScore) * cap;
            }
        }

        // Fallback to simple capping if no scaling possible or cap undefined
        if (cap !== undefined) {
            return Math.min(rawScore, cap);
        }

        return rawScore;
    };

    const calculateTotalGrade = (studentId) => {
        const quizScore = calculateCategoryScore(studentId, 'quiz');
        const assignmentScore = calculateCategoryScore(studentId, 'assignment');
        const projectScore = calculateCategoryScore(studentId, 'project');
        const bonusScore = calculateCategoryScore(studentId, 'bonus');
        const participationScore = calculateCategoryScore(studentId, 'participation');

        // Year Work Calculation (without midterm and final)
        let yearWorkScore = quizScore + assignmentScore + projectScore + bonusScore + participationScore;

        // Apply Year Work Cap
        const caps = selectedCourse.categoryCaps || selectedCourse.category_caps || {};
        const yearWorkCap = caps.yearWork || caps.year_work;

        console.log('Calculating Total Grade:', { studentId, yearWorkScore, caps, yearWorkCap });

        if (yearWorkCap !== undefined && yearWorkCap > 0) {
            yearWorkScore = Math.min(yearWorkScore, yearWorkCap);
        }

        // Return year work score only (without midterm and final)
        return Math.ceil(yearWorkScore);
    };
    const handleRapidGradeSubmit = (e) => {
        e.preventDefault();

        const { studentId, gradeItemId, score } = rapidGradeData;

        // Validation: Check if grade item is selected
        if (!gradeItemId) {
            setLastGradedStudent({ name: '', status: 'error', message: 'الرجاء اختيار عنصر التقييم' });
            return;
        }

        // Find student
        const student = students.find(s => s.university_id === studentId);
        if (!student) {
            setLastGradedStudent({ name: studentId, status: 'not_found', message: 'الرقم الجامعي غير موجود' });
            setRapidGradeData({ studentId: '', gradeItemId, score: '' });
            return;
        }

        // Check if student is enrolled
        const isEnrolled = enrollments.some(e => e.course_id === selectedCourse.id && e.student_id === student.id);
        if (!isEnrolled) {
            setLastGradedStudent({ name: student.name, status: 'not_enrolled', message: 'غير مسجل في هذا المقرر' });
            setRapidGradeData({ studentId: '', gradeItemId, score: '' });
            return;
        }

        // Get grade item and validate score
        const gradeItem = gradeItems.find(item => item.id === gradeItemId);
        const scoreValue = parseFloat(score);

        if (isNaN(scoreValue) || scoreValue < 0 || scoreValue > gradeItem.max_score) {
            setLastGradedStudent({
                name: student.name,
                status: 'invalid_score',
                message: `الدرجة يجب أن تكون بين 0 و ${gradeItem.max_score}`
            });
            return;
        }

        // Check if already has a grade
        const existingGrade = studentGrades.find(g =>
            g.student_id === student.id && g.grade_item_id === gradeItemId
        );

        // Save grade
        handleGradeChange(student.id, gradeItemId, scoreValue);

        // Show feedback
        setLastGradedStudent({
            name: student.name,
            status: existingGrade ? 'updated' : 'success',
            message: existingGrade ? `تم تحديث الدرجة إلى ${scoreValue}` : `تم تسجيل ${scoreValue} بنجاح`
        });

        // Reset inputs and focus
        setRapidGradeData({ studentId: '', gradeItemId, score: '' });
    };

    const getWeightedAbsences = (studentId) => {
        if (!selectedCourse) return 0;
        const rawWeights = selectedCourse.attendanceWeights || selectedCourse.attendance_weights || { lecture: 1, section: 1, lab: 1 };
        const weights = {
            lecture: parseFloat(rawWeights.lecture) || 1,
            section: parseFloat(rawWeights.section) || 1,
            lab: parseFloat(rawWeights.lab) || 1
        };

        return attendanceData.reduce((total, log) => {
            if (log.student_id !== studentId || log.course_id !== selectedCourse.id || log.status !== 'absent') return total;

            const sessionMeta = sessionsMetadata.find(s =>
                s.course_id === selectedCourse.id &&
                s.type === log.type &&
                s.number === log.session_number
            );
            if (sessionMeta?.status === 'cancelled') return total;

            const weight = weights[log.type] || 1;
            return total + weight;
        }, 0);
    };

    const calculateAbsencePercentage = (studentId, courseId = selectedCourse?.id) => {
        if (!courseId) return 0;
        const course = courses.find(c => c.id === courseId);
        if (!course) return 0;

        const rawWeights = course.attendanceWeights || course.attendance_weights || { lecture: 1, section: 1, lab: 1 };
        const weights = {
            lecture: parseFloat(rawWeights.lecture) || 1,
            section: parseFloat(rawWeights.section) || 1,
            lab: parseFloat(rawWeights.lab) || 1
        };

        const uniqueSessions = [];
        attendanceData.forEach(log => {
            if (log.course_id === courseId) {
                const key = `${log.type}-${log.session_number}`;
                if (!uniqueSessions.includes(key)) uniqueSessions.push(key);
            }
        });

        sessionsMetadata.forEach(meta => {
            if (meta.course_id === courseId) {
                const key = `${meta.type}-${meta.number}`;
                if (!uniqueSessions.includes(key)) uniqueSessions.push(key);
            }
        });

        let totalWeightedSessions = 0;
        uniqueSessions.forEach(sessionKey => {
            const [type, numberStr] = sessionKey.split('-');
            const number = parseInt(numberStr);

            const sessionMeta = sessionsMetadata.find(s =>
                s.course_id === courseId && s.type === type && s.number === number
            );

            if (sessionMeta?.status !== 'cancelled') {
                const weight = weights[type] || 1;
                totalWeightedSessions += weight;
            }
        });

        if (totalWeightedSessions === 0) return 0;

        const studentAbsences = attendanceData.reduce((total, log) => {
            if (log.student_id !== studentId || log.course_id !== courseId || log.status !== 'absent') return total;
            const sessionMeta = sessionsMetadata.find(s =>
                s.course_id === courseId &&
                s.type === log.type &&
                s.number === log.session_number
            );
            if (sessionMeta?.status === 'cancelled') return total;
            const weight = weights[log.type] || 1;
            return total + weight;
        }, 0);

        return Math.round((studentAbsences / totalWeightedSessions) * 100);
    };

    const handleExportGradeItemReport = (itemId) => {
        if (!itemId) return;
        const item = gradeItems.find(i => i.id === itemId);
        if (!item) return;

        setExportModalConfig({
            isOpen: true,
            type: 'single_grade_item',
            data: { itemId, itemName: item.name, maxScore: item.max_score },
            selectedItems: ['name', 'university_id', 'score']
        });
    };

    const executeExportSingleGradeItem = async () => {
        const { data: { itemId, itemName, maxScore }, selectedItems } = exportModalConfig;

        const reportData = enrolledStudents.map(student => ({
            name: student.name,
            university_id: student.university_id,
            score: getStudentScore(student.id, itemId) || 0
        }));

        const allColumns = [
            { header: 'الاسم', key: 'name', id: 'name' },
            { header: 'الرقم الجامعي', key: 'university_id', id: 'university_id' },
            { header: `الدرجة (${maxScore})`, key: 'score', id: 'score' }
        ];

        const columns = allColumns.filter(col => selectedItems.includes(col.id));

        // Styled title for grade item report
        const title = `
            <div style="display: flex; align-items: center; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid #10B981; padding-bottom: 9px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                        <polyline points="14 2 14 8 20 8"></polyline>
                        <line x1="16" y1="13" x2="8" y2="13"></line>
                        <line x1="16" y1="17" x2="8" y2="17"></line>
                        <polyline points="10 9 9 9 8 9"></polyline>
                    </svg>
                    <span style="transform: translateY(-10px);">تقرير درجات ${itemName}</span>
                </div>
            </div>
        `;

        // Course info table subtitle
        const subtitle = `
            <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-family: sans-serif;">
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${selectedCourse.name}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course code: <span style="color: #1f2937;">${selectedCourse.code}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Max Score: <span style="color: #1f2937;">${maxScore}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date : <span style="color: #1f2937;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></td>
                    </tr>
                </table>
            </div>
        `;

        await generateSimplePDF(
            title,
            columns,
            reportData,
            `${selectedCourse.name}_${itemName}_report.pdf`,
            subtitle,
            { ...selectedCourse.pdf_settings, ...exportSignatures }
        );
        setExportModalConfig({ ...exportModalConfig, isOpen: false });
    };

    const getStudentScore = (studentId, itemId) => {
        const grade = studentGrades.find(g => g.student_id === studentId && g.grade_item_id === itemId);
        return grade ? grade.score : '';
    };

    const handleExportGradesExcel = () => {
        const courseGradeItems = gradeItems.filter(i => i.course_id === selectedCourse.id);

        // Prepare data for Excel
        const data = enrolledStudents.map(student => {
            const row = {
                'الاسم': student.name,
                'الرقم الجامعي': student.university_id,
            };

            // Add columns for each grade item
            courseGradeItems.forEach(item => {
                row[item.name] = getStudentScore(student.id, item.id) || 0;
            });

            // Add Total
            row['المجموع'] = calculateTotalGrade(student.id);

            return row;
        });

        generateExcel(`Grades_${selectedCourse.name}.xlsx`, data, 'Grades');
    };

    const executeExportGrades = async () => {
        const courseGradeItems = gradeItems.filter(i => i.course_id === selectedCourse.id);
        const { selectedItems } = exportModalConfig;

        // Filter columns based on selection
        const columns = [
            { header: 'الاسم', key: 'name' },
            { header: 'الرقم الجامعي', key: 'university_id' }
        ];

        courseGradeItems.forEach(item => {
            if (selectedItems.includes(item.id)) {
                columns.push({ header: `${item.name} (${item.max_score})`, key: item.name });
            }
        });

        if (selectedItems.includes('total')) {
            columns.push({ header: 'المجموع', key: 'total' });
        }

        const data = enrolledStudents.map(student => {
            const row = {
                name: student.name,
                university_id: student.university_id
            };
            courseGradeItems.forEach(item => {
                if (selectedItems.includes(item.id)) {
                    row[item.name] = getStudentScore(student.id, item.id);
                }
            });
            if (selectedItems.includes('total')) {
                row.total = calculateTotalGrade(student.id);
            }
            return row;
        });

        // Styled title for year-work summary
        const title = `
            <div style="display: flex; align-items: center; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid #8B5CF6; padding-bottom: 9px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
                        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
                    </svg>
                    <span style="transform: translateY(-10px);">سجل أعمال السنة</span>
                </div>
            </div>
        `;

        // Course info table subtitle
        const subtitle = `
            <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-family: sans-serif;">
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${selectedCourse.name}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course code: <span style="color: #1f2937;">${selectedCourse.code}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date : <span style="color: #1f2937;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></td>
                    </tr>
                </table>
            </div>
        `;

        await generateSimplePDF(
            title,
            columns,
            data,
            `${selectedCourse.name}_grades.pdf`,
            subtitle,
            { ...selectedCourse.pdf_settings, ...exportSignatures }
        );
        setExportModalConfig({ ...exportModalConfig, isOpen: false });
    };

    const handleExportWarningReport = (type) => {
        // Default selected items for warning report
        const defaultItems = ['name', 'university_id', 'absences', 'percentage', 'status'];

        // Initialize signatures from course settings
        if (selectedCourse?.pdf_settings) {
            setExportSignatures({
                instructorName: selectedCourse.pdf_settings.instructorName || '',
                taName: selectedCourse.pdf_settings.taName || ''
            });
        }

        setExportModalConfig({
            isOpen: true,
            type: 'warning',
            data: { warningType: type },
            selectedItems: defaultItems
        });
    };

    //Helper to convert number to Arabic ordinal
    const getArabicOrdinal = (num) => {
        const ordinals = {
            1: 'الأول', 2: 'الثاني', 3: 'الثالث', 4: 'الرابع', 5: 'الخامس',
            6: 'السادس', 7: 'السابع', 8: 'الثامن', 9: 'التاسع', 10: 'العاشر',
            11: 'الحادي عشر', 12: 'الثاني عشر', 13: 'الثالث عشر', 14: 'الرابع عشر', 15: 'الخامس عشر'
        };
        return ordinals[num] || `${num}`;
    };

    const executeExportWarning = async () => {
        const { data: { warningType }, selectedItems } = exportModalConfig;

        // Load thresholds and ensure they are numbers
        const rawThresholds = selectedCourse.warningThresholds || selectedCourse.warning_thresholds || { warning1: 2, warning2: 4, deprivation: 6 };
        const thresholds = {
            warning1: parseFloat(rawThresholds.warning1) || 2,
            warning2: parseFloat(rawThresholds.warning2) || 4,
            deprivation: parseFloat(rawThresholds.deprivation) || 6
        };

        const reportData = enrolledStudents.filter(student => {
            const weightedAbsences = getWeightedAbsences(student.id);
            const isDeprived = weightedAbsences >= thresholds.deprivation;
            const isSecondWarning = !isDeprived && weightedAbsences >= thresholds.warning2;
            const isFirstWarning = !isDeprived && !isSecondWarning && weightedAbsences >= thresholds.warning1;

            if (warningType === 'deprivation') return isDeprived;
            if (warningType === 'warning2') return isSecondWarning;
            if (warningType === 'warning1') return isFirstWarning;
            return false;
        }).map(student => ({
            name: student.name,
            university_id: student.university_id,
            absences: getWeightedAbsences(student.id),
            percentage: `${calculateAbsencePercentage(student.id)}%`,
            status: warningType === 'deprivation' ? 'محروم' : warningType === 'warning2' ? 'إنذار ثاني' : 'إنذار أول'
        }));

        if (reportData.length === 0) {
            addToast('لا يوجد طلاب في هذه الفئة حالياً.', 'warning');
            setExportModalConfig({ ...exportModalConfig, isOpen: false });
            return;
        }

        const allColumns = [
            { header: 'الاسم', key: 'name', id: 'name' },
            { header: 'الرقم الجامعي', key: 'university_id', id: 'university_id' },
            { header: 'عدد مرات الغياب', key: 'absences', id: 'absences' },
            { header: 'نسبة الغياب', key: 'percentage', id: 'percentage' },
            { header: 'الحالة', key: 'status', id: 'status' }
        ];

        const columns = allColumns.filter(col => selectedItems.includes(col.id));

        const titles = {
            warning1: `
                <div style="display: flex; align-items: center; justify-content: center;">
                    <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid red; padding-bottom: 9px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-alert-triangle"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                        <span style="transform: translateY(-10px);">إنذار أول للغياب</span>
                    </div>
                </div>
            `,
            warning2: `
                <div style="display: flex; align-items: center; justify-content: center;">
                    <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid red; padding-bottom: 9px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-alert-triangle"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                        <span style="transform: translateY(-10px);">إنذار ثاني للغياب</span>
                    </div>
                </div>
            `,
            deprivation: `
            <div style="display: flex; align-items: center; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid #DC2626; padding-bottom: 9px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
                    <span style="transform: translateY(-10px);">حرمان من دخول الامتحان</span>
                </div>
            </div>
        `
        };

        let subtitle = '';
        if (warningType === 'warning1' || warningType === 'warning2' || warningType === 'deprivation') {
            // Calculate Dates
            // Use user selected dates if available, otherwise fallback to auto calculation
            let startDateStr = exportDates.start;
            let endDateStr = exportDates.end;

            if (!startDateStr) {
                startDateStr = tempSettings.startDates?.lecture || new Date().toISOString().split('T')[0];
            }

            if (!endDateStr) {
                const start = new Date(startDateStr);
                const warningWeeks = warningType === 'warning1' ? thresholds.warning1 : thresholds.warning2;
                const end = new Date(start);
                end.setDate(start.getDate() + (warningWeeks * 7));
                endDateStr = end.toISOString().split('T')[0];
            }

            const startDate = new Date(startDateStr);
            const endDate = new Date(endDateStr);

            const formatDate = (date) => date.toLocaleDateString('ar-EG');

            // Different subtitle for deprivation vs warnings
            if (warningType === 'deprivation') {
                subtitle = `
                    <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                       <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-family: sans-serif;">
                          <tr style="border-bottom: 1px solid #e5e7eb;">
                             <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${selectedCourse.name}</span></td>
                          </tr>
                          <tr style="border-bottom: 1px solid #e5e7eb;">
                             <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course code: <span style="color: #1f2937;">${selectedCourse.code}</span></td>
                          </tr>
                          <tr style="border-bottom: 1px solid #e5e7eb;">
                             <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date : <span style="color: #1f2937;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></td>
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
                             <div>تم حرمان هؤلاء الطلاب من دخول الامتحان نظراَ لتخطيهم نسبة الغياب المسموح بها</div>
                        </div>
                        
                        <div style="display: flex; align-items: flex-start; gap: 8px;">
                             <div style="min-width: 24px; margin-top: 10px;">
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M20 14.66V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5.34"></path>
                                    <polygon points="18 2 22 6 12 16 8 16 8 12 18 2"></polygon>
                                </svg>
                             </div>
                             <div>برجاء التوجة الي استاذ المقرر</div>
                        </div>
                    </div>
                `;
            } else {
                subtitle = `
                    <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                       <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-family: sans-serif;">
                          <tr style="border-bottom: 1px solid #e5e7eb;">
                             <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${selectedCourse.name}</span></td>
                          </tr>
                          <tr style="border-bottom: 1px solid #e5e7eb;">
                             <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course code: <span style="color: #1f2937;">${selectedCourse.code}</span></td>
                          </tr>
                          <tr style="border-bottom: 1px solid #e5e7eb;">
                             <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date : <span style="color: #1f2937;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></td>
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

                             <div>
                                ${warningType === 'warning2'
                        ? 'فيما يلي أكواد الطلاب الذين تخطوا نسبة الغياب المسموح بها (٢٥%) واستحقوا إنذار ثان لعدم إلتزامهم بحضور المحاضرات.'
                        : `فيما يلى أكواد الطلاب الذين تخطوا نسبة الغياب المسموح بها (٢٥%) واستحقوا إنذار أول خلال الفترة من 
                                       <span style="font-weight: bold; color: #111;">${formatDate(startDate)}</span> 
                                       إلى 
                                       <span style="font-weight: bold; color: #111;">${formatDate(endDate)}</span>`
                    }
                             </div>
                        </div>
                        
                        <div style="display: flex; flex-direction: column; gap: 8px;">
                            ${warningType === 'warning2'
                        ? `<div style="display: flex; align-items: flex-start; gap: 8px;">
                                     <div style="min-width: 24px; margin-top: 10px;">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M20 14.66V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5.34"></path>
                                            <polygon points="18 2 22 6 12 16 8 16 8 12 18 2"></polygon>
                                        </svg>
                                     </div>
                                     <div style="white-space: pre-line;">لذا يلزم على الطلاب المعنيين:
الرجوع إلى أستاذ المقرر لتسوية حالتهم، والإنتظام فى الحضور فى الأسابيع الباقية من الفصل الدراسى تجنبا ً للحرمان من دخول الإمتحان النهائى.</div>
                                   </div>`
                        : `<div style="display: flex; align-items: flex-start; gap: 8px;">
                                     <div style="min-width: 24px; margin-top: 10px;">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M20 14.66V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5.34"></path>
                                            <polygon points="18 2 22 6 12 16 8 16 8 12 18 2"></polygon>
                                        </svg>
                                     </div>
                                     <div>لذا يلزم على الطلاب الانتظام في الحضور خلال الأسابيع القادمة من الفصل الدراسي.</div>
                                   </div>
                                   <div style="display: flex; align-items: flex-start; gap: 8px;">
                                     <div style="min-width: 24px; margin-top: 10px;">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M20 14.66V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5.34"></path>
                                            <polygon points="18 2 22 6 12 16 8 16 8 12 18 2"></polygon>
                                        </svg>
                                     </div>
                                     <div>وفى حالة عدم الالتزام بالحضور سيتم إرسال الإنذار الثاني من الغياب لولي الأمر في موعده كما معلن مسبقاً بالتقويم الأكاديمي، والذي قد يعرض الطالب للحرمان من دخول الامتحان النهائي.</div>
                                   </div>`
                    }
                        </div>
                    </div>
                `;
            }
        }

        await generateSimplePDF(
            titles[warningType],
            columns,
            reportData,
            `${selectedCourse.name}_${warningType}_report.pdf`,
            subtitle,
            {
                ...selectedCourse.pdf_settings,
                instructorName: exportSignatures.instructorName,
                taName: exportSignatures.taName
            } // Pass settings with signatures
        );
        setExportModalConfig({ ...exportModalConfig, isOpen: false });
    };

    // --- Render Helpers ---
    const renderCourseList = () => (
        <div className="space-y-4">
            <div className="flex justify-end">
                <button
                    onClick={() => setIsCreateCourseModalOpen(true)}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all duration-300 shadow-lg font-bold"
                >
                    <Plus className="w-5 h-5" />
                    إضافة مقرر جديد
                </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courses.map(course => (
                    <div
                        key={course.id}
                        onClick={() => setSelectedCourse(course)}
                        className="group relative bg-white rounded-2xl shadow-sm border border-slate-200/80 cursor-pointer hover:shadow-2xl hover:border-indigo-300/60 transition-all duration-300 overflow-hidden"
                    >
                        {/* Top Accent Line */}
                        <div className="absolute top-0 left-0 right-0 h-1 bg-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                        {/* Card Content */}
                        <div className="relative p-6">
                            {/* Header Section */}
                            <div className="flex items-start justify-between mb-4">
                                <div className="flex items-start gap-4">
                                    {/* Icon */}
                                    <div className="relative flex-shrink-0">
                                        <div className="w-12 h-12 bg-indigo-600 rounded-full flex items-center justify-center text-white shadow-md group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                                            <GraduationCap className="w-6 h-6" />
                                        </div>
                                    </div>

                                    {/* Code Badge & Department */}
                                    <div className="flex flex-col items-start gap-1 mt-1">
                                        <span className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg border border-indigo-100">
                                            {course.code}
                                        </span>
                                        {/* Department */}
                                        <div className="flex items-center gap-2 text-xs text-slate-500">
                                            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                                            <span className="font-medium">{course.department}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Student Count */}
                                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg mt-6">
                                    <Users className="w-4 h-4 text-indigo-600" />
                                    <span className="font-bold text-indigo-600 text-sm">
                                        {course.enrollments?.[0]?.count || 0}
                                    </span>
                                    <span className="text-xs text-slate-500 font-medium">طالب</span>
                                </div>
                            </div>

                            {/* Course Name */}
                            <h3 className="text-xl font-bold text-slate-800 mb-2 leading-tight group-hover:text-indigo-600 transition-colors duration-300 text-center">
                                {course.name}
                            </h3>

                            {/* Delete Button - Top Right */}
                            <div className="absolute top-4 left-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                {course.owner_id === currentUserId && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleInviteToCourse(course.id);
                                        }}
                                        className="p-2 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-all duration-200"
                                        title="دعوة مدرس"
                                    >
                                        <UserPlus className="w-4 h-4" />
                                    </button>
                                )}
                                {course.owner_id === currentUserId && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleEditCourse(course);
                                        }}
                                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all duration-200"
                                        title="تعديل المقرر"
                                    >
                                        <Edit2 className="w-4 h-4" />
                                    </button>
                                )}
                                {course.owner_id === currentUserId && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            openDeleteModal({ ...course, type: 'course' });
                                        }}
                                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-200"
                                        title="حذف المقرر"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div >
    );

    const renderAttendanceTab = () => (
        <div className="space-y-6">
            {/* Course Information Table */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                <div className="bg-gradient-to-r from-indigo-50 to-white px-4 py-3 border-b border-slate-200">
                    <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-indigo-600" />
                        المعلومات الأساسية
                    </h3>
                </div>
                <table className="w-full text-right">
                    <tbody className="divide-y divide-slate-100">
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3 text-sm font-medium text-slate-600 w-40">
                                اسم المادة
                            </td>
                            <td className="px-4 py-3 text-sm font-bold text-slate-900">
                                {selectedCourse.name}
                            </td>
                        </tr>
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3 text-sm font-medium text-slate-600 w-40">
                                كود المادة
                            </td>
                            <td className="px-4 py-3 text-sm font-bold text-slate-900">
                                {selectedCourse.code}
                            </td>
                        </tr>
                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3 text-sm font-medium text-slate-600 w-40">
                                التاريخ
                            </td>
                            <td className="px-4 py-3 text-sm font-bold text-slate-900">
                                {new Date().toLocaleDateString('ar-EG', {
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                })}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* Controls */}
            <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-wrap gap-4 items-start justify-between">

                {/* Session Controls (Right Side in RTL) */}
                <div className="flex gap-4 items-end flex-wrap">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">النوع</label>
                        <div className="relative">
                            <button
                                onClick={() => setIsSessionTypeOpen(!isSessionTypeOpen)}
                                className="w-full flex items-center justify-between px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none min-w-[120px] bg-white text-slate-700"
                            >
                                <span className="flex-1 text-center">
                                    {sessionType === 'lecture' && 'محاضرة'}
                                    {sessionType === 'section' && 'سكشن'}
                                    {sessionType === 'lab' && 'معمل'}
                                </span>
                                <ChevronDown className="w-4 h-4 text-slate-500" />
                            </button>

                            {isSessionTypeOpen && (
                                <div className="absolute top-full left-0 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-20 pt-[5px]">
                                    {[
                                        { value: 'lecture', label: 'محاضرة' },
                                        ...(selectedCourse?.structure === 'lecture_lab'
                                            ? [{ value: 'lab', label: 'معمل' }]
                                            : [{ value: 'section', label: 'سكشن' }]
                                        )
                                    ].map((option) => (
                                        <button
                                            key={option.value}
                                            onClick={() => {
                                                setSessionType(option.value);
                                                setIsSessionTypeOpen(false);
                                            }}
                                            className={`w-[calc(100%-8px)] mx-1 rounded-md px-4 py-2 text-center text-sm transition-colors
                                                ${sessionType === option.value
                                                    ? 'bg-blue-600 text-white'
                                                    : 'text-slate-700 hover:bg-slate-50'
                                                }`}
                                        >
                                            {option.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <label className="text-sm font-medium text-slate-700">الاسبوع</label>
                            {selectedCourse?.startDates?.[sessionType] && (
                                <span className="text-xs text-slate-500 font-normal">
                                    {(() => {
                                        const start = new Date(selectedCourse.startDates[sessionType]);
                                        const date = new Date(start);
                                        date.setDate(start.getDate() + (sessionNumber - 1) * 7);
                                        return date.toLocaleDateString('ar-EG', { day: 'numeric', month: 'numeric' });
                                    })()}
                                </span>
                            )}
                        </div>
                        <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                            <button
                                onClick={() => setSessionNumber(sessionNumber + 1)}
                                className="px-3 py-2 hover:bg-slate-50 border-l border-slate-300 text-slate-500"
                            >
                                <Plus className="w-4 h-4" />
                            </button>
                            <div className="px-4 py-2 font-medium text-slate-700 min-w-[3rem] text-center">
                                {sessionNumber}
                            </div>
                            <button
                                onClick={() => setSessionNumber(Math.max(1, sessionNumber - 1))}
                                className="px-3 py-2 hover:bg-slate-50 border-r border-slate-300 text-slate-500"
                            >
                                <Minus className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Cancellation Toggle */}
                    < div className="flex items-center" >
                        <button
                            onClick={handleSessionStatusToggle}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors border ${isSessionCancelled
                                ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                                }`}
                        >
                            {isSessionCancelled ? (
                                <>
                                    <XCircle className="w-4 h-4" />
                                    <span>{sessionType === 'lecture' ? 'محاضرة ملغاة' : sessionType === 'section' ? 'سكشن ملغى' : 'معمل ملغى'}</span>
                                </>
                            ) : (
                                <>
                                    <XCircle className="w-4 h-4 text-red-500" />
                                    <span>{sessionType === 'lecture' ? 'إلغاء المحاضرة' : sessionType === 'section' ? 'إلغاء السكشن' : 'إلغاء المعمل'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Rapid Entry Form (Left Side in RTL) */}
                <div className={`flex-1 max-w-md ${isSessionCancelled ? 'opacity-50 pointer-events-none' : ''}`}>
                    <label className="block text-sm font-medium text-slate-500 mb-1 text-right">تسجيل سريع (أدخل الرقم الجامعي)</label>
                    <form onSubmit={handleRapidAttendanceSubmit} className="flex gap-2">
                        <button
                            type="submit"
                            disabled={isSessionCancelled}
                            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:bg-slate-400"
                        >
                            تسجيل
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsAddStudentModalOpen(true)}
                            disabled={isSessionCancelled}
                            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:bg-slate-400 flex items-center gap-1"
                        >
                            <Plus className="w-4 h-4" />
                            إضافة
                        </button>
                        {/* Upload Excel Button */}
                        <button
                            type="button"
                            onClick={() => studentFileInputRef.current?.click()}
                            disabled={isSessionCancelled}
                            className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors font-medium disabled:bg-slate-400 flex items-center gap-1"
                            title="رفع ملف Excel لإضافة طلاب بالجملة"
                        >
                            <Upload className="w-4 h-4" />
                            رفع قالب
                        </button>
                        <input
                            type="file"
                            ref={studentFileInputRef}
                            accept=".xlsx, .xls"
                            onChange={handleFileUpload}
                            className="hidden"
                        />
                        <div className="relative flex-1">
                            <input
                                type="text"
                                value={rapidAttendanceId}
                                onChange={(e) => {
                                    setRapidAttendanceId(e.target.value);
                                    if (lastMarkedStudent) setLastMarkedStudent(null);
                                }}
                                placeholder={`2020001`}
                                className="w-full pl-4 pr-10 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-right"
                                disabled={isSessionCancelled}
                            />
                            <Zap className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                        </div>
                    </form>
                    {lastMarkedStudent && (
                        <div className={`mt-2 text-sm flex items-center justify-end gap-1 
                            ${lastMarkedStudent.status === 'success' ? 'text-green-600' :
                                lastMarkedStudent.status === 'duplicate' ? 'text-orange-600' : 'text-red-600'}`}>

                            {lastMarkedStudent.status === 'success' && (
                                <>
                                    <span className="font-bold">{lastMarkedStudent.name}</span>
                                    <span>:تم تسجيل حضور</span>
                                    <CheckCircle className="w-4 h-4" />
                                </>
                            )}

                            {lastMarkedStudent.status === 'duplicate' && (
                                <>
                                    <span className="font-bold">{lastMarkedStudent.name}</span>
                                    <span>:قمت بادخالة سابقاَ ف تاكد من الادخال</span>
                                    <AlertTriangle className="w-4 h-4" />
                                </>
                            )}

                            {lastMarkedStudent.status === 'not_found' && (
                                <>
                                    <span>هذا الرقم غير موجود في الطلاب فبرجاء اضافتة</span>
                                    <XCircle className="w-4 h-4" />
                                </>
                            )}

                            {lastMarkedStudent.status === 'not_enrolled' && (
                                <>
                                    <span className="font-bold">{lastMarkedStudent.name}</span>
                                    <span>:غير مسجل في هذا المقرر</span>
                                    <XCircle className="w-4 h-4" />
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Session Status Banner if Cancelled */}
            {
                isSessionCancelled && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3 text-red-700">
                        <XCircle className="w-5 h-5" />
                        <p className="font-medium">تم إلغاء هذه المحاضرة. لن يتم احتساب الغياب للطلاب في هذا الموعد.</p>
                    </div>
                )
            }

            {/* Bulk Actions Bar */}
            {selectedStudents.length > 0 && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 flex items-center justify-between animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-indigo-700">{selectedStudents.length}</span>
                        <span className="text-indigo-600 text-sm">طالب محدد</span>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => handleBulkAction('present')}
                            className="px-3 py-1.5 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 transition-colors flex items-center gap-1"
                        >
                            <CheckCircle className="w-4 h-4" />
                            حاضر للكل
                        </button>
                        <button
                            onClick={() => handleBulkAction('absent')}
                            className="px-3 py-1.5 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 transition-colors flex items-center gap-1"
                        >
                            <XCircle className="w-4 h-4" />
                            غائب للكل
                        </button>
                        <button
                            onClick={() => handleBulkAction('excused')}
                            className="px-3 py-1.5 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 transition-colors flex items-center gap-1"
                        >
                            <FileText className="w-4 h-4" />
                            عذر للكل
                        </button>
                        <button
                            onClick={() => handleBulkAction('delete')}
                            className="px-3 py-1.5 bg-slate-600 text-white rounded-md text-sm font-medium hover:bg-slate-700 transition-colors flex items-center gap-1"
                        >
                            <Trash2 className="w-4 h-4" />
                            حذف المحدد
                        </button>
                    </div>
                </div>
            )}

            {/* Student List */}
            <div className={`bg-white rounded-lg border border-slate-200 overflow-hidden ${isSessionCancelled ? 'opacity-75' : ''} relative min-h-[200px]`}>
                {isFetchingData && (
                    <div className="absolute inset-0 bg-white/80 z-50 flex flex-col items-center justify-center backdrop-blur-sm">
                        <Loader2 className="w-10 h-10 animate-spin text-indigo-600 mb-3" />
                        <p className="font-medium text-slate-600 animate-pulse">جاري تحميل البيانات...</p>
                    </div>
                )}
                {/* Students Per Page Selector */}
                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <label className="text-sm font-medium text-slate-700">عدد الطلاب</label>
                        <div className="relative">
                            <button
                                onClick={() => setIsStudentsPerPageOpen(!isStudentsPerPageOpen)}
                                className="flex items-center justify-between px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none min-w-[100px] bg-white text-slate-700"
                            >
                                <span className="flex-1 text-center">
                                    {studentsPerPage >= enrolledStudents.length ? 'الكل' : studentsPerPage}
                                </span>
                                <ChevronDown className="w-4 h-4 text-slate-500" />
                            </button>

                            {isStudentsPerPageOpen && (
                                <div className="absolute top-full left-0 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-20 pt-[5px]">
                                    {[
                                        { value: 10, label: '10' },
                                        { value: 20, label: '20' },
                                        { value: 50, label: '50' },
                                        { value: 100, label: '100' },
                                        { value: 9999, label: 'الكل' }
                                    ].map((option) => (
                                        <button
                                            key={option.value}
                                            onClick={() => {
                                                setStudentsPerPage(option.value >= 9999 ? enrolledStudents.length : option.value);
                                                setCurrentPage(1);
                                                setIsStudentsPerPageOpen(false);
                                            }}
                                            className={`w-[calc(100%-8px)] mx-1 rounded-md px-4 py-2 text-center text-sm transition-colors mb-1
                                                ${(studentsPerPage === option.value || (option.value >= 9999 && studentsPerPage >= enrolledStudents.length))
                                                    ? 'bg-blue-600 text-white'
                                                    : 'text-slate-700 hover:bg-slate-50'
                                                }`}
                                        >
                                            {option.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                    <span className="text-sm text-slate-500">
                        إجمالي الطلاب: {enrolledStudents.length}
                    </span>
                </div>
                <table className="w-full text-right">
                    <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                            <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={selectedStudents.length === enrolledStudents.length && enrolledStudents.length > 0}
                                    onChange={handleSelectAll}
                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                الطالب
                            </th>
                            <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-slate-500 uppercase">الرقم الجامعي</th>
                            <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-slate-500 uppercase">نسبة الغياب</th>
                            <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-slate-500 uppercase">الحالة</th>
                            <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-slate-500 uppercase">الأجهزة</th>
                            <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-slate-500 uppercase">إجمالي الحضور</th>
                            <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-slate-500 uppercase">إجمالي الغياب</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {(() => {
                            // Calculate pagination
                            const indexOfLastStudent = currentPage * studentsPerPage;
                            const indexOfFirstStudent = indexOfLastStudent - studentsPerPage;
                            const currentStudents = enrolledStudents.slice(indexOfFirstStudent, indexOfLastStudent);

                            return currentStudents.map(student => {
                                const status = getStudentStatus(student.id);
                                const absencePct = calculateAbsencePercentage(student.id);
                                const weightedAbsences = getWeightedAbsences(student.id);

                                // Load thresholds and ensure they are numbers
                                // Load thresholds and ensure they are numbers
                                const rawThresholds = selectedCourse.warningThresholds || selectedCourse.warning_thresholds || { warning1: 2, warning2: 4, deprivation: 6 };
                                const thresholds = {
                                    warning1: parseFloat(rawThresholds.warning1) || 2,
                                    warning2: parseFloat(rawThresholds.warning2) || 4,
                                    deprivation: parseFloat(rawThresholds.deprivation) || 6
                                };

                                const isDeprived = weightedAbsences >= thresholds.deprivation;
                                const isSecondWarning = !isDeprived && weightedAbsences >= thresholds.warning2;
                                const isFirstWarning = !isDeprived && !isSecondWarning && weightedAbsences >= thresholds.warning1;

                                // Calculate totals
                                const uniqueSessions = new Set();
                                const stats = attendanceData.reduce((acc, log) => {
                                    if (log.student_id !== student.id || log.course_id !== selectedCourse.id) return acc;

                                    const sessionKey = `${log.type}-${log.session_number}`;
                                    if (uniqueSessions.has(sessionKey)) return acc; // Skip duplicates

                                    const sessionMeta = sessionsMetadata.find(s =>
                                        s.course_id === selectedCourse.id &&
                                        s.type === log.type &&
                                        s.number === log.session_number
                                    );
                                    if (sessionMeta?.status === 'cancelled') return acc;

                                    uniqueSessions.add(sessionKey);

                                    if (log.status === 'present') acc.present++;
                                    if (log.status === 'absent') acc.absent++;
                                    return acc;
                                }, { present: 0, absent: 0 });

                                return (
                                    <React.Fragment key={student.id}>
                                        <tr className={`hover:bg-slate-50 transition-colors ${selectedStudents.includes(student.id) ? 'bg-indigo-50/30' : ''}`} >
                                            <td className="px-3 py-2 flex items-center gap-2">
                                                <button
                                                    onClick={() => toggleRow(student.id)}
                                                    className="md:hidden text-gray-400 hover:text-indigo-600 transition-colors p-1"
                                                >
                                                    {expandedRows[student.id] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                                </button>
                                                <input
                                                    type="checkbox"
                                                    checked={selectedStudents.includes(student.id)}
                                                    onChange={() => handleSelectStudent(student.id)}
                                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 flex-shrink-0"
                                                />
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-[11px] flex-shrink-0">
                                                        {student.name.charAt(0)}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-medium text-slate-900 text-sm whitespace-nowrap overflow-hidden text-ellipsis">{student.name}</div>
                                                        {/* Warning Badges - Keep visible */}
                                                        <div className="flex gap-1 mt-0.5">
                                                            {isDeprived && <span className="text-[9px] px-1 py-0.5 bg-red-100 text-red-700 rounded border border-red-200 font-bold whitespace-nowrap">محروم</span>}
                                                            {isSecondWarning && <span className="text-[9px] px-1 py-0.5 bg-orange-100 text-orange-700 rounded border border-orange-200 font-bold whitespace-nowrap">إنذار ثاني</span>}
                                                            {isFirstWarning && <span className="text-[9px] px-1 py-0.5 bg-yellow-100 text-yellow-700 rounded border border-yellow-200 font-bold whitespace-nowrap">إنذار أول</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="hidden md:table-cell px-3 py-2 text-slate-600 font-mono text-xs whitespace-nowrap">
                                                {student.university_id}
                                            </td>
                                            <td className="hidden md:table-cell px-2 py-2">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden w-20">
                                                        <div
                                                            className={`h-full rounded-full ${absencePct > 25 ? 'bg-red-500' : absencePct > 15 ? 'bg-orange-500' : 'bg-green-500'}`}
                                                            style={{ width: `${Math.min(absencePct, 100)}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">{absencePct}%</span>
                                                </div>
                                            </td>
                                            <td className="hidden md:table-cell px-2 py-2">
                                                <div className="flex gap-1">
                                                    <button
                                                        onClick={() => handleAttendanceChange(student.id, 'present')}
                                                        disabled={isSessionCancelled}
                                                        className={`px-2 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1
                                                    ${status === 'present'
                                                                ? 'bg-green-600 text-white ring-1 ring-green-600 shadow-sm'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-green-50 hover:text-green-600'}
                                                    ${isSessionCancelled ? 'cursor-not-allowed opacity-50' : ''}`}
                                                    >
                                                        <CheckCircle className={`w-3 h-3 ${status === 'present' ? 'text-white' : ''}`} />
                                                        حاضر
                                                    </button>
                                                    <button
                                                        onClick={() => handleAttendanceChange(student.id, 'absent')}
                                                        disabled={isSessionCancelled}
                                                        className={`px-2 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1
                                                    ${status === 'absent'
                                                                ? 'bg-red-100 text-red-700 ring-1 ring-red-600'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-600'}
                                                    ${isSessionCancelled ? 'cursor-not-allowed opacity-50' : ''}`}
                                                    >
                                                        <XCircle className="w-3 h-3" />
                                                        غائب
                                                    </button>
                                                    <button
                                                        onClick={() => handleAttendanceChange(student.id, 'excused')}
                                                        disabled={isSessionCancelled}
                                                        className={`px-2 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1
                                                    ${status === 'excused'
                                                                ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-600'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-600'}
                                                    ${isSessionCancelled ? 'cursor-not-allowed opacity-50' : ''}`}
                                                    >
                                                        <FileText className="w-3 h-3" />
                                                        عذر
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="hidden md:table-cell px-2 py-2 text-center">
                                                {(() => {
                                                    const devices = getStudentDevices(student.id);
                                                    return (
                                                        <button
                                                            onClick={() => setViewingDevicesFor({ studentId: student.id, devices })}
                                                            disabled={devices.length === 0}
                                                            className={`px-2 py-1 rounded-full text-[10px] font-bold transition-colors flex items-center justify-center gap-1 mx-auto
                                                            ${devices.length > 0
                                                                    ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200 cursor-pointer'
                                                                    : 'bg-slate-100 text-slate-400 cursor-default'}`}
                                                        >
                                                            <Zap className="w-3 h-3" />
                                                            {devices.length}
                                                        </button>
                                                    );
                                                })()}
                                            </td>
                                            <td className="hidden md:table-cell px-2 py-2 text-center font-bold text-xs text-green-600 bg-green-50/50">
                                                {stats.present}
                                            </td>
                                            <td className="hidden md:table-cell px-2 py-2 text-center font-bold text-xs text-red-600 bg-red-50/50">
                                                {weightedAbsences}
                                            </td>
                                        </tr>

                                        {/* Mobile Details Row */}
                                        {expandedRows[student.id] && (
                                            <tr className="md:hidden bg-indigo-50/10">
                                                <td colSpan="7" className="px-4 py-3 border-b border-slate-100">
                                                    <div className="space-y-4">
                                                        {/* Status Buttons - Mobile */}
                                                        <div>
                                                            <label className="block text-xs font-medium text-slate-500 mb-2">تسجيل الحضور</label>
                                                            <div className="flex flex-wrap gap-2">
                                                                <button
                                                                    onClick={() => handleAttendanceChange(student.id, 'present')}
                                                                    disabled={isSessionCancelled}
                                                                    className={`flex-1 min-w-[80px] px-3 py-2 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-1.5
                                                                    ${status === 'present'
                                                                            ? 'bg-green-600 text-white ring-2 ring-green-600 shadow-md'
                                                                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-green-50 hover:text-green-700 hover:border-green-200'}
                                                                    ${isSessionCancelled ? 'cursor-not-allowed opacity-50' : ''}`}
                                                                >
                                                                    <CheckCircle className={`w-4 h-4 ${status === 'present' ? 'text-white' : 'text-slate-400'}`} />
                                                                    حاضر
                                                                </button>
                                                                <button
                                                                    onClick={() => handleAttendanceChange(student.id, 'absent')}
                                                                    disabled={isSessionCancelled}
                                                                    className={`flex-1 min-w-[80px] px-3 py-2 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-1.5
                                                                    ${status === 'absent'
                                                                            ? 'bg-red-600 text-white ring-2 ring-red-600 shadow-md'
                                                                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200'}
                                                                    ${isSessionCancelled ? 'cursor-not-allowed opacity-50' : ''}`}
                                                                >
                                                                    <XCircle className={`w-4 h-4 ${status === 'absent' ? 'text-white' : 'text-slate-400'}`} />
                                                                    غائب
                                                                </button>
                                                                <button
                                                                    onClick={() => handleAttendanceChange(student.id, 'excused')}
                                                                    disabled={isSessionCancelled}
                                                                    className={`flex-1 min-w-[80px] px-3 py-2 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-1.5
                                                                    ${status === 'excused'
                                                                            ? 'bg-blue-600 text-white ring-2 ring-blue-600 shadow-md'
                                                                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200'}
                                                                    ${isSessionCancelled ? 'cursor-not-allowed opacity-50' : ''}`}
                                                                >
                                                                    <FileText className={`w-4 h-4 ${status === 'excused' ? 'text-white' : 'text-slate-400'}`} />
                                                                    عذر
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <div className="grid grid-cols-2 gap-3">
                                                            {/* University ID */}
                                                            <div className="bg-white p-3 rounded-lg border border-slate-200">
                                                                <span className="text-xs text-slate-500 block mb-1">الرقم الجامعي</span>
                                                                <span className="font-mono font-medium text-slate-800 dir-ltr block text-right">{student.university_id}</span>
                                                            </div>

                                                            {/* Absence Percentage */}
                                                            <div className="bg-white p-3 rounded-lg border border-slate-200">
                                                                <span className="text-xs text-slate-500 block mb-1">نسبة الغياب</span>
                                                                <div className="flex items-center gap-2">
                                                                    <span className={`font-bold ${absencePct > 25 ? 'text-red-600' : absencePct > 15 ? 'text-orange-600' : 'text-green-600'}`}>
                                                                        {absencePct}%
                                                                    </span>
                                                                    <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                                        <div
                                                                            className={`h-full rounded-full ${absencePct > 25 ? 'bg-red-500' : absencePct > 15 ? 'bg-orange-500' : 'bg-green-500'}`}
                                                                            style={{ width: `${Math.min(absencePct, 100)}%` }}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                );
                            });
                        })()}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {
                enrolledStudents.length > studentsPerPage && (
                    <div className="flex items-center justify-between px-6 py-4 bg-white border border-slate-200 rounded-lg">
                        {/* Info */}
                        <div className="text-sm text-slate-600">
                            عرض <span className="font-bold">{((currentPage - 1) * studentsPerPage) + 1}</span> إلى{' '}
                            <span className="font-bold">{Math.min(currentPage * studentsPerPage, enrolledStudents.length)}</span> من{' '}
                            <span className="font-bold">{enrolledStudents.length}</span> طالب
                        </div>

                        {/* Page Numbers */}
                        <div className="flex items-center gap-2">
                            {/* Previous Button */}
                            <button
                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 1
                                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                                    }`}
                            >
                                السابق
                            </button>

                            {/* Page Numbers */}
                            <div className="flex gap-1">
                                {(() => {
                                    const totalPages = Math.ceil(enrolledStudents.length / studentsPerPage);
                                    const pages = [];
                                    const maxVisible = 5;

                                    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
                                    let endPage = Math.min(totalPages, startPage + maxVisible - 1);

                                    if (endPage - startPage < maxVisible - 1) {
                                        startPage = Math.max(1, endPage - maxVisible + 1);
                                    }

                                    // First page + ellipsis
                                    if (startPage > 1) {
                                        pages.push(
                                            <button
                                                key={1}
                                                onClick={() => setCurrentPage(1)}
                                                className="w-10 h-10 rounded-lg text-sm font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                                            >
                                                1
                                            </button>
                                        );
                                        if (startPage > 2) {
                                            pages.push(<span key="ellipsis1" className="px-2 text-slate-400">...</span>);
                                        }
                                    }

                                    // Page numbers
                                    for (let i = startPage; i <= endPage; i++) {
                                        pages.push(
                                            <button
                                                key={i}
                                                onClick={() => setCurrentPage(i)}
                                                className={`w-10 h-10 rounded-lg text-sm font-medium transition-all ${currentPage === i
                                                    ? 'bg-indigo-600 text-white shadow-lg scale-110'
                                                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                                                    }`}
                                            >
                                                {i}
                                            </button>
                                        );
                                    }

                                    // Ellipsis + last page
                                    if (endPage < totalPages) {
                                        if (endPage < totalPages - 1) {
                                            pages.push(<span key="ellipsis2" className="px-2 text-slate-400">...</span>);
                                        }
                                        pages.push(
                                            <button
                                                key={totalPages}
                                                onClick={() => setCurrentPage(totalPages)}
                                                className="w-10 h-10 rounded-lg text-sm font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                                            >
                                                {totalPages}
                                            </button>
                                        );
                                    }

                                    return pages;
                                })()}
                            </div>

                            {/* Next Button */}
                            <button
                                onClick={() => setCurrentPage(prev => Math.min(Math.ceil(enrolledStudents.length / studentsPerPage), prev + 1))}
                                disabled={currentPage >= Math.ceil(enrolledStudents.length / studentsPerPage)}
                                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage >= Math.ceil(enrolledStudents.length / studentsPerPage)
                                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                                    }`}
                            >
                                التالي
                            </button>
                        </div>
                    </div>
                )
            }
        </div>
    );

    const renderClassWorkTab = () => {
        const courseGradeItems = gradeItems.filter(i => i.course_id === selectedCourse.id);

        // Calculate Total Max Score respecting Caps
        const caps = selectedCourse.categoryCaps || selectedCourse.category_caps || {};

        const getCategoryMax = (cat) => {
            const items = courseGradeItems.filter(i => i.category === cat);
            const sum = items.reduce((s, i) => s + i.max_score, 0);
            return (caps[cat] !== undefined && caps[cat] > 0) ? caps[cat] : sum;
        };

        let yearWorkMax = getCategoryMax('quiz') + getCategoryMax('assignment') + getCategoryMax('project') + getCategoryMax('bonus');
        const yearWorkCap = caps.yearWork || caps.year_work;
        if (yearWorkCap !== undefined && yearWorkCap > 0) {
            yearWorkMax = Math.min(yearWorkMax, yearWorkCap);
        }

        const totalMaxScore = yearWorkMax + getCategoryMax('midterm') + getCategoryMax('final');

        // Pagination Logic - support 'all' option
        const effectiveStudentsPerPage = studentsPerPage === 'all' ? enrolledStudents.length : studentsPerPage;
        const indexOfLastStudent = currentClassWorkPage * effectiveStudentsPerPage;
        const indexOfFirstStudent = indexOfLastStudent - effectiveStudentsPerPage;
        const currentStudents = studentsPerPage === 'all'
            ? enrolledStudents
            : enrolledStudents.slice(indexOfFirstStudent, indexOfLastStudent);

        return (
            <div className="space-y-6">
                <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-wrap justify-between items-center gap-4">
                    <h3 className="font-bold text-slate-800">سجل أعمال السنة</h3>
                    <div className="flex items-center gap-4 flex-wrap">
                        {/* Students per page selector */}
                        {/* Students Per Page Selector moved to table header */}
                        <div className="flex gap-2">
                            <button
                                onClick={() => setBulkGradeModal({ isOpen: true, gradeItemId: '', score: '' })}
                                className="flex items-center px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors text-sm"
                                title="تطبيق درجة على كل الطلاب"
                            >
                                <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                درجة للكل
                            </button>
                            <button
                                onClick={handleExportGradesExcel}
                                className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                            >
                                <FileText className="w-4 h-4 ml-2" />
                                تصدير Excel
                            </button>
                            <button
                                onClick={handleAddGradeItem}
                                className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
                            >
                                <Plus className="w-4 h-4 ml-2" />
                                إضافة بند تقييم
                            </button>
                        </div>
                    </div>
                </div>

                {/* Rapid Grade Entry */}
                <div className="bg-white p-5 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-2 mb-4">
                        <Zap className="w-5 h-5 text-indigo-600" />
                        <h4 className="font-bold text-slate-800 text-sm">تسجيل سريع للدرجات</h4>
                    </div>

                    <form onSubmit={handleRapidGradeSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">الرقم الجامعي</label>
                                <input
                                    type="text"
                                    value={rapidGradeData.studentId}
                                    onChange={(e) => setRapidGradeData({ ...rapidGradeData, studentId: e.target.value })}
                                    placeholder="أدخل الرقم"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                    autoFocus
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">الدرجة</label>
                                <input
                                    type="number"
                                    step="0.5"
                                    value={rapidGradeData.score}
                                    onChange={(e) => setRapidGradeData({ ...rapidGradeData, score: e.target.value })}
                                    placeholder="0"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">عنصر التقييم</label>
                                <CustomSelect
                                    value={rapidGradeData.gradeItemId}
                                    onChange={(value) => setRapidGradeData({ ...rapidGradeData, gradeItemId: value })}
                                    options={courseGradeItems.map(item => ({
                                        value: item.id,
                                        label: `${item.name} (${item.max_score})`
                                    }))}
                                    placeholder="اختر"
                                />
                            </div>

                            <div className="flex items-end">
                                <button
                                    type="submit"
                                    className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
                                >
                                    تسجيل
                                </button>
                            </div>
                        </div>

                        {/* Feedback */}
                        {lastGradedStudent && (
                            <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${lastGradedStudent.status === 'success' || lastGradedStudent.status === 'updated'
                                ? 'bg-green-50 text-green-800 border border-green-200'
                                : 'bg-red-50 text-red-800 border border-red-200'
                                }`}>
                                {(lastGradedStudent.status === 'success' || lastGradedStudent.status === 'updated') ? (
                                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                                ) : (
                                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                                )}
                                <span>
                                    <strong>{lastGradedStudent.name}</strong>
                                    {lastGradedStudent.message && `: ${lastGradedStudent.message}`}
                                </span>
                            </div>
                        )}
                    </form>
                </div>



                <div className="flex justify-start mb-2">
                    <div className="w-48 px-1 relative z-30">
                        <div className="relative">
                            <button
                                onClick={() => setIsClassWorkStudentsPerPageOpen(!isClassWorkStudentsPerPageOpen)}
                                className="flex items-center justify-between w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs hover:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all shadow-sm"
                            >
                                <span className="font-medium text-slate-700">
                                    {studentsPerPage >= enrolledStudents.length ? 'كل الطلاب' : `${studentsPerPage} طالب`}
                                </span>
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                            </button>

                            {isClassWorkStudentsPerPageOpen && (
                                <div className="absolute top-full right-0 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-xl z-50 overflow-hidden">
                                    {[10, 20, 50, 100, 9999].map(val => (
                                        <button
                                            key={val}
                                            onClick={() => {
                                                setStudentsPerPage(val >= 9999 ? enrolledStudents.length : val);
                                                setIsClassWorkStudentsPerPageOpen(false);
                                                setCurrentClassWorkPage(1);
                                            }}
                                            className={`block w-full text-right px-4 py-2 text-xs hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0
                                                ${(studentsPerPage === val || (val >= 9999 && studentsPerPage >= enrolledStudents.length)) ? 'text-indigo-600 bg-indigo-50 font-bold' : 'text-slate-600'}
                                            `}
                                        >
                                            {val >= 9999 ? 'الكل' : `${val} طالب`}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto min-h-[300px]">
                    {isFetchingData ? (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                            <Loader2 className="w-10 h-10 animate-spin text-indigo-600 mb-3" />
                            <p className="font-medium animate-pulse">جاري تحميل البيانات...</p>
                        </div>
                    ) : (
                        <table className="w-full text-right min-w-[800px]">
                            <thead className="bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase sticky right-0 bg-slate-50 z-10 w-48">الطالب</th>
                                    <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase sticky right-48 bg-slate-50 z-10 w-32 border-r border-slate-200">الرقم الجامعي</th>
                                    {courseGradeItems.map(item => (
                                        <th key={item.id} className="px-4 py-3 text-xs font-medium text-slate-500 uppercase text-center min-w-[120px]">
                                            <div className="flex items-center justify-center gap-2 group">
                                                <span className="cursor-pointer hover:text-indigo-600" onClick={() => handleEditGradeItem(item)}>
                                                    {item.name}
                                                </span>
                                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={() => handleEditGradeItem(item)} className="text-slate-400 hover:text-indigo-600">
                                                        <Edit2 className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                        onClick={() => openDeleteModal(item)}
                                                        className="text-slate-400 hover:text-red-600"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="text-[10px] text-slate-400">({item.max_score} درجة)</div>
                                        </th>
                                    ))}
                                    <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase text-center w-32 font-bold text-indigo-600">
                                        المجموع
                                        <div className="text-[10px] font-normal text-indigo-400">({totalMaxScore})</div>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {currentStudents.map(student => {
                                    const totalScore = calculateTotalGrade(student.id);
                                    return (
                                        <tr key={student.id} className="hover:bg-slate-50">
                                            <td className="px-6 py-4 font-medium text-slate-900 text-sm sticky right-0 bg-white group-hover:bg-slate-50 z-10 w-48">
                                                {student.name}
                                            </td>
                                            <td className="px-6 py-4 text-slate-500 text-sm sticky right-48 bg-white group-hover:bg-slate-50 z-10 w-32 border-r border-slate-100">
                                                {student.university_id}
                                            </td>
                                            {courseGradeItems.map(item => (
                                                <td key={item.id} className="px-4 py-3 text-center">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={item.max_score}
                                                        value={getStudentScore(student.id, item.id)}
                                                        onChange={(e) => handleGradeChange(student.id, item.id, e.target.value)}
                                                        className="w-16 text-center px-2 py-1 border border-slate-200 rounded focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                                                    />
                                                </td>
                                            ))}
                                            <td className="px-6 py-4 text-center font-bold text-indigo-700 bg-indigo-50">
                                                {totalScore}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Pagination Controls - hide when showing all students */}
                {studentsPerPage !== 'all' && enrolledStudents.length > studentsPerPage && (
                    <div className="flex justify-center items-center gap-2 mt-4 dir-ltr">
                        <button
                            onClick={() => setCurrentClassWorkPage(prev => Math.max(1, prev - 1))}
                            disabled={currentClassWorkPage === 1}
                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentClassWorkPage === 1
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                                }`}
                        >
                            السابق
                        </button>

                        <div className="flex gap-1">
                            {(() => {
                                const totalPages = Math.ceil(enrolledStudents.length / effectiveStudentsPerPage);
                                const pages = [];

                                for (let i = 1; i <= totalPages; i++) {
                                    if (
                                        i === 1 ||
                                        i === totalPages ||
                                        (i >= currentClassWorkPage - 1 && i <= currentClassWorkPage + 1)
                                    ) {
                                        pages.push(
                                            <button
                                                key={i}
                                                onClick={() => setCurrentClassWorkPage(i)}
                                                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentClassWorkPage === i
                                                    ? 'bg-indigo-600 text-white'
                                                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                                                    }`}
                                            >
                                                {i}
                                            </button>
                                        );
                                    } else if (
                                        i === currentClassWorkPage - 2 ||
                                        i === currentClassWorkPage + 2
                                    ) {
                                        pages.push(
                                            <span key={i} className="px-1 text-slate-400">...</span>
                                        );
                                    }
                                }
                                return pages;
                            })()}
                        </div>

                        <button
                            onClick={() => setCurrentClassWorkPage(prev => Math.min(Math.ceil(enrolledStudents.length / effectiveStudentsPerPage), prev + 1))}
                            disabled={currentClassWorkPage >= Math.ceil(enrolledStudents.length / effectiveStudentsPerPage)}
                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentClassWorkPage >= Math.ceil(enrolledStudents.length / effectiveStudentsPerPage)
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                                }`}
                        >
                            التالي
                        </button>
                    </div>
                )}
            </div >
        );
    };

    const handleExportAttendanceReport = async () => {
        const week = parseInt(selectedReportWeek);
        const type = selectedReportSessionType;

        const columns = [
            { header: 'الاسم', key: 'name', id: 'name' },
            { header: 'الرقم الجامعي', key: 'university_id', id: 'university_id' },
        ];

        // Determine columns based on structure and selection
        const structure = selectedCourse.structure || 'lecture_section'; // Default fallback
        const hasLecture = true; // Lecture is always present? Or check structure? Assuming always present for now or check structure string.
        const hasSection = structure.includes('section');
        const hasLab = structure.includes('lab');

        if (type === 'all') {
            if (hasLecture) columns.push({ header: 'محاضرة', key: 'lecture', id: 'lecture' });
            if (hasSection) columns.push({ header: 'سكشن', key: 'section', id: 'section' });
            if (hasLab) columns.push({ header: 'معمل', key: 'lab', id: 'lab' });
        } else {
            const typeLabel = type === 'lecture' ? 'محاضرة' : type === 'section' ? 'سكشن' : 'معمل';
            columns.push({ header: typeLabel, key: 'status', id: 'status' });
        }

        const reportData = enrolledStudents.map(student => {
            const row = {
                name: student.name,
                university_id: student.university_id,
            };

            const getStatus = (sType) => {
                const record = attendanceData.find(r =>
                    r.student_id === student.id &&
                    r.course_id === selectedCourse.id &&
                    r.session_number === week &&
                    r.type === sType
                );
                if (!record) return '-';
                return record.status === 'present' ? 'حضور' : record.status === 'absent' ? 'غياب' : record.status === 'excused' ? 'عذر' : '-';
            };

            if (type === 'all') {
                if (hasLecture) row.lecture = getStatus('lecture');
                if (hasSection) row.section = getStatus('section');
                if (hasLab) row.lab = getStatus('lab');
            } else {
                row.status = getStatus(type);
            }
            return row;
        });

        const typeText = type === 'all' ? 'شامل' : type === 'lecture' ? 'محاضرة' : type === 'section' ? 'سكشن' : 'معمل';

        // Styled title similar to warning reports
        const title = `
            <div style="display: flex; align-items: center; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 10px; border-bottom: 2px solid #3B82F6; padding-bottom: 9px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                        <circle cx="9" cy="7" r="4"></circle>
                        <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
                        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                    </svg>
                    <span style="transform: translateY(-10px);">كشف حضور الأسبوع ${getArabicOrdinal(week)}</span>
                </div>
            </div>
        `;

        // Course info table subtitle
        const subtitle = `
            <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-family: sans-serif;">
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${selectedCourse.name}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course code: <span style="color: #1f2937;">${selectedCourse.code}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid #e5e7eb;">
                        <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date : <span style="color: #1f2937;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></td>
                    </tr>
                </table>
            </div>
        `;

        await generateSimplePDF(
            title,
            columns,
            reportData,
            `${selectedCourse.name}_Week${week}_${type}.pdf`,
            subtitle,
            { ...selectedCourse.pdf_settings, ...exportSignatures }
        );
    };

    const renderReportsTab = () => (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Warning Reports */}
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="w-12 h-12 bg-orange-50 rounded-lg flex items-center justify-center mb-4">
                        <AlertTriangle className="w-6 h-6 text-orange-600" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">تقارير الإنذارات والحرمان</h3>
                    <p className="text-slate-500 text-sm mb-4">
                        تصدير كشوف الطلاب حسب حالة الغياب (PDF).
                    </p>
                    <div className="space-y-2">
                        <button
                            onClick={() => handleExportWarningReport('warning1')}
                            className="w-full py-2 bg-orange-50 text-orange-700 border border-orange-200 rounded-lg hover:bg-orange-100 transition-colors flex items-center justify-center font-medium text-sm"
                        >
                            <FileText className="w-4 h-4 ml-2" />
                            إنذار أول
                        </button>
                        <button
                            onClick={() => handleExportWarningReport('warning2')}
                            className="w-full py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 transition-colors flex items-center justify-center font-medium text-sm"
                        >
                            <FileText className="w-4 h-4 ml-2" />
                            إنذار ثاني
                        </button>
                        <button
                            onClick={() => handleExportWarningReport('deprivation')}
                            className="w-full py-2 bg-slate-800 text-white border border-slate-700 rounded-lg hover:bg-slate-900 transition-colors flex items-center justify-center font-medium text-sm"
                        >
                            <FileText className="w-4 h-4 ml-2" />
                            حرمان
                        </button>
                    </div>
                </div>

                {/* Grade Reports */}
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="w-12 h-12 bg-green-50 rounded-lg flex items-center justify-center mb-4">
                        <FileText className="w-6 h-6 text-green-600" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">تقارير الدرجات</h3>
                    <p className="text-slate-500 text-sm mb-4">
                        تصدير الدرجات (كاملة أو حسب البند) بصيغة Excel.
                    </p>
                    <div className="space-y-3">
                        <button
                            onClick={handleExportGradesExcel}
                            className="w-full py-2 bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 transition-colors flex items-center justify-center font-medium text-sm"
                        >
                            <FileText className="w-4 h-4 ml-2" />
                            سجل أعمال السنة الكامل (Excel)
                        </button>

                        <div className="pt-2 border-t border-slate-100">
                            <label className="block text-xs font-medium text-slate-500 mb-1">تقرير لبند محدد:</label>
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <CustomSelect
                                        options={(gradeItems || []).filter(i => i.course_id === selectedCourse.id).map(i => ({ value: i.id, label: i.name }))}
                                        value={selectedReportGradeItem}
                                        onChange={setSelectedReportGradeItem}
                                        placeholder="اختر البند"
                                    />
                                </div>
                                <button
                                    onClick={() => handleExportGradeItemReport(selectedReportGradeItem)}
                                    disabled={!selectedReportGradeItem}
                                    className="px-4 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 flex items-center gap-2 font-medium text-sm whitespace-nowrap"
                                >
                                    <FileText className="w-4 h-4" />
                                    تحميل PDF
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>



            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Attendance Reports */}
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center mb-4">
                        <Calendar className="w-6 h-6 text-blue-600" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">تقارير الحضور والغياب</h3>
                    <p className="text-slate-500 text-sm mb-4">
                        تصدير تقرير الحضور لأسبوع محدد (محاضرة، سكشن، أو الكل).
                    </p>
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">الأسبوع</label>
                                <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-lg p-1 h-[42px]">
                                    <button
                                        onClick={() => setSelectedReportWeek(prev => Math.max(1, prev - 1))}
                                        className="p-1 hover:bg-slate-100 rounded text-slate-600 transition-colors"
                                    >
                                        <Minus className="w-4 h-4" />
                                    </button>
                                    <span className="flex-1 text-center text-sm font-medium text-slate-700">
                                        الأسبوع {selectedReportWeek}
                                    </span>
                                    <button
                                        onClick={() => setSelectedReportWeek(prev => Math.min(15, prev + 1))}
                                        className="p-1 hover:bg-slate-100 rounded text-slate-600 transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">النوع</label>
                                <CustomSelect
                                    options={[
                                        { value: 'all', label: 'الكل' },
                                        { value: 'lecture', label: 'محاضرة' },
                                        ...(selectedCourse?.structure?.includes('section') ? [{ value: 'section', label: 'سكشن' }] : []),
                                        ...(selectedCourse?.structure?.includes('lab') ? [{ value: 'lab', label: 'معمل' }] : [])
                                    ]}
                                    value={selectedReportSessionType}
                                    onChange={setSelectedReportSessionType}
                                    placeholder="النوع"
                                />
                            </div>
                        </div>

                        {/* Signature Fields */}


                        <button
                            onClick={handleExportAttendanceReport}
                            className="w-full py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors flex items-center justify-center font-medium text-sm"
                        >
                            <FileText className="w-4 h-4 ml-2" />
                            تصدير PDF
                        </button>
                    </div>
                </div>

                {/* Course File Reports */}
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="w-12 h-12 bg-purple-50 rounded-lg flex items-center justify-center mb-4">
                        <FileText className="w-6 h-6 text-purple-600" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">تقارير ملف المقرر</h3>
                    <p className="text-slate-500 text-sm mb-4">
                        تحميل المستندات الخاصة بملف المقرر (Checklist والفواصل).
                    </p>
                    <div className="space-y-2">
                        <button
                            onClick={handleDownloadCourseFilePDF}
                            className="w-full py-2 bg-purple-50 text-purple-700 border border-purple-200 rounded-lg hover:bg-purple-100 transition-colors flex items-center justify-center font-medium text-sm"
                        >
                            <FileText className="w-4 h-4 ml-2" />
                            تحميل تقرير Checklist
                        </button>
                        <button
                            onClick={async () => {
                                // Placeholder for divider file download logic
                                // You might want to implement a specific function for this later
                                try {
                                    await generateCourseFilePDF(
                                        selectedCourse,
                                        CHECKLIST_ITEMS,
                                        checklistCheckedItems,
                                        selectedCourse?.pdf_settings?.logo_url || selectedCourse?.pdf_settings?.logoUrl
                                    );
                                } catch (error) {
                                    console.error('Error generating PDF:', error);
                                    setNotification({ type: 'error', message: 'حدث خطأ أثناء إنشاء التقرير.' });
                                }
                            }}
                            className="w-full py-2 bg-slate-800 text-white border border-slate-700 rounded-lg hover:bg-slate-900 transition-colors flex items-center justify-center font-medium text-sm"
                        >
                            <FileText className="w-4 h-4 ml-2" />
                            تحميل تقرير ملف الفواصل
                        </button>
                    </div>
                </div>
            </div>
        </div >
    );

    const renderSettingsTab = () => (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-lg border border-slate-200">
                <h3 className="font-bold text-slate-800 mb-4 text-lg">إعدادات المقرر</h3>
                <form onSubmit={handleSaveWeights} className="space-y-6">
                    <div className="bg-blue-50 p-4 rounded-lg mb-4">
                        <p className="text-sm text-blue-800">
                            قم بتحديد هيكل المقرر، تاريخ البداية، وأوزان الجلسات.
                        </p>
                    </div>

                    {/* Course Structure Selection */}
                    <div className="bg-white p-5 rounded-lg border border-slate-300">
                        <h4 className="font-semibold text-slate-800 mb-4 text-base">هيكل المقرر</h4>
                        <div className="flex gap-4">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    name="structure"
                                    value="lecture_section"
                                    checked={tempSettings.structure === 'lecture_section'}
                                    onChange={(e) => setTempSettings({ ...tempSettings, structure: e.target.value })}
                                    className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span className="text-sm text-slate-700">سكشن</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    name="structure"
                                    value="lecture_lab"
                                    checked={tempSettings.structure === 'lecture_lab'}
                                    onChange={(e) => setTempSettings({ ...tempSettings, structure: e.target.value })}
                                    className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span className="text-sm text-slate-700">معمل</span>
                            </label>
                        </div>
                    </div>

                    {/* Start Dates */}
                    <div className="bg-white p-5 rounded-lg border border-slate-300">
                        <h4 className="font-semibold text-slate-800 mb-4 text-base">تواريخ البداية</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">تاريخ بداية المحاضرات</label>
                                <input
                                    type="date"
                                    value={tempSettings.startDates?.lecture || ''}
                                    onChange={(e) => setTempSettings({ ...tempSettings, startDates: { ...tempSettings.startDates, lecture: e.target.value } })}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                                />
                            </div>
                            {tempSettings.structure === 'lecture_section' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">تاريخ بداية السكاشن</label>
                                    <input
                                        type="date"
                                        value={tempSettings.startDates?.section || ''}
                                        onChange={(e) => setTempSettings({ ...tempSettings, startDates: { ...tempSettings.startDates, section: e.target.value } })}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                                    />
                                </div>
                            )}
                            {tempSettings.structure === 'lecture_lab' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">تاريخ بداية المعامل</label>
                                    <input
                                        type="date"
                                        value={tempSettings.startDates?.lab || ''}
                                        onChange={(e) => setTempSettings({ ...tempSettings, startDates: { ...tempSettings.startDates, lab: e.target.value } })}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Session Weights */}
                    <div className="bg-white p-5 rounded-lg border border-slate-300">
                        <h4 className="font-semibold text-slate-800 mb-4 text-base">أوزان الجلسات</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">المحاضرة</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    value={tempSettings.attendanceWeights?.lecture ?? 1}
                                    onChange={(e) => {
                                        const value = e.target.value === '' ? 1 : parseFloat(e.target.value);
                                        setTempSettings({ ...tempSettings, attendanceWeights: { ...tempSettings.attendanceWeights, lecture: isNaN(value) ? 1 : value } });
                                    }}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-center"
                                />
                            </div>
                            {tempSettings.structure === 'lecture_section' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">السكشن</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        value={tempSettings.attendanceWeights?.section ?? 1}
                                        onChange={(e) => {
                                            const value = e.target.value === '' ? 1 : parseFloat(e.target.value);
                                            setTempSettings({ ...tempSettings, attendanceWeights: { ...tempSettings.attendanceWeights, section: isNaN(value) ? 1 : value } });
                                        }}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-center"
                                    />
                                </div>
                            )}
                            {tempSettings.structure === 'lecture_lab' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">المعمل</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        value={tempSettings.attendanceWeights?.lab ?? 1}
                                        onChange={(e) => {
                                            const value = e.target.value === '' ? 1 : parseFloat(e.target.value);
                                            setTempSettings({ ...tempSettings, attendanceWeights: { ...tempSettings.attendanceWeights, lab: isNaN(value) ? 1 : value } });
                                        }}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-center"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Grading Rules */}
                    <div className="bg-white p-5 rounded-lg border border-slate-300">
                        <h4 className="font-semibold text-slate-800 mb-4 text-base">قواعد حساب الدرجات</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Quiz Rules */}
                            <div className="border border-slate-200 p-4 rounded-lg">
                                <h5 className="font-medium text-slate-800 mb-3 text-sm">الكويزات</h5>
                                <div className="flex gap-3 items-center flex-wrap">
                                    <div className="flex-1 min-w-[140px]">
                                        <CustomSelect
                                            value={tempSettings.gradingRules?.quiz?.method || 'sum'}
                                            onChange={(value) => setTempSettings({
                                                ...tempSettings,
                                                gradingRules: {
                                                    ...tempSettings.gradingRules,
                                                    quiz: { ...tempSettings.gradingRules?.quiz, method: value }
                                                }
                                            })}
                                            options={[
                                                { value: "sum", label: "المجموع (Sum)" },
                                                { value: "average", label: "المتوسط (Average)" },
                                                { value: "best_n", label: "أفضل عدد (Best N)" }
                                            ]}
                                            placeholder="اختر طريقة الحساب"
                                        />
                                    </div>
                                    {tempSettings.gradingRules?.quiz?.method === 'best_n' && (
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="عدد"
                                            value={tempSettings.gradingRules?.quiz?.count || ''}
                                            onChange={(e) => setTempSettings({
                                                ...tempSettings,
                                                gradingRules: {
                                                    ...tempSettings.gradingRules,
                                                    quiz: { ...tempSettings.gradingRules?.quiz, count: parseInt(e.target.value) }
                                                }
                                            })}
                                            className="w-24 px-4 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-center"
                                        />
                                    )}
                                </div>
                            </div>

                            {/* Assignment Rules */}
                            <div className="border border-slate-200 p-4 rounded-lg">
                                <h5 className="font-medium text-slate-800 mb-3 text-sm">التكليفات</h5>
                                <div className="flex gap-3 items-center flex-wrap">
                                    <div className="flex-1 min-w-[140px]">
                                        <CustomSelect
                                            value={tempSettings.gradingRules?.assignment?.method || 'sum'}
                                            onChange={(value) => setTempSettings({
                                                ...tempSettings,
                                                gradingRules: {
                                                    ...tempSettings.gradingRules,
                                                    assignment: { ...tempSettings.gradingRules?.assignment, method: value }
                                                }
                                            })}
                                            options={[
                                                { value: "sum", label: "المجموع (Sum)" },
                                                { value: "average", label: "المتوسط (Average)" },
                                                { value: "best_n", label: "أفضل عدد (Best N)" }
                                            ]}
                                            placeholder="اختر طريقة الحساب"
                                        />
                                    </div>
                                    {tempSettings.gradingRules?.assignment?.method === 'best_n' && (
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="عدد"
                                            value={tempSettings.gradingRules?.assignment?.count || ''}
                                            onChange={(e) => setTempSettings({
                                                ...tempSettings,
                                                gradingRules: {
                                                    ...tempSettings.gradingRules,
                                                    assignment: { ...tempSettings.gradingRules?.assignment, count: parseInt(e.target.value) }
                                                }
                                            })}
                                            className="w-24 px-4 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-center"
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Warning Thresholds */}
                    <div className="bg-white p-5 rounded-lg border border-slate-300">
                        <h4 className="font-semibold text-slate-800 mb-4 text-base">حدود الإنذارات (عدد المحاضرات)</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">الإنذار الأول (عدد مرات الغياب)</label>
                                <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={tempSettings.warningThresholds?.warning1 ?? 2}
                                    onChange={(e) => {
                                        const value = e.target.value === '' ? 2 : parseFloat(e.target.value);
                                        setTempSettings({ ...tempSettings, warningThresholds: { ...tempSettings.warningThresholds, warning1: isNaN(value) ? 2 : value } });
                                    }}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-center"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">الإنذار الثاني (عدد مرات الغياب)</label>
                                <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={tempSettings.warningThresholds?.warning2 ?? 4}
                                    onChange={(e) => {
                                        const value = e.target.value === '' ? 4 : parseFloat(e.target.value);
                                        setTempSettings({ ...tempSettings, warningThresholds: { ...tempSettings.warningThresholds, warning2: isNaN(value) ? 4 : value } });
                                    }}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-center"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">الحرمان (عدد مرات الغياب)</label>
                                <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={tempSettings.warningThresholds?.deprivation ?? 6}
                                    onChange={(e) => {
                                        const value = e.target.value === '' ? 6 : parseFloat(e.target.value);
                                        setTempSettings({ ...tempSettings, warningThresholds: { ...tempSettings.warningThresholds, deprivation: isNaN(value) ? 6 : value } });
                                    }}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-center"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Grading Policy Limits (Category Caps) */}
                    <div className="bg-white p-5 rounded-lg border border-slate-300">
                        <h4 className="font-semibold text-slate-800 mb-4 text-base">سياسة توزيع الدرجات (الحد الأقصى لكل فئة)</h4>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            {[
                                { id: 'quiz', label: 'كويزات' },
                                { id: 'assignment', label: 'تكليفات' },
                                { id: 'project', label: 'مشروع' },
                                { id: 'midterm', label: 'ميدتيرم' },
                                { id: 'final', label: 'فاينل' },
                                { id: 'participation', label: 'مشاركة' },
                                { id: 'bonus', label: 'بونص' },
                                { id: 'yearWork', label: 'أعمال السنة (المجموع)' }
                            ].map(cat => (
                                <div key={cat.id}>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">{cat.label}</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        value={tempSettings.categoryCaps?.[cat.id] ?? ''}
                                        onChange={(e) => {
                                            const value = e.target.value === '' ? 0 : parseFloat(e.target.value);
                                            setTempSettings({
                                                ...tempSettings,
                                                categoryCaps: {
                                                    ...tempSettings.categoryCaps,
                                                    [cat.id]: isNaN(value) ? 0 : value
                                                }
                                            });
                                        }}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-center"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>


                    {/* PDF Report Settings */}
                    <div className="bg-white p-5 rounded-lg border border-slate-300">
                        <h3 className="text-md font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <FileText className="w-5 h-5 text-purple-600" />
                            إعدادات تقارير PDF
                        </h3>
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">اسم الجامعة (انجليزي)</label>
                                    <input
                                        type="text"
                                        value={tempSettings.pdfSettings?.universityName || ''}
                                        onChange={(e) => setTempSettings({
                                            ...tempSettings,
                                            pdfSettings: { ...tempSettings.pdfSettings, universityName: e.target.value }
                                        })}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">اسم الكلية (انجليزي)</label>
                                    <input
                                        type="text"
                                        value={tempSettings.pdfSettings?.facultyName || ''}
                                        onChange={(e) => setTempSettings({
                                            ...tempSettings,
                                            pdfSettings: { ...tempSettings.pdfSettings, facultyName: e.target.value }
                                        })}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">اسم أستاذ المقرر (افتراضي)</label>
                                    <input
                                        type="text"
                                        value={tempSettings.pdfSettings?.defaultInstructorName || ''}
                                        onChange={(e) => setTempSettings({
                                            ...tempSettings,
                                            pdfSettings: { ...tempSettings.pdfSettings, defaultInstructorName: e.target.value }
                                        })}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                        placeholder="د/ ..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">اسم المعيد/المدرس المساعد (افتراضي)</label>
                                    <input
                                        type="text"
                                        value={tempSettings.pdfSettings?.defaultTaName || ''}
                                        onChange={(e) => setTempSettings({
                                            ...tempSettings,
                                            pdfSettings: { ...tempSettings.pdfSettings, defaultTaName: e.target.value }
                                        })}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                        placeholder="أ/ ..."
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">لون الشريط الجانبي (بداية)</label>
                                    <div className="flex items-center gap-2">
                                        <div className="relative w-8 h-8 rounded-full overflow-hidden border border-slate-300 shadow-sm cursor-pointer hover:scale-110 transition-transform">
                                            <input
                                                type="color"
                                                value={tempSettings.pdfSettings?.stripColorStart || '#ffd6d6'}
                                                onChange={(e) => setTempSettings({
                                                    ...tempSettings,
                                                    pdfSettings: { ...tempSettings.pdfSettings, stripColorStart: e.target.value }
                                                })}
                                                className="absolute inset-0 w-[150%] h-[150%] -top-1/4 -left-1/4 p-0 m-0 cursor-pointer opacity-0"
                                            />
                                            <div
                                                className="w-full h-full rounded-full"
                                                style={{ backgroundColor: tempSettings.pdfSettings?.stripColorStart || '#ffd6d6' }}
                                            />
                                        </div>
                                        <span className="text-sm text-slate-500 font-mono">{tempSettings.pdfSettings?.stripColorStart}</span>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">لون الشريط الجانبي (نهاية)</label>
                                    <div className="flex items-center gap-2">
                                        <div className="relative w-8 h-8 rounded-full overflow-hidden border border-slate-300 shadow-sm cursor-pointer hover:scale-110 transition-transform">
                                            <input
                                                type="color"
                                                value={tempSettings.pdfSettings?.stripColorEnd || '#ffcccc'}
                                                onChange={(e) => setTempSettings({
                                                    ...tempSettings,
                                                    pdfSettings: { ...tempSettings.pdfSettings, stripColorEnd: e.target.value }
                                                })}
                                                className="absolute inset-0 w-[150%] h-[150%] -top-1/4 -left-1/4 p-0 m-0 cursor-pointer opacity-0"
                                            />
                                            <div
                                                className="w-full h-full rounded-full"
                                                style={{ backgroundColor: tempSettings.pdfSettings?.stripColorEnd || '#ffcccc' }}
                                            />
                                        </div>
                                        <span className="text-sm text-slate-500 font-mono">{tempSettings.pdfSettings?.stripColorEnd}</span>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">لوجو الجامعة</label>
                                <div className="flex items-center gap-4">
                                    {tempSettings.pdfSettings?.logoUrl && (
                                        <img
                                            src={tempSettings.pdfSettings.logoUrl}
                                            alt="Logo Preview"
                                            className="h-16 w-auto object-contain border border-slate-200 rounded p-1"
                                        />
                                    )}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleLogoUpload}
                                        className="block w-full text-sm text-slate-500
                                          file:mr-4 file:py-2 file:px-4
                                          file:rounded-full file:border-0
                                          file:text-sm file:font-semibold
                                          file:bg-indigo-50 file:text-indigo-700
                                          hover:file:bg-indigo-100
                                          cursor-pointer"
                                    />
                                </div>
                                <p className="text-xs text-slate-500 mt-1">يفضل استخدام صورة بخلفية شفافة (PNG).</p>
                            </div>


                        </div>
                    </div>

                    {settingsError && (
                        <div className="bg-red-50 border-r-4 border-red-500 p-4 rounded-l-lg shadow-sm animate-[fadeIn_0.3s_ease-out] flex items-start gap-3">
                            <div className="bg-red-100 p-2 rounded-full flex-shrink-0">
                                <AlertTriangle className="w-5 h-5 text-red-600" />
                            </div>
                            <div className="flex-1">
                                <h4 className="text-red-800 font-bold text-sm mb-1">تنبيه: خطأ في توزيع الدرجات</h4>
                                <p className="text-red-700 text-sm leading-relaxed opacity-90">{settingsError}</p>
                            </div>
                        </div>
                    )}

                    {selectedCourse.owner_id === currentUserId && (
                        <button
                            type="submit"
                            disabled={isSaving}
                            className={`w-full py-3 rounded-lg transition-all font-medium mt-6 flex items-center justify-center gap-2 ${saveSuccess
                                ? 'bg-green-600 hover:bg-green-700 text-white'
                                : isSaving
                                    ? 'bg-indigo-400 text-white cursor-wait'
                                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                }`}
                        >
                            {saveSuccess ? (
                                <>
                                    <CheckCircle className="w-5 h-5" />
                                    <span>تم الحفظ بنجاح!</span>
                                </>
                            ) : isSaving ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    <span>جاري الحفظ...</span>
                                </>
                            ) : (
                                <>
                                    <Save className="w-5 h-5" />
                                    <span>حفظ الإعدادات</span>
                                </>
                            )}
                        </button>
                    )}
                </form >
            </div >
        </div >
    );

    const getSessionId = () => {
        if (!selectedCourse) return '';
        return `${selectedCourse.id}-${sessionType}-${sessionNumber}`;
    };

    const handleSessionStatusToggle = async () => {
        if (!selectedCourse) return;

        // If already cancelled, restore it
        if (isSessionCancelled) {
            try {
                // Find the cancelled session in metadata
                const cancelledSession = sessionsMetadata.find(s =>
                    s.course_id === selectedCourse.id &&
                    s.type === sessionType &&
                    (s.session_number === sessionNumber || s.number === sessionNumber) &&
                    s.status === 'cancelled'
                );

                if (cancelledSession && cancelledSession.id) {
                    // Check if it's a real database UUID (36 chars) vs local composite ID
                    const isRealDbId = typeof cancelledSession.id === 'string' &&
                        cancelledSession.id.length === 36 &&
                        cancelledSession.id.split('-').length === 5;

                    if (isRealDbId) {
                        // Has a real database UUID, update in database
                        await uncancelSession(cancelledSession.id);
                        console.log('✅ Session uncancelled in database:', cancelledSession.id);
                    }
                }

                // Update local state
                const updatedMetadata = sessionsMetadata.filter(s =>
                    !(s.course_id === selectedCourse.id && s.type === sessionType &&
                        (s.session_number === sessionNumber || s.number === sessionNumber))
                );
                setSessionsMetadata(updatedMetadata);

                setNotification({ type: 'success', message: 'تم استعادة المحاضرة بنجاح' });
                setTimeout(() => setNotification(null), 3000);
            } catch (error) {
                console.error('Error restoring session:', error);
                setNotification({ type: 'error', message: 'حدث خطأ أثناء استعادة المحاضرة' });
                setTimeout(() => setNotification(null), 3000);
            }
            return;
        }

        // If active, open cancellation modal
        setCancellationReason('');
        setIsCancellationModalOpen(true);
    };

    const confirmCancellation = async () => {
        if (!selectedCourse) return;

        const sessionId = getSessionId();
        const newSessionData = {
            id: sessionId,
            course_id: selectedCourse.id,
            type: sessionType,
            session_number: sessionNumber,
            date: new Date().toISOString(),
            status: 'cancelled',
            reason: cancellationReason
        };

        try {
            // Try to save to database
            const savedSession = await upsertSession(newSessionData);

            // Update local state with database response
            const updatedMetadata = sessionsMetadata.filter(s =>
                !(s.course_id === selectedCourse.id && s.type === sessionType && s.session_number === sessionNumber)
            );
            setSessionsMetadata([...updatedMetadata, { ...savedSession, id: sessionId }]);
        } catch (error) {
            console.error('Error saving to database, falling back to local:', error);
            // Fallback: Save to local state only
            const updatedMetadata = sessionsMetadata.filter(s =>
                !(s.course_id === selectedCourse.id && s.type === sessionType && s.session_number === sessionNumber)
            );
            setSessionsMetadata([...updatedMetadata, newSessionData]);
        }

        // Close modal and show success
        setIsCancellationModalOpen(false);
        setNotification({ type: 'success', message: 'تم إلغاء المحاضرة بنجاح' });
        setTimeout(() => setNotification(null), 3000);
    };



    const openDeleteModal = (item) => {
        setItemToDelete(item);
        setIsDeleteModalOpen(true);
    };

    const handleDeleteConfirm = async () => {
        if (!itemToDelete) return;
        const item = itemToDelete;

        if (item.type === 'course') {
            try {
                await deleteCourse(item.id);

                // Update local state immediately for responsive UI
                setCourses(courses.filter(c => c.id !== item.id));

                // Clear selected course if it was the deleted one
                if (selectedCourse?.id === item.id) {
                    setSelectedCourse(null);
                }

                // Refresh global state and cache to ensure consistency
                await refreshCourses();

                setNotification({ type: 'success', message: 'تم حذف المقرر بنجاح' });
            } catch (error) {
                console.error('Error deleting course:', error);
                setNotification({ type: 'error', message: 'فشل حذف المقرر' });
            }
        } else {
            // Grade Item Deletion
            try {
                await deleteGradeItem(item.id);
                const updatedItems = gradeItems.filter(i => i.id !== item.id);
                const updatedGrades = studentGrades.filter(g => g.grade_item_id !== item.id);
                setGradeItems(updatedItems);
                setStudentGrades(updatedGrades);
                setNotification({ type: 'success', message: 'تم حذف بند التقييم بنجاح' });
            } catch (error) {
                console.error('Error deleting grade item:', error);
                setNotification({ type: 'error', message: 'فشل حذف بند التقييم' });
            }
        }

        setIsDeleteModalOpen(false);
        setItemToDelete(null);
    };

    const renderDeleteConfirmationModal = () => {
        if (!isDeleteModalOpen || !itemToDelete) return null;

        return (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-300">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform scale-100 animate-[scaleIn_0.2s_ease-out] border border-slate-100">
                    {/* Header with Icon */}
                    <div className="bg-red-50 p-8 flex flex-col items-center justify-center border-b border-red-100">
                        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
                            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center animate-pulse">
                                <Trash2 className="w-8 h-8 text-red-600" />
                            </div>
                        </div>
                        <h3 className="text-2xl font-bold text-slate-800 text-center">
                            {itemToDelete.type === 'course' ? 'حذف المقرر الدراسي' : 'حذف عنصر التقييم'}
                        </h3>
                    </div>

                    {/* Content */}
                    <div className="p-8 text-center">
                        <p className="text-slate-600 text-lg mb-2">
                            هل أنت متأكد من رغبتك في حذف <span className="font-bold text-slate-900">"{itemToDelete.name}"</span>؟
                        </p>

                        <div className="bg-red-50 border border-red-100 rounded-xl p-4 mt-4 mb-2">
                            <div className="flex items-start gap-3">
                                <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                                <p className="text-red-700 text-sm text-right font-medium leading-relaxed">
                                    {itemToDelete.type === 'course'
                                        ? 'تحذير: هذا الإجراء لا يمكن التراجع عنه. سيتم حذف جميع بيانات الطلاب، سجلات الحضور، والدرجات المرتبطة بهذا المقرر نهائياً.'
                                        : 'تحذير: سيتم حذف جميع درجات الطلاب المسجلة تحت هذا البند ولن تتمكن من استعادتها.'}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
                        <button
                            onClick={handleDeleteConfirm}
                            className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 active:bg-red-800 transition-all shadow-lg shadow-red-600/20 flex items-center justify-center gap-2 group"
                        >
                            <span>نعم، حذف نهائي</span>
                            <Trash2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                        </button>
                        <button
                            onClick={() => setIsDeleteModalOpen(false)}
                            className="flex-1 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-bold hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
                        >
                            إلغاء
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const handleShowAbsentStudents = () => {
        const studentsList = Array.isArray(students) ? students : (students?.data || []);
        const currentSessionType = qrConfig.type;
        const currentSessionNumber = qrConfig.week;

        console.log('--- Debug Absent Students ---');
        console.log('Total Students:', studentsList.length);
        console.log('Session Type:', currentSessionType);
        console.log('Session Number:', currentSessionNumber);

        const enrolledStudents = enrollments
            .filter(e => e.course_id === selectedCourse?.id)
            .map(e => studentsList.find(s => s.id === e.student_id))
            .filter(Boolean);

        if (enrolledStudents.length === 0) {
            setNotification({ type: 'warning', message: 'لم يتم العثور على طلاب مسجلين في هذا المقرر!' });
            console.warn('No enrolled students found. Enrollments:', enrollments.length, 'Students:', studentsList.length);
            return;
        }

        const absentDetails = enrolledStudents
            .filter(student => {
                const record = attendanceData.find(log =>
                    log.course_id === selectedCourse.id &&
                    log.student_id === student.id &&
                    log.type === currentSessionType &&
                    (log.session_number == currentSessionNumber || log.week == currentSessionNumber)
                );

                // Include if:
                // 1. No record found (Hasn't scanned yet)
                // 2. OR Record found but status is NOT 'present' (e.g. 'absent')
                if (!record) return true;
                if (!record) return true;
                return record.status !== 'present';
            })
            .sort((a, b) => (a.university_id || '').localeCompare(b.university_id || ''));

        setAbsentStudentsList(absentDetails);
        setIsAbsentModalOpen(true);
    };

    const handleChecklistToggle = (itemId, type) => {
        setChecklistCheckedItems(prev => {
            const newState = { ...prev };
            newState[`${itemId}-${type}`] = !prev[`${itemId}-${type}`];
            if (type === 'pass') {
                newState[`${itemId}-fail`] = false;
                newState[`${itemId}-na`] = false;
            } else if (type === 'fail') {
                newState[`${itemId}-pass`] = false;
                newState[`${itemId}-na`] = false;
            } else if (type === 'na') {
                newState[`${itemId}-pass`] = false;
                newState[`${itemId}-fail`] = false;
            }
            return newState;
        });
    };

    const renderChecklistTab = () => {
        return (
            <div className="p-8 bg-white rounded-lg border border-slate-200 shadow-sm mt-6">

                {/* Checklist Sub-Tabs */}
                <div className="flex border-b border-slate-200 mb-6">
                    <button
                        onClick={() => setChecklistSubTab('checklist')}
                        className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${checklistSubTab === 'checklist' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        Check List
                    </button>
                    <button
                        onClick={() => setChecklistSubTab('create')}
                        className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${checklistSubTab === 'create' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        إنشاء ملف المقرر
                    </button>
                </div>

                {checklistSubTab === 'checklist' && (
                    <div className="animate-[fadeIn_0.3s_ease-out]">
                        {/* Course File Header */}
                        <div className="mb-8 flex items-center justify-between">
                            <div className="flex-1"></div>
                            <div className="text-center">
                                <h2 className="text-2xl font-bold text-slate-800 pb-2 border-b-2 border-red-600 inline-flex items-center gap-2">
                                    Check list of Course File
                                    <FileText className="w-6 h-6" />
                                </h2>
                            </div>
                            <div className="flex-1 flex justify-end">
                                <button
                                    onClick={handleResetChecklist}
                                    className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium border border-slate-300"
                                    title="إعادة تعيين جميع البيانات والاختيارات"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                    تحديث
                                </button>
                            </div>
                        </div>

                        {/* Course Information Form */}
                        <div className="max-w-4xl mx-auto border-2 border-slate-800 mb-8">
                            {/* Row 1 */}
                            <div className="grid grid-cols-2 border-b border-slate-800">
                                <div className="p-3">
                                    <label className="text-base font-semibold text-slate-700 text-left flex items-center gap-2" dir="ltr">
                                        <Calendar className="w-4 h-4" />
                                        Semester :
                                    </label>
                                    <input
                                        type="text"
                                        value={checklistFormData.semester}
                                        onChange={(e) => setChecklistFormData({ ...checklistFormData, semester: e.target.value })}
                                        className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-left"
                                        placeholder="e.g. Fall"
                                    />
                                </div>
                                <div className="p-3 border-l border-slate-800">
                                    <label className="text-base font-semibold text-slate-700 text-left flex items-center gap-2" dir="ltr">
                                        <Calendar className="w-4 h-4" />
                                        Academic year :
                                    </label>
                                    <input
                                        type="text"
                                        value={checklistFormData.academicYear}
                                        onChange={(e) => setChecklistFormData({ ...checklistFormData, academicYear: e.target.value })}
                                        className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-left"
                                        placeholder="e.g. 2024/2025"
                                    />
                                </div>
                            </div>

                            {/* Row 2 */}
                            <div className="grid grid-cols-2 border-b border-slate-800">
                                <div className="p-3">
                                    <label className="text-base font-semibold text-slate-700 text-left flex items-center gap-2" dir="ltr">
                                        <CheckCircle className="w-4 h-4" />
                                        Course Code:
                                    </label>
                                    <input
                                        type="text"
                                        value={checklistFormData.courseCode || selectedCourse?.code || ''}
                                        onChange={(e) => setChecklistFormData({ ...checklistFormData, courseCode: e.target.value })}
                                        className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-left"
                                        placeholder="e.g. CS101"
                                    />
                                </div>
                                <div className="p-3 border-l border-slate-800">
                                    <label className="text-base font-semibold text-slate-700 text-left flex items-center gap-2" dir="ltr">
                                        <BookOpen className="w-4 h-4" />
                                        Course Name:
                                    </label>
                                    <input
                                        type="text"
                                        value={checklistFormData.courseName || selectedCourse?.name || ''}
                                        onChange={(e) => setChecklistFormData({ ...checklistFormData, courseName: e.target.value })}
                                        className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-left"
                                        placeholder="e.g. Introduction to Computer Science"
                                    />
                                </div>
                            </div>

                            {/* Row 3 */}
                            <div className="grid grid-cols-2">
                                <div className="p-3">
                                    <label className="text-base font-semibold text-slate-700 text-left flex items-center gap-2" dir="ltr">
                                        <GraduationCap className="w-4 h-4" />
                                        Level:
                                    </label>
                                    <input
                                        type="text"
                                        value={checklistFormData.level}
                                        onChange={(e) => setChecklistFormData({ ...checklistFormData, level: e.target.value })}
                                        className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-left"
                                        placeholder="e.g. 3"
                                    />
                                </div>
                                <div className="p-3 border-l border-slate-800">
                                    <label className="text-base font-semibold text-slate-700 text-left flex items-center gap-2" dir="ltr">
                                        <Users className="w-4 h-4" />
                                        Department:
                                    </label>
                                    <input
                                        type="text"
                                        value={checklistFormData.department || selectedCourse?.department || 'Business Technology'}
                                        onChange={(e) => setChecklistFormData({ ...checklistFormData, department: e.target.value })}
                                        className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-left"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="mb-6 text-center">
                            <h3 className="text-xl font-bold text-slate-800 mb-2">Course File Contents</h3>
                        </div>

                        <div className="overflow-x-auto max-w-4xl mx-auto">
                            <table className="w-full border-2 border-slate-800" dir="ltr">
                                <thead>
                                    <tr className="bg-slate-50">
                                        <th className="border border-slate-800 p-3 text-left text-base font-bold w-16">#</th>
                                        <th className="border border-slate-800 p-3 text-left text-base font-bold">Item</th>
                                        <th className="border border-slate-800 p-3 text-center text-base font-bold w-24">✓</th>
                                        <th className="border border-slate-800 p-3 text-center text-base font-bold w-24">✗</th>
                                        <th className="border border-slate-800 p-3 text-center text-base font-bold w-32 bg-slate-100">N/A</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {CHECKLIST_ITEMS.map((item, index) => (
                                        <React.Fragment key={item.id}>
                                            {/* Main Item */}
                                            <tr className="hover:bg-slate-50">
                                                <td className="border border-slate-800 p-3 text-base font-medium text-slate-600 text-left">{index + 1}</td>
                                                <td className="border border-slate-800 p-3 text-base text-slate-700 text-left">
                                                    {item.label}
                                                </td>
                                                <td className="border border-slate-800 p-3 text-center">
                                                    <button
                                                        onClick={() => handleChecklistToggle(item.id, 'pass')}
                                                        className={`w-6 h-6 flex items-center justify-center rounded border-2 cursor-pointer transition-all mx-auto ${checklistCheckedItems[`${item.id}-pass`]
                                                            ? 'bg-green-600 border-green-600 text-white'
                                                            : 'bg-white border-slate-300 text-transparent hover:border-green-400'
                                                            }`}
                                                    >
                                                        <CheckCircle className="w-4 h-4" />
                                                    </button>
                                                </td>
                                                <td className="border border-slate-800 p-3 text-center">
                                                    <button
                                                        onClick={() => handleChecklistToggle(item.id, 'fail')}
                                                        className={`w-6 h-6 flex items-center justify-center rounded border-2 cursor-pointer transition-all mx-auto ${checklistCheckedItems[`${item.id}-fail`]
                                                            ? 'bg-red-600 border-red-600 text-white'
                                                            : 'bg-white border-slate-300 text-transparent hover:border-red-400'
                                                            }`}
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </td>
                                                <td className="border border-slate-800 p-3 text-center bg-slate-50">
                                                    <button
                                                        onClick={() => handleChecklistToggle(item.id, 'na')}
                                                        className={`w-6 h-6 flex items-center justify-center rounded border-2 cursor-pointer transition-all mx-auto ${checklistCheckedItems[`${item.id}-na`]
                                                            ? 'bg-slate-600 border-slate-600 text-white'
                                                            : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                                                            }`}
                                                    >
                                                        <span className="text-xs font-bold">─</span>
                                                    </button>
                                                </td>
                                            </tr>

                                            {/* Sub Items */}
                                            {item.subItems && item.subItems.map((subItem, subIndex) => (
                                                <tr key={subItem.id} className="hover:bg-slate-50">
                                                    <td className="border border-slate-800 p-3 text-base font-medium text-slate-600 text-left"></td>
                                                    <td className="border border-slate-800 p-3 text-base text-slate-600 text-left pl-8">
                                                        {subItem.label}
                                                    </td>
                                                    <td className="border border-slate-800 p-3 text-center">
                                                        <button
                                                            onClick={() => handleChecklistToggle(subItem.id, 'pass')}
                                                            className={`w-6 h-6 flex items-center justify-center rounded border-2 cursor-pointer transition-all mx-auto ${checklistCheckedItems[`${subItem.id}-pass`]
                                                                ? 'bg-green-600 border-green-600 text-white'
                                                                : 'bg-white border-slate-300 text-transparent hover:border-green-400'
                                                                }`}
                                                        >
                                                            <CheckCircle className="w-4 h-4" />
                                                        </button>
                                                    </td>
                                                    <td className="border border-slate-800 p-3 text-center">
                                                        <button
                                                            onClick={() => handleChecklistToggle(subItem.id, 'fail')}
                                                            className={`w-6 h-6 flex items-center justify-center rounded border-2 cursor-pointer transition-all mx-auto ${checklistCheckedItems[`${subItem.id}-fail`]
                                                                ? 'bg-red-600 border-red-600 text-white'
                                                                : 'bg-white border-slate-300 text-transparent hover:border-red-400'
                                                                }`}
                                                        >
                                                            <X className="w-4 h-4" />
                                                        </button>
                                                    </td>
                                                    <td className="border border-slate-800 p-3 text-center bg-slate-50">
                                                        <button
                                                            onClick={() => handleChecklistToggle(subItem.id, 'na')}
                                                            className={`w-6 h-6 flex items-center justify-center rounded border-2 cursor-pointer transition-all mx-auto ${checklistCheckedItems[`${subItem.id}-na`]
                                                                ? 'bg-slate-600 border-slate-600 text-white'
                                                                : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                                                                }`}
                                                        >
                                                            <span className="text-xs font-bold">─</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </React.Fragment>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Statistics Report */}
                        <div className="mt-8 pt-6 border-t-2 border-slate-300">
                            <div className="max-w-4xl mx-auto">
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                                        <FileText className="w-6 h-6 text-indigo-600" />
                                        التقرير الإحصائي للملف
                                    </h3>
                                    <button
                                        onClick={handleDownloadCourseFilePDF}
                                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors duration-200 shadow-md hover:shadow-lg"
                                    >
                                        <Download className="w-5 h-5" />
                                        <span className="font-semibold">تحميل التقرير PDF</span>
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                                    {/* Total Items */}
                                    <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-6 text-center">
                                        <div className="text-3xl font-bold text-blue-600 mb-2">
                                            {CHECKLIST_ITEMS.reduce((acc, item) => acc + 1 + (item.subItems?.length || 0), 0)}
                                        </div>
                                        <div className="text-sm font-semibold text-blue-700">إجمالي العناصر</div>
                                    </div>

                                    {/* Completed (Pass) */}
                                    <div className="bg-green-50 border-2 border-green-200 rounded-lg p-6 text-center">
                                        <div className="text-3xl font-bold text-green-600 mb-2">
                                            {Object.keys(checklistCheckedItems).filter(key => key.endsWith('-pass') && checklistCheckedItems[key]).length}
                                        </div>
                                        <div className="text-sm font-semibold text-green-700">تم التسليم ✓</div>
                                    </div>

                                    {/* Failed (Fail) */}
                                    <div className="bg-red-50 border-2 border-red-200 rounded-lg p-6 text-center">
                                        <div className="text-3xl font-bold text-red-600 mb-2">
                                            {Object.keys(checklistCheckedItems).filter(key => key.endsWith('-fail') && checklistCheckedItems[key]).length}
                                        </div>
                                        <div className="text-sm font-semibold text-red-700">لم يتم التسليم ✗</div>
                                    </div>

                                    {/* Not Required (N/A) */}
                                    <div className="bg-slate-50 border-2 border-slate-200 rounded-lg p-6 text-center">
                                        <div className="text-3xl font-bold text-slate-600 mb-2">
                                            {Object.keys(checklistCheckedItems).filter(key => key.endsWith('-na') && checklistCheckedItems[key]).length}
                                        </div>
                                        <div className="text-sm font-semibold text-slate-700">غير مطلوبة ─</div>
                                    </div>
                                </div>

                                {/* Visual Chart - Compact Version */}
                                <div className="bg-slate-50 border-2 border-slate-200 rounded-lg p-3 mt-6">
                                    <h4 className="text-sm font-bold text-slate-800 mb-2 text-center">التمثيل البياني</h4>
                                    <div className="flex items-end justify-center gap-8 h-32">
                                        {(() => {
                                            const passCount = Object.keys(checklistCheckedItems).filter(key => key.endsWith('-pass') && checklistCheckedItems[key]).length;
                                            const failCount = Object.keys(checklistCheckedItems).filter(key => key.endsWith('-fail') && checklistCheckedItems[key]).length;
                                            const maxCount = Math.max(passCount, failCount, 1);

                                            const maxHeight = 110;
                                            const passHeight = passCount > 0 ? Math.max((passCount / maxCount) * maxHeight, 30) : 30;
                                            const failHeight = failCount > 0 ? Math.max((failCount / maxCount) * maxHeight, 30) : 30;

                                            return (
                                                <>
                                                    <div className="flex flex-col items-center">
                                                        <div
                                                            className="w-16 bg-gradient-to-t from-green-600 to-green-400 rounded-t-lg flex items-end justify-center pb-1.5 shadow-md transition-all duration-700 ease-in-out hover:scale-105"
                                                            style={{ height: `${passHeight}px` }}
                                                        >
                                                            <span className="text-white font-bold text-base drop-shadow">
                                                                {passCount}
                                                            </span>
                                                        </div>
                                                        <div className="mt-1.5 text-xs font-bold text-green-700">تم التسليم ✓</div>
                                                    </div>

                                                    <div className="flex flex-col items-center">
                                                        <div
                                                            className="w-16 bg-gradient-to-t from-red-600 to-red-400 rounded-t-lg flex items-end justify-center pb-1.5 shadow-md transition-all duration-700 ease-in-out hover:scale-105"
                                                            style={{ height: `${failHeight}px` }}
                                                        >
                                                            <span className="text-white font-bold text-base drop-shadow">
                                                                {failCount}
                                                            </span>
                                                        </div>
                                                        <div className="mt-1.5 text-xs font-bold text-red-700">لم يتم ✗</div>
                                                    </div>
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>

                                {/* Completion Percentage */}
                                <div className="mt-6 bg-white border-2 border-indigo-200 rounded-lg p-6">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm font-semibold text-slate-700">نسبة الإنجاز</span>
                                        <span className="text-2xl font-bold text-indigo-600">
                                            {Math.round((Object.keys(checklistCheckedItems).filter(key => key.endsWith('-pass') && checklistCheckedItems[key]).length / CHECKLIST_ITEMS.reduce((acc, item) => acc + 1 + (item.subItems?.length || 0), 0)) * 100) || 0}%
                                        </span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                                        <div
                                            className="bg-gradient-to-r from-indigo-500 to-indigo-600 h-4 rounded-full transition-all duration-500"
                                            style={{
                                                width: `${(Object.keys(checklistCheckedItems).filter(key => key.endsWith('-pass') && checklistCheckedItems[key]).length / CHECKLIST_ITEMS.reduce((acc, item) => acc + 1 + (item.subItems?.length || 0), 0)) * 100 || 0}%`
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {checklistSubTab === 'create' && (
                    <div className="animate-[fadeIn_0.3s_ease-out]">
                        {/* Course File Header */}
                        <div className="mb-6 flex items-center justify-between">
                            <div className="w-56 hidden md:block"></div>
                            <div className="text-center flex-1">
                                <h2 className="text-2xl font-bold text-slate-800 mb-2 flex items-center justify-center gap-2">
                                    <FolderOpen className="w-7 h-7 text-indigo-600" />
                                    ملف المقرر الإلكتروني
                                </h2>
                                <p className="text-slate-500">إنشاء وإدارة ملفات المقرر على Google Drive</p>
                            </div>
                            <div className="w-56 flex justify-end">
                                <button
                                    onClick={handleDownloadCourseZip}
                                    disabled={courseFileLoading}
                                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-lg text-sm font-bold shadow-sm transition-colors flex items-center gap-2"
                                    title="تحميل ملف المقرر كاملاً كملف مضغوط"
                                >
                                    <Download className="w-4 h-4" />
                                    تحميل ملف المقرر (ZIP)
                                </button>
                            </div>
                        </div>

                        {/* Google Drive Connection Status */}
                        <div className="max-w-2xl mx-auto mb-6">
                            <div className={`p-4 rounded-xl border-2 ${courseFileDriveConnected ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${courseFileDriveConnected ? 'bg-green-100' : 'bg-slate-200'}`}>
                                            <svg className="w-6 h-6" viewBox="0 0 87.3 78" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H1.5c0 1.55.4 3.1 1.2 4.5l3.9 9.35z" fill="#0066da" />
                                                <path d="M43.65 25.05L29.9 1.25c-1.35.8-2.5 1.9-3.3 3.3l-25.1 43.5c-.8 1.4-1.2 2.95-1.2 4.5h27.45l15.9-27.5z" fill="#00ac47" />
                                                <path d="M73.55 14.05c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 15.9 27.5h27.45c0-1.55-.4-3.1-1.2-4.5L73.55 14.05z" fill="#ea4335" />
                                                <path d="M43.65 25.05L57.4 1.25c-1.35-.8-2.9-1.25-4.5-1.25H34.25c-1.6 0-3.15.45-4.5 1.25l13.9 23.8z" fill="#00832d" />
                                                <path d="M59.8 53H27.5l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2L59.8 53z" fill="#2684fc" />
                                                <path d="M73.4 26.5l-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25.05l15.9 27.5h26.95L73.4 26.5z" fill="#ffba00" />
                                            </svg>
                                        </div>
                                        <div>
                                            <h4 className={`font-bold ${courseFileDriveConnected ? 'text-green-700' : 'text-slate-700'}`}>
                                                {courseFileDriveConnected ? 'متصل بـ Google Drive' : 'غير متصل'}
                                            </h4>
                                            <p className="text-sm text-slate-500">
                                                {courseFileDriveConnected ? 'يمكنك الآن إنشاء ملف المقرر' : 'قم بالاتصال لإنشاء ملف المقرر'}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleConnectGoogleDrive}
                                        disabled={courseFileLoading}
                                        className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${courseFileDriveConnected
                                            ? 'bg-red-100 text-red-600 hover:bg-red-200'
                                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                            }`}
                                    >
                                        {courseFileLoading ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : courseFileDriveConnected ? (
                                            <>
                                                <XCircle className="w-4 h-4" />
                                                قطع الاتصال
                                            </>
                                        ) : (
                                            <>
                                                <Link className="w-4 h-4" />
                                                اتصال
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Create Course File Button */}
                        {courseFileDriveConnected && !courseFileData && !currentCourseFolder && (
                            <div className="max-w-2xl mx-auto mb-6">
                                <button
                                    onClick={handleCreateCourseFile}
                                    disabled={courseFileLoading}
                                    className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-bold text-lg hover:from-indigo-700 hover:to-purple-700 transition-all flex items-center justify-center gap-3 shadow-lg"
                                >
                                    {courseFileLoading ? (
                                        <>
                                            <Loader2 className="w-6 h-6 animate-spin" />
                                            جاري إنشاء الفولدرات...
                                        </>
                                    ) : (
                                        <>
                                            <FolderPlus className="w-6 h-6" />
                                            إنشاء ملف المقرر ({selectedCourse?.code})
                                        </>
                                    )}
                                </button>
                                <p className="text-center text-sm text-slate-500 mt-2">
                                    سيتم إنشاء 17 فولدر تلقائياً على Google Drive الخاص بك
                                </p>
                            </div>
                        )}

                        {/* File Manager View - Show even without connection if we have saved data */}
                        {(courseFileData || currentCourseFolder) && (
                            <div className="max-w-4xl mx-auto">
                                {/* Share with Coordinator Section */}
                                {courseFileData && !currentCourseFolder && (
                                    <div className="mb-6 bg-white p-4 rounded-xl border border-indigo-100 shadow-sm">
                                        <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                            <Share2 className="w-4 h-4 text-indigo-600" />
                                            مشاركة الملف مع منسق الأرشيف الإلكتروني
                                        </h3>

                                        {/* Success Animation */}
                                        {shareSuccess && (
                                            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3 animate-pulse">
                                                <CheckCircle className="w-5 h-5 text-green-600" />
                                                <span className="text-green-700 font-medium">تمت المشاركة بنجاح! ✓</span>
                                            </div>
                                        )}

                                        {/* Locked State - Email is set and confirmed */}
                                        {isCoordinatorEmailLocked ? (
                                            <div className="space-y-3">
                                                <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                                                    <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                                                    <div className="flex-1">
                                                        <p className="text-sm font-medium text-slate-800">البريد الإلكتروني المثبت:</p>
                                                        <p className="text-sm text-green-700 font-mono" dir="ltr">{coordinatorEmail}</p>
                                                    </div>
                                                    <button
                                                        onClick={handleDeleteCoordinatorEmail}
                                                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                        title="حذف البريد الإلكتروني"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                <button
                                                    onClick={handleShareCourseFile}
                                                    disabled={courseFileLoading}
                                                    className="w-full px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
                                                >
                                                    {courseFileLoading ? (
                                                        <Loader2 className="w-5 h-5 animate-spin" />
                                                    ) : (
                                                        <Send className="w-5 h-5" />
                                                    )}
                                                    إرسال دعوة مشاركة
                                                </button>
                                            </div>
                                        ) : (
                                            /* Unlocked State - Need to enter and confirm email */
                                            <div className="space-y-3">
                                                <div className="flex gap-2">
                                                    <input
                                                        type="email"
                                                        value={pendingCoordinatorEmail}
                                                        onChange={(e) => setPendingCoordinatorEmail(e.target.value)}
                                                        placeholder="أدخل البريد الإلكتروني للمنسق (example@university.edu)"
                                                        className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-shadow"
                                                        dir="ltr"
                                                    />
                                                    <button
                                                        onClick={handleSaveCoordinatorEmail}
                                                        disabled={!pendingCoordinatorEmail.trim()}
                                                        className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm flex items-center gap-2 transition-colors shadow-sm"
                                                    >
                                                        <CheckCircle className="w-4 h-4" />
                                                        تثبيت
                                                    </button>
                                                </div>
                                                <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg">
                                                    ⚠️ بعد التثبيت، لن تتمكن من تعديل البريد الإلكتروني (يمكنك حذفه فقط)
                                                </p>
                                            </div>
                                        )}

                                        <p className="text-xs text-slate-500 mt-3 border-t border-slate-100 pt-3">
                                            سيتم إرسال دعوة مشاركة على Google Drive لهذا البريد الإلكتروني.
                                        </p>
                                    </div>
                                )}

                                {/* Create Course File Structure Button - Only show if no course file exists */}
                                {courseFileDriveConnected && !currentCourseFolder && !courseFileData && (
                                    <div className="mb-6 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-xl border border-emerald-200 shadow-sm">
                                        <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                            <Folder className="w-4 h-4 text-emerald-600" />
                                            إنشاء ملف المقرر على Google Drive
                                        </h3>
                                        <p className="text-sm text-slate-600 mb-4">
                                            إنشاء فولدر المقرر الرئيسي والـ 17 فولدر الفرعية على Google Drive
                                        </p>
                                        <button
                                            onClick={() => {
                                                // Clear localStorage first to force fresh creation
                                                if (selectedCourse?.id) {
                                                    localStorage.removeItem(`courseFile_${selectedCourse.id}`);
                                                    setCourseFileData(null);
                                                }
                                                handleCreateCourseFile();
                                            }}
                                            disabled={courseFileLoading}
                                            className="w-full px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-lg hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-md"
                                        >
                                            {courseFileLoading ? (
                                                <>
                                                    <Loader2 className="w-5 h-5 animate-spin" />
                                                    جاري الإنشاء...
                                                </>
                                            ) : (
                                                <>
                                                    <Plus className="w-5 h-5" />
                                                    إنشاء ملف المقرر
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}


                                {/* Breadcrumb Navigation */}
                                <div className="mb-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <button
                                            onClick={() => {
                                                setCurrentCourseFolder(null);
                                                setFolderStack([]);
                                                setFolderContents([]);
                                            }}
                                            className="text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
                                        >
                                            <FolderOpen className="w-4 h-4" />
                                            {courseFileData?.mainFolder?.name || 'ملف المقرر'}
                                        </button>
                                        {folderStack.map((folder, idx) => (
                                            <span key={idx} className="flex items-center gap-2">
                                                <ChevronRight className="w-4 h-4 text-slate-400" />
                                                <button
                                                    onClick={async () => {
                                                        const newStack = folderStack.slice(0, idx);
                                                        setFolderStack(newStack);
                                                        setCurrentCourseFolder(folder);
                                                        await fetchFolderContents(folder.id);
                                                    }}
                                                    className="text-indigo-600 hover:text-indigo-700 font-medium"
                                                >
                                                    {folder?.name || 'فولدر'}
                                                </button>
                                            </span>
                                        ))}
                                        {currentCourseFolder && (
                                            <span className="flex items-center gap-2">
                                                <ChevronRight className="w-4 h-4 text-slate-400" />
                                                <span className="text-slate-700 font-medium">{currentCourseFolder.name}</span>
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Toolbar */}
                                <div className="mb-4 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={handleRefreshCourseFile}
                                            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-2 text-slate-700"
                                            title="تحديث البيانات من Google Drive"
                                        >
                                            <RefreshCw className={`w-4 h-4 ${courseFileLoading ? 'animate-spin' : ''}`} />
                                            تحديث
                                        </button>

                                        {(currentCourseFolder || folderStack.length > 0) && (
                                            <button
                                                onClick={handleGoBack}
                                                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-2 text-slate-700"
                                            >
                                                <ArrowLeft className="w-4 h-4" />
                                                رجوع
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                if (!courseFileDriveConnected) {
                                                    setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive أولاً' });
                                                    return;
                                                }
                                                setNewFolderModalOpen(true);
                                            }}
                                            className={`px-3 py-2 rounded-lg flex items-center gap-2 ${courseFileDriveConnected ? 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700' : 'bg-slate-100 text-slate-400'}`}
                                        >
                                            <FolderPlus className="w-4 h-4" />
                                            فولدر جديد
                                        </button>
                                        <button
                                            onClick={() => {
                                                if (!courseFileDriveConnected) {
                                                    setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive أولاً' });
                                                    return;
                                                }
                                                setUploadFolderTarget(currentCourseFolder || courseFileData?.mainFolder);
                                                fileInputRef.current?.click();
                                            }}
                                            className={`px-3 py-2 rounded-lg flex items-center gap-2 ${courseFileDriveConnected ? 'bg-green-100 hover:bg-green-200 text-green-700' : 'bg-slate-100 text-slate-400'}`}
                                        >
                                            <Upload className="w-4 h-4" />
                                            رفع ملف
                                        </button>
                                    </div>
                                </div>

                                {/* Loading State */}
                                {courseFileLoading && (
                                    <div className="text-center py-8">
                                        <Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-2" />
                                        <p className="text-slate-500">جاري التحميل...</p>
                                    </div>
                                )}

                                {/* Folders/Files Grid */}
                                {!courseFileLoading && !currentCourseFolder && courseFileData?.subfolders && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {courseFileData.subfolders.map((folder, index) => {
                                            const isCompleted = completedFolders.includes(folder.id);
                                            return (
                                                <div key={folder.id} className={`p-3 rounded-lg border transition-all group relative ${isCompleted ? 'bg-green-50 border-green-300 shadow-sm' : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md'}`}>

                                                    {editingFolderId === folder.id ? (
                                                        <div className="flex items-center gap-2">
                                                            <input
                                                                type="text"
                                                                value={editingFolderName}
                                                                onChange={(e) => setEditingFolderName(e.target.value)}
                                                                className="flex-1 px-2 py-1 border border-indigo-300 rounded focus:ring-2 focus:ring-indigo-500 text-xs"
                                                                autoFocus
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') handleRenameFolder(folder.id);
                                                                    if (e.key === 'Escape') setEditingFolderId(null);
                                                                }}
                                                            />
                                                            <button onClick={() => handleRenameFolder(folder.id)} className="p-1 text-green-600 hover:bg-green-50 rounded">
                                                                <CheckCircle className="w-4 h-4" />
                                                            </button>
                                                            <button onClick={() => setEditingFolderId(null)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                                                                <XCircle className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center justify-between gap-2">
                                                            <button
                                                                onClick={() => handleEnterFolder(folder)}
                                                                className="flex items-center gap-2 flex-1 text-left min-w-0"
                                                            >
                                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${isCompleted ? 'bg-green-200' : 'bg-amber-100'}`}>
                                                                    {isCompleted ? (
                                                                        <CheckCircle className="w-5 h-5 text-green-600" />
                                                                    ) : (
                                                                        <Folder className="w-5 h-5 text-amber-600" />
                                                                    )}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className={`font-semibold truncate text-xs transition-colors ${isCompleted ? 'text-green-800' : 'text-slate-700'}`}>
                                                                        {folder.name.replace(/^\d+\.\s*\w+\s*/, '')}
                                                                    </p>
                                                                </div>
                                                            </button>

                                                            <div className="flex items-center gap-1">
                                                                {/* Edit Button - Visible on hover or if editing */}
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setEditingFolderId(folder.id);
                                                                        setEditingFolderName(folder.name);
                                                                    }}
                                                                    className={`p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity ${isCompleted ? 'text-green-600 hover:bg-green-100' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'}`}
                                                                    title="تعديل الاسم"
                                                                >
                                                                    <Edit2 className="w-3.5 h-3.5" />
                                                                </button>

                                                                {/* Checkbox */}
                                                                <div
                                                                    className="flex items-center justify-center p-1 rounded hover:bg-black/5 cursor-pointer"
                                                                    onClick={(e) => toggleFolderCompletion(folder.id, e)}
                                                                    title={isCompleted ? "تحديد كـ غير مكتمل" : "تحديد كـ مكتمل"}
                                                                >
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isCompleted}
                                                                        readOnly // Controlled by parent div click
                                                                        style={{ accentColor: '#16a34a' }}
                                                                        className="w-3.5 h-3.5 rounded cursor-pointer pointer-events-none"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Folder Contents (when inside a folder) */}
                                {!courseFileLoading && currentCourseFolder && (
                                    <div className="space-y-2">
                                        {folderContents.length === 0 ? (
                                            <div
                                                className="text-center py-12 bg-slate-50 rounded-lg border-2 border-dashed border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer"
                                                onDragOver={(e) => {
                                                    e.preventDefault();
                                                    e.currentTarget.classList.add('border-indigo-500', 'bg-indigo-50');
                                                }}
                                                onDragLeave={(e) => {
                                                    e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50');
                                                }}
                                                onDrop={async (e) => {
                                                    e.preventDefault();
                                                    e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50');

                                                    if (!courseFileDriveConnected || !googleDriveRef.current) {
                                                        setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive أولاً' });
                                                        return;
                                                    }

                                                    const files = Array.from(e.dataTransfer.files);
                                                    if (files.length === 0) return;

                                                    const parentId = currentCourseFolder?.id || courseFileData?.mainFolder?.id;
                                                    if (!parentId) {
                                                        console.error('Drop failed: No parentId. currentCourseFolder:', currentCourseFolder, 'courseFileData:', courseFileData);
                                                        setNotification({ type: 'error', message: 'لم يتم تحديد الفولدر الهدف. حاول الدخول للفولدر من جديد.' });
                                                        return;
                                                    }

                                                    setCourseFileLoading(true);
                                                    try {
                                                        for (const file of files) {
                                                            await googleDriveRef.current.uploadFile(file, parentId);
                                                        }
                                                        setNotification({ type: 'success', message: `تم رفع ${files.length} ملف بنجاح!` });
                                                        await fetchFolderContents(parentId);
                                                    } catch (error) {
                                                        console.error('Error uploading files:', error);
                                                        setNotification({ type: 'error', message: 'فشل رفع الملفات' });
                                                    } finally {
                                                        setCourseFileLoading(false);
                                                    }
                                                }}
                                                onClick={() => {
                                                    if (!courseFileDriveConnected) {
                                                        setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive أولاً' });
                                                        return;
                                                    }
                                                    setUploadFolderTarget(currentCourseFolder || courseFileData?.mainFolder);
                                                    fileInputRef.current?.click();
                                                }}
                                            >
                                                <Upload className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                                <p className="text-slate-500 font-medium">الفولدر فارغ</p>
                                                <p className="text-sm text-slate-400 mt-1">اسحب وأفلت الملفات هنا أو اضغط للرفع</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                                {folderContents.map((item) => {
                                                    const isFolder = item.mimeType === 'application/vnd.google-apps.folder';
                                                    return (
                                                        <div key={item.id} className="p-4 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all group overflow-hidden">
                                                            {editingFolderId === item.id ? (
                                                                <div className="flex items-center gap-2">
                                                                    <input
                                                                        type="text"
                                                                        value={editingFolderName}
                                                                        onChange={(e) => setEditingFolderName(e.target.value)}
                                                                        className="flex-1 px-2 py-1 border border-indigo-300 rounded focus:ring-2 focus:ring-indigo-500 text-sm"
                                                                        autoFocus
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter') handleRenameFolder(item.id);
                                                                            if (e.key === 'Escape') setEditingFolderId(null);
                                                                        }}
                                                                    />
                                                                    <button onClick={() => handleRenameFolder(item.id)} className="p-1 text-green-600 hover:bg-green-50 rounded">
                                                                        <CheckCircle className="w-5 h-5" />
                                                                    </button>
                                                                    <button onClick={() => setEditingFolderId(null)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                                                                        <XCircle className="w-5 h-5" />
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <div className="flex items-center justify-between gap-2 overflow-hidden">
                                                                    <div
                                                                        onClick={() => isFolder ? handleEnterFolder(item) : window.open(item.webViewLink, '_blank')}
                                                                        className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                                                                    >
                                                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isFolder ? 'bg-amber-100' : 'bg-blue-100'}`}>
                                                                            {isFolder ? (
                                                                                <Folder className="w-5 h-5 text-amber-600" />
                                                                            ) : (
                                                                                <File className="w-5 h-5 text-blue-600" />
                                                                            )}
                                                                        </div>
                                                                        <div className="min-w-0 flex-1">
                                                                            <p className="font-semibold text-slate-700 truncate text-xs">{item.name}</p>
                                                                            <p className="text-[10px] text-slate-400">
                                                                                {isFolder ? '' : (item.size ? `${(item.size / 1024).toFixed(1)} KB` : 'ملف')}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                        <button
                                                                            onClick={() => {
                                                                                setEditingFolderId(item.id);
                                                                                setEditingFolderName(item.name);
                                                                            }}
                                                                            className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded"
                                                                            title="تعديل الاسم"
                                                                        >
                                                                            <Edit2 className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleDeleteFile(item.id, isFolder)}
                                                                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                                                                            title="حذف"
                                                                        >
                                                                            <Trash2 className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        {!isFolder && (
                                                                            <a
                                                                                href={item.webViewLink}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="p-1 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded"
                                                                                title="فتح"
                                                                            >
                                                                                <Eye className="w-3.5 h-3.5" />
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Always show drag & drop zone below files */}
                                        {folderContents.length > 0 && (
                                            <div
                                                className="mt-4 text-center py-6 bg-slate-50 rounded-lg border-2 border-dashed border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer"
                                                onDragOver={(e) => {
                                                    e.preventDefault();
                                                    e.currentTarget.classList.add('border-indigo-500', 'bg-indigo-50');
                                                }}
                                                onDragLeave={(e) => {
                                                    e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50');
                                                }}
                                                onDrop={async (e) => {
                                                    e.preventDefault();
                                                    e.currentTarget.classList.remove('border-indigo-500', 'bg-indigo-50');

                                                    if (!courseFileDriveConnected || !googleDriveRef.current) {
                                                        setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive أولاً' });
                                                        return;
                                                    }

                                                    const files = Array.from(e.dataTransfer.files);
                                                    if (files.length === 0) return;

                                                    const parentId = currentCourseFolder?.id || courseFileData?.mainFolder?.id;
                                                    if (!parentId) {
                                                        console.error('Drop failed: No parentId. currentCourseFolder:', currentCourseFolder, 'courseFileData:', courseFileData);
                                                        setNotification({ type: 'error', message: 'لم يتم تحديد الفولدر الهدف. حاول الدخول للفولدر من جديد.' });
                                                        return;
                                                    }

                                                    setCourseFileLoading(true);
                                                    try {
                                                        for (const file of files) {
                                                            await googleDriveRef.current.uploadFile(file, parentId);
                                                        }
                                                        setNotification({ type: 'success', message: `تم رفع ${files.length} ملف بنجاح!` });
                                                        await fetchFolderContents(parentId);
                                                    } catch (error) {
                                                        console.error('Error uploading files:', error);
                                                        setNotification({ type: 'error', message: 'فشل رفع الملفات' });
                                                    } finally {
                                                        setCourseFileLoading(false);
                                                    }
                                                }}
                                                onClick={() => {
                                                    if (!courseFileDriveConnected) {
                                                        setNotification({ type: 'warning', message: 'يجب الاتصال بـ Google Drive أولاً' });
                                                        return;
                                                    }
                                                    setUploadFolderTarget(currentCourseFolder || courseFileData?.mainFolder);
                                                    fileInputRef.current?.click();
                                                }}
                                            >
                                                <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                                                <p className="text-sm text-slate-500">اسحب وأفلت ملفات إضافية هنا أو اضغط للرفع</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* No Connection Message */}
                        {!courseFileDriveConnected && (
                            <div className="max-w-md mx-auto text-center py-8">
                                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Cloud className="w-10 h-10 text-slate-400" />
                                </div>
                                <h3 className="text-lg font-bold text-slate-700 mb-2">اتصل بـ Google Drive</h3>
                                <p className="text-slate-500 mb-4">
                                    قم بالاتصال بحساب Google الخاص بك لإنشاء وإدارة ملفات المقرر
                                </p>
                            </div>
                        )}

                        {/* New Folder Modal */}
                        {newFolderModalOpen && (
                            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                                <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
                                    <h3 className="text-lg font-bold text-slate-800 mb-4">إنشاء فولدر جديد</h3>
                                    <input
                                        type="text"
                                        value={newFolderName}
                                        onChange={(e) => setNewFolderName(e.target.value)}
                                        placeholder="اسم الفولدر"
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 mb-4"
                                        autoFocus
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleCreateNewFolder();
                                        }}
                                    />
                                    <div className="flex gap-3 justify-end">
                                        <button
                                            onClick={() => {
                                                setNewFolderModalOpen(false);
                                                setNewFolderName('');
                                            }}
                                            className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                                        >
                                            إلغاء
                                        </button>
                                        <button
                                            onClick={handleCreateNewFolder}
                                            disabled={!newFolderName.trim() || courseFileLoading}
                                            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center gap-2"
                                        >
                                            {courseFileLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                                            إنشاء
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )
                }
            </div >
        );
    };

    const renderQrTab = () => {

        const executeQrGeneration = async () => {
            // Generate a short random ID (6 characters)
            const generateShortId = () => {
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
                let id = '';
                for (let i = 0; i < 6; i++) {
                    id += chars.charAt(Math.floor(Math.random() * chars.length));
                }
                return id;
            };

            const shortId = generateShortId();

            // Create the data object with all necessary information
            let currentTime = Date.now();
            // Use local time (PocketBase doesn't have server time RPC)

            const linkData = {
                courseId: selectedCourse.id,
                courseName: selectedCourse.name,
                type: qrConfig.type,
                week: qrConfig.week,
                date: qrConfig.date,
                createdAt: currentTime,
                expiryTime: currentTime + (qrConfig.hours * 60 * 60 * 1000) + (qrConfig.minutes * 60 * 1000)
            };

            // Store the data in localStorage with the short ID
            const attendanceLinks = JSON.parse(localStorage.getItem('attendanceLinks') || '{ }');
            attendanceLinks[shortId] = linkData;
            localStorage.setItem('attendanceLinks', JSON.stringify(attendanceLinks));

            // Initialize active IDs ref
            activeIdsRef.current = [shortId];

            // Create the short link
            const link = `${window.location.origin}/cam?id=${shortId}`;
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(link)}`;
            setGeneratedQr({ link, qrUrl, shortId });

            // Generate random 4-digit PIN
            const randomPin = Math.floor(1000 + Math.random() * 9000).toString();

            // Save PIN to database
            try {
                // Try to find existing session pin for this course
                let existingPin = null;
                try {
                    existingPin = await pb.collection('session_pins').getFirstListItem(
                        `course_id = "${selectedCourse.id}"`
                    );
                } catch (e) { /* not found */ }

                if (existingPin) {
                    await pb.collection('session_pins').update(existingPin.id, { pin: randomPin });
                } else {
                    await pb.collection('session_pins').create({
                        course_id: selectedCourse.id,
                        pin: randomPin
                    });
                }
            } catch (pinError) {
                console.error('Error saving session PIN:', pinError);
                setNotification({ type: 'error', message: 'فشل حفظ رمز الأمان. جرب مرة أخرى.' });
                return;
            }

            setSessionPin(randomPin);
            console.log('✅ Generated session PIN:', randomPin);

            // Initialize Timer
            const durationMs = (qrConfig.hours * 60 * 60 * 1000) + (qrConfig.minutes * 60 * 1000);
            setTimeLeft(durationMs);

            setIsQrConfirmationModalOpen(false); // Close modal
        };

        const handleGenerateQr = () => {
            executeQrGeneration(); // Generate PIN directly without confirmation
        };

        const renderQrConfirmationModal = () => {
            if (!isQrConfirmationModalOpen) return null;

            const typeNames = { lecture: 'محاضرة', section: 'سكشن', lab: 'معمل' };
            const typeName = typeNames[qrConfig.type] || qrConfig.type;

            return (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-300">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform scale-100 animate-[scaleIn_0.2s_ease-out] border border-slate-100">
                        {/* Header with Icon */}
                        <div className="bg-indigo-50 p-8 flex flex-col items-center justify-center border-b border-indigo-100">
                            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
                                <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center animate-pulse">
                                    <QrCode className="w-8 h-8 text-indigo-600" />
                                </div>
                            </div>
                            <h3 className="text-2xl font-bold text-slate-800 text-center">
                                تأكيد إنشاء الجلسة
                            </h3>
                        </div>

                        {/* Content */}
                        <div className="p-8 text-center">
                            <p className="text-slate-600 text-lg mb-2">
                                هل أنت متأكد من إنشاء رمز QR للتحضير؟
                            </p>
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mt-4 flex flex-col gap-2">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-slate-500">نوع الجلسة:</span>
                                    <span className="font-bold text-indigo-700">{typeName}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-slate-500">رقم الجلسة:</span>
                                    <span className="font-bold text-indigo-700">{qrConfig.week}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-slate-500">مدة الصلاحية:</span>
                                    <span className="font-bold text-indigo-700" dir="ltr">{qrConfig.hours}h {qrConfig.minutes}m</span>
                                </div>
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
                            <button
                                onClick={executeQrGeneration}
                                className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 active:bg-indigo-800 transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
                            >
                                <span>تأكيد وإنشاء</span>
                                <CheckCircle className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => setIsQrConfirmationModalOpen(false)}
                                className="flex-1 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-bold hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            );
        };

        const formatTime = (ms) => {
            if (!ms) return '00:00:00';
            const totalSeconds = Math.floor(ms / 1000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        };

        return (
            <div className="space-y-6 animate-[fadeIn_0.3s_ease-out]">

                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center">
                            <Lock className="w-6 h-6 text-indigo-600" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-slate-800">إنشاء PIN للحضور</h3>
                            <p className="text-slate-500 text-sm">قم بتوليد رمز أمان (PIN) للجلسة ليتمكن الطلاب من تسجيل الحضور عبر الرابط.</p>
                        </div>
                    </div>

                    {/* Simple PIN Generation Cards */}
                    {!generatedQr ? (
                        <div className="space-y-6">
                            {/* Session Type Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {/* Lecture Card */}
                                <div className="bg-white rounded-xl border border-slate-200 p-6 hover:shadow-lg transition-shadow">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="w-14 h-14 bg-indigo-100 rounded-xl flex items-center justify-center">
                                            <BookOpen className="w-7 h-7 text-indigo-600" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-lg text-slate-800">المحاضرة</h4>
                                            <p className="text-sm text-slate-500">Lecture</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => { setQrConfig(c => ({ ...c, type: 'lecture' })); handleGenerateQr(); }}
                                        className="w-full py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-bold flex items-center justify-center gap-2 mb-3"
                                    >
                                        <Lock className="w-4 h-4" />
                                        توليد PIN
                                    </button>
                                    <div className="bg-indigo-50 rounded-lg p-2 border border-indigo-100">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-xs font-medium text-indigo-700">الرابط الذكي:</span>
                                            <button
                                                onClick={() => {
                                                    navigator.clipboard.writeText(`${window.location.origin}/${selectedCourse.code}/lecture`);
                                                    setCopiedLink('lecture');
                                                    setTimeout(() => setCopiedLink(null), 2000);
                                                }}
                                                className={`text-xs flex items-center gap-1 transition-colors ${copiedLink === 'lecture' ? 'text-green-600 font-bold' : 'text-indigo-600 hover:text-indigo-800'}`}
                                            >
                                                {copiedLink === 'lecture' ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                {copiedLink === 'lecture' ? 'تم النسخ ✓' : 'نسخ'}
                                            </button>
                                        </div>
                                        <code className="block text-xs text-slate-600 font-mono break-all" dir="ltr">
                                            {window.location.host}/{selectedCourse?.code}/lecture
                                        </code>
                                    </div>
                                </div>

                                {/* Section Card */}
                                {(selectedCourse?.structure === 'lecture_section' || selectedCourse?.structure === 'lecture_section_lab') && (
                                    <div className="bg-white rounded-xl border border-slate-200 p-6 hover:shadow-lg transition-shadow">
                                        <div className="flex items-center gap-3 mb-4">
                                            <div className="w-14 h-14 bg-emerald-100 rounded-xl flex items-center justify-center">
                                                <Users className="w-7 h-7 text-emerald-600" />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-lg text-slate-800">السكشن</h4>
                                                <p className="text-sm text-slate-500">Section</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => { setQrConfig(c => ({ ...c, type: 'section' })); handleGenerateQr(); }}
                                            className="w-full py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-bold flex items-center justify-center gap-2 mb-3"
                                        >
                                            <Lock className="w-4 h-4" />
                                            توليد PIN
                                        </button>
                                        <div className="bg-emerald-50 rounded-lg p-2 border border-emerald-100">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-xs font-medium text-emerald-700">الرابط الذكي:</span>
                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(`${window.location.origin}/${selectedCourse.code}/section`);
                                                        setCopiedLink('section');
                                                        setTimeout(() => setCopiedLink(null), 2000);
                                                    }}
                                                    className={`text-xs flex items-center gap-1 transition-colors ${copiedLink === 'section' ? 'text-green-600 font-bold' : 'text-emerald-600 hover:text-emerald-800'}`}
                                                >
                                                    {copiedLink === 'section' ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                    {copiedLink === 'section' ? 'تم النسخ ✓' : 'نسخ'}
                                                </button>
                                            </div>
                                            <code className="block text-xs text-slate-600 font-mono break-all" dir="ltr">
                                                {window.location.host}/{selectedCourse?.code}/section
                                            </code>
                                        </div>
                                    </div>
                                )}

                                {/* Lab Card */}
                                {(selectedCourse?.structure === 'lecture_lab' || selectedCourse?.structure === 'lecture_section_lab') && (
                                    <div className="bg-white rounded-xl border border-slate-200 p-6 hover:shadow-lg transition-shadow">
                                        <div className="flex items-center gap-3 mb-4">
                                            <div className="w-14 h-14 bg-orange-100 rounded-xl flex items-center justify-center">
                                                <Monitor className="w-7 h-7 text-orange-600" />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-lg text-slate-800">المعمل</h4>
                                                <p className="text-sm text-slate-500">Lab</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => { setQrConfig(c => ({ ...c, type: 'lab' })); handleGenerateQr(); }}
                                            className="w-full py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-bold flex items-center justify-center gap-2 mb-3"
                                        >
                                            <Lock className="w-4 h-4" />
                                            توليد PIN
                                        </button>
                                        <div className="bg-orange-50 rounded-lg p-2 border border-orange-100">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-xs font-medium text-orange-700">الرابط الذكي:</span>
                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(`${window.location.origin}/${selectedCourse.code}/lab`);
                                                        setCopiedLink('lab');
                                                        setTimeout(() => setCopiedLink(null), 2000);
                                                    }}
                                                    className={`text-xs flex items-center gap-1 transition-colors ${copiedLink === 'lab' ? 'text-green-600 font-bold' : 'text-orange-600 hover:text-orange-800'}`}
                                                >
                                                    {copiedLink === 'lab' ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                    {copiedLink === 'lab' ? 'تم النسخ ✓' : 'نسخ'}
                                                </button>
                                            </div>
                                            <code className="block text-xs text-slate-600 font-mono break-all" dir="ltr">
                                                {window.location.host}/{selectedCourse?.code}/lab
                                            </code>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        /* PIN Generated View - Premium Design */
                        <div className="space-y-6 animate-[fadeIn_0.5s_ease-out]">
                            {/* Success Card with PIN */}
                            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-500 via-green-500 to-teal-600 rounded-2xl p-8 text-center shadow-2xl">
                                {/* Background decorations */}
                                <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl"></div>
                                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2 blur-xl"></div>

                                <div className="relative z-10">
                                    {/* Success Icon */}
                                    <div className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg animate-[bounce_1s_ease-in-out]">
                                        <CheckCircle className="w-10 h-10 text-white" />
                                    </div>

                                    <h3 className="text-2xl font-bold text-white mb-2">
                                        تم توليد رمز الأمان بنجاح! 🎉
                                    </h3>

                                    {/* Session Type Badge */}
                                    <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full mb-6">
                                        {qrConfig.type === 'lecture' ? <BookOpen className="w-4 h-4 text-white" /> :
                                            qrConfig.type === 'section' ? <Users className="w-4 h-4 text-white" /> :
                                                <Monitor className="w-4 h-4 text-white" />}
                                        <span className="text-white font-medium">
                                            {qrConfig.type === 'lecture' ? 'المحاضرة' : qrConfig.type === 'section' ? 'السكشن' : 'المعمل'}
                                        </span>
                                    </div>

                                    {/* PIN Display - Individual Digits with Copy Button */}
                                    <div className="flex items-center justify-center gap-4 mb-6">
                                        <div className="flex items-center gap-3" dir="ltr">
                                            {sessionPin?.split('').map((digit, index) => (
                                                <div
                                                    key={index}
                                                    className="w-16 h-20 bg-white rounded-xl flex items-center justify-center shadow-lg transform hover:scale-105 transition-transform"
                                                    style={{ animationDelay: `${index * 0.1}s` }}
                                                >
                                                    <span className="text-4xl font-black text-emerald-600">{digit}</span>
                                                </div>
                                            ))}
                                        </div>
                                        {/* Copy PIN Button */}
                                        <button
                                            onClick={() => {
                                                navigator.clipboard.writeText(sessionPin);
                                                setCopiedLink('pin');
                                                setTimeout(() => setCopiedLink(null), 2000);
                                            }}
                                            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${copiedLink === 'pin'
                                                ? 'bg-white text-emerald-600 shadow-lg'
                                                : 'bg-white/20 text-white hover:bg-white/30'
                                                }`}
                                            title="نسخ الرمز"
                                        >
                                            {copiedLink === 'pin' ? <CheckCircle className="w-6 h-6" /> : <Copy className="w-6 h-6" />}
                                        </button>
                                    </div>

                                    <p className="text-emerald-100 text-sm flex items-center justify-center gap-2">
                                        <Lock className="w-4 h-4" />
                                        هذا الرمز يُستخدم مرة واحدة فقط للدخول
                                    </p>
                                </div>
                            </div>

                            {/* Instructor Link Card */}
                            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-lg">
                                {/* Header */}
                                <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                                            <Link className="w-5 h-5 text-white" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-white">رابط المحاضر</h4>
                                            <p className="text-indigo-200 text-xs">لعرض QR Code للطلاب</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => {
                                            const link = `${window.location.origin}/${selectedCourse.code}/${qrConfig.type}`;
                                            navigator.clipboard.writeText(link);
                                            setCopiedLink('generated');
                                            setTimeout(() => setCopiedLink(null), 2000);
                                        }}
                                        className={`px-4 py-2 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${copiedLink === 'generated'
                                            ? 'bg-green-500 text-white shadow-lg shadow-green-500/30'
                                            : 'bg-white text-indigo-600 hover:bg-indigo-50 shadow-lg'
                                            }`}
                                    >
                                        {copiedLink === 'generated' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                        {copiedLink === 'generated' ? 'تم النسخ ✓' : 'نسخ الرابط'}
                                    </button>
                                </div>

                                {/* Link Display */}
                                <div className="p-6">
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex items-center gap-3" dir="ltr">
                                        <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                            <Monitor className="w-5 h-5 text-indigo-600" />
                                        </div>
                                        <code className="flex-1 text-slate-700 font-mono text-sm break-all">
                                            {window.location.host}/{selectedCourse.code}/{qrConfig.type}
                                        </code>
                                    </div>
                                    <p className="text-slate-500 text-xs mt-3 flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                                        افتح هذا الرابط وأدخل الـ PIN لبدء عرض QR للطلاب
                                    </p>
                                </div>
                            </div>

                            {/* Generate New PIN Button */}
                            <button
                                onClick={() => {
                                    setGeneratedQr(null);
                                    setSessionPin('');
                                    setTimeLeft(null);
                                }}
                                className="w-full py-4 bg-gradient-to-r from-slate-100 to-slate-200 text-slate-700 rounded-xl hover:from-slate-200 hover:to-slate-300 transition-all font-bold flex items-center justify-center gap-3 border border-slate-300 shadow-sm hover:shadow-md"
                            >
                                <RefreshCw className="w-5 h-5" />
                                توليد PIN جديد
                            </button>
                        </div>
                    )}
                </div>
                {renderQrConfirmationModal()}
            </div>
        );
    };

    const renderCreateCourseModal = () => {
        if (!isCreateCourseModalOpen) return null;
        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4 pt-28">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden">
                    <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                        <h2 className="text-lg font-bold text-slate-800">إضافة مقرر جديد</h2>
                        <button onClick={() => setIsCreateCourseModalOpen(false)} className="text-slate-500 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <form onSubmit={(e) => {
                        e.preventDefault();
                        if (!courseCreationFile) {
                            addToast("يرجى رفع ملف الطلاب لإتمام إنشاء المقرر.", "warning");
                            return;
                        }
                        handleCreateCourse(e);
                    }} className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-1">
                            <label className="block text-sm font-medium text-slate-700 mb-1">اسم المقرر</label>
                            <input
                                type="text"
                                value={newCourseData.name}
                                onChange={(e) => setNewCourseData({ ...newCourseData, name: e.target.value })}
                                placeholder="مقدمة في علوم الحاسب"
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                required
                            />
                        </div>
                        <div className="md:col-span-1">
                            <label className="block text-sm font-medium text-slate-700 mb-1">كود المقرر</label>
                            <input
                                type="text"
                                value={newCourseData.code}
                                onChange={(e) => setNewCourseData({ ...newCourseData, code: e.target.value })}
                                placeholder="CS101"
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                required
                            />
                        </div>
                        <div className="md:col-span-1">
                            <label className="block text-sm font-medium text-slate-700 mb-1">القسم</label>
                            <input
                                type="text"
                                value={newCourseData.department}
                                onChange={(e) => setNewCourseData({ ...newCourseData, department: e.target.value })}
                                placeholder="Business Technology"
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                required
                            />
                        </div>

                        <div className="md:col-span-1">
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                                ملف الطلاب <span className="text-red-500">*</span>
                            </label>
                            <div className={`border rounded-lg p-3 bg-slate-50 ${!courseCreationFile ? 'border-slate-300' : 'border-green-500 bg-green-50'}`}>
                                <input
                                    type="file"
                                    accept=".xlsx, .xls"
                                    onChange={(e) => setCourseCreationFile(e.target.files[0])}
                                    className="block w-full text-sm text-slate-500
                                      file:mr-4 file:py-2 file:px-4
                                      file:rounded-full file:border-0
                                      file:text-sm file:font-semibold
                                      file:bg-indigo-50 file:text-indigo-700
                                      hover:file:bg-indigo-100
                                      cursor-pointer
                                    "
                                    required
                                />
                                <div className="mt-2">
                                    <p className="text-[6pt] text-slate-500 mb-2 mr-1">
                                        يجب رفع ملف Excel يحتوي على بيانات الطلاب (الاسم، الرقم الجامعي).
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleDownloadTemplate}
                                        className="bg-green-600 text-white hover:bg-green-700 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1.5 transition-colors shadow-sm ml-auto"
                                    >
                                        <Download className="w-3 h-3" />
                                        تحميل التمبلت
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Email Invitation Section */}


                        <div className="md:col-span-2 flex justify-center mt-4">
                            <button
                                type="submit"
                                disabled={isCreatingCourse}
                                className={`px-12 py-2 rounded-lg transition-colors font-medium flex items-center gap-2 ${isCreatingCourse
                                    ? 'bg-slate-400 cursor-not-allowed'
                                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                    }`}
                            >
                                {isCreatingCourse ? (
                                    <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                        جاري الإنشاء...
                                    </>
                                ) : (
                                    'إضافة المقرر'
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    };

    const renderAddStudentModal = () => {
        if (!isAddStudentModalOpen) return null;

        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
                    <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                        <h2 className="text-lg font-bold text-slate-800">إضافة طالب جديد</h2>
                        <button onClick={() => setIsAddStudentModalOpen(false)} className="text-slate-500 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <form onSubmit={handleAddStudent} className="p-6 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">اسم الطالب</label>
                            <input
                                type="text"
                                value={newStudentData.name}
                                onChange={(e) => setNewStudentData({ ...newStudentData, name: e.target.value })}
                                placeholder="اسم الطالب رباعي"
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">الرقم الجامعي</label>
                            <input
                                type="text"
                                value={newStudentData.university_id}
                                onChange={(e) => setNewStudentData({ ...newStudentData, university_id: e.target.value })}
                                placeholder="2020001"
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <button
                            type="submit"
                            className="w-full py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium mt-4"
                        >
                            إضافة الطالب
                        </button>
                    </form>
                </div>
            </div>
        );
    };

    const renderAddGradeItemModal = () => {
        if (!isAddGradeItemModalOpen) return null;

        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-md animate-[scaleIn_0.2s_ease-out]">
                    <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                        <h2 className="text-lg font-bold text-slate-800">إضافة بند تقييم جديد</h2>
                        <button onClick={() => setIsAddGradeItemModalOpen(false)} className="text-slate-500 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <form onSubmit={handleSaveGradeItem} className="p-6 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">اسم البند</label>
                            <input
                                type="text"
                                value={newGradeItemData.name}
                                onChange={(e) => setNewGradeItemData({ ...newGradeItemData, name: e.target.value })}
                                placeholder="كويز 1"
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                autoFocus
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">الدرجة العظمى</label>
                            <input
                                type="number"
                                value={newGradeItemData.max_score}
                                onChange={(e) => setNewGradeItemData({ ...newGradeItemData, max_score: e.target.value })}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">الفئة</label>
                            <CustomSelect
                                value={newGradeItemData.category}
                                onChange={(value) => setNewGradeItemData({ ...newGradeItemData, category: value })}
                                options={[
                                    { value: "quiz", label: "كويز (Quiz)" },
                                    { value: "assignment", label: "تكليف (Assignment)" },
                                    { value: "midterm", label: "ميدتيرم (Midterm)" },
                                    { value: "final", label: "فاينل (Final)" },
                                    { value: "project", label: "مشروع (Project)" },
                                    { value: "participation", label: "مشاركة (Participation)" },
                                    { value: "bonus", label: "بونص (Bonus)" }
                                ]}
                                placeholder="اختر الفئة"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">نوع الجلسة المرتبط</label>
                            <CustomSelect
                                value={newGradeItemData.session_type}
                                onChange={(value) => setNewGradeItemData({ ...newGradeItemData, session_type: value })}
                                options={[
                                    { value: "lecture", label: "محاضرة" },
                                    ...(selectedCourse?.structure === 'lecture_section' ? [{ value: "section", label: "سكشن" }] : []),
                                    ...(selectedCourse?.structure === 'lecture_lab' ? [{ value: "lab", label: "عملي" }] : [])
                                ]}
                                placeholder="اختر نوع الجلسة"
                            />
                        </div>

                        <button
                            type="submit"
                            className="w-full py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium mt-4"
                        >
                            إضافة
                        </button>
                    </form>
                </div>
            </div>
        );
    };





    const renderEditCourseModal = () => {
        if (!isEditCourseModalOpen || !editingCourse) return null;
        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden">
                    <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                        <h2 className="text-lg font-bold text-slate-800">تعديل المقرر</h2>
                        <button onClick={() => setIsEditCourseModalOpen(false)} className="text-slate-500 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <form onSubmit={handleSaveEditedCourse} className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-1">
                            <label className="block text-sm font-medium text-slate-700 mb-1">اسم المقرر <span className="text-red-500">*</span></label>
                            <input
                                type="text"
                                value={editingCourse.name}
                                onChange={(e) => setEditingCourse({ ...editingCourse, name: e.target.value })}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                required
                            />
                        </div>
                        <div className="md:col-span-1">
                            <label className="block text-sm font-medium text-slate-700 mb-1">كود المقرر <span className="text-red-500">*</span></label>
                            <input
                                type="text"
                                value={editingCourse.code}
                                onChange={(e) => setEditingCourse({ ...editingCourse, code: e.target.value })}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                required
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1">القسم</label>
                            <input
                                type="text"
                                value={editingCourse.department || ''}
                                onChange={(e) => setEditingCourse({ ...editingCourse, department: e.target.value })}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => setIsEditCourseModalOpen(false)}
                                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                            >
                                إلغاء
                            </button>
                            <button
                                type="submit"
                                className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium"
                            >
                                حفظ التعديلات
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    };



    const renderEditGradeItemModal = () => {
        if (!isEditGradeItemModalOpen || !editingGradeItem) return null;

        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-md animate-[scaleIn_0.2s_ease-out]">
                    <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                        <h2 className="text-lg font-bold text-slate-800">تعديل بند التقييم</h2>
                        <button onClick={() => setIsEditGradeItemModalOpen(false)} className="text-slate-500 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <form onSubmit={handleSaveEditedGradeItem} className="p-6 space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">اسم البند</label>
                            <input
                                type="text"
                                value={editingGradeItem.name}
                                onChange={(e) => setEditingGradeItem({ ...editingGradeItem, name: e.target.value })}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                autoFocus
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">الدرجة العظمى</label>
                            <input
                                type="number"
                                value={editingGradeItem.max_score}
                                onChange={(e) => setEditingGradeItem({ ...editingGradeItem, max_score: e.target.value })}
                                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>

                        <button
                            type="submit"
                            className="w-full py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium mt-4"
                        >
                            حفظ التعديلات
                        </button>
                    </form>
                </div>
            </div>
        );
    };


    const renderSearchModal = () => {
        if (!isSearchModalOpen) return null;

        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden">
                    <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                        <h2 className="text-lg font-bold text-slate-800">بحث عن طالب</h2>
                        <button onClick={() => setIsSearchModalOpen(false)} className="text-slate-500 hover:text-slate-700">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="p-6">
                        <form onSubmit={handleSearch} className="flex gap-2 mb-6">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="أدخل اسم الطالب أو الرقم الجامعي"
                                className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                            <button type="submit" className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                                بحث
                            </button>
                        </form>

                        {searchedStudent ? (
                            <div className="space-y-6">
                                <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 font-bold text-xl">
                                            {searchedStudent.name.charAt(0)}
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-lg text-slate-800">{searchedStudent.name}</h3>
                                            <p className="text-slate-500">{searchedStudent.university_id} | {searchedStudent.email}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h4 className="font-bold text-slate-700 border-b pb-2">ملخص الأداء في المقررات</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {enrollments
                                            .filter(e => e.student_id === searchedStudent.id)
                                            .map(enrollment => {
                                                const course = courses.find(c => c.id === enrollment.course_id);
                                                if (!course) return null;

                                                const absencePct = calculateAbsencePercentage(searchedStudent.id, course.id);
                                                const weightedAbsences = getWeightedAbsences(searchedStudent.id);

                                                // Load thresholds
                                                const rawThresholds = course.warningThresholds || course.warning_thresholds || { warning1: 2, warning2: 4, deprivation: 6 };
                                                const thresholds = {
                                                    warning1: parseFloat(rawThresholds.warning1) || 2,
                                                    warning2: parseFloat(rawThresholds.warning2) || 4,
                                                    deprivation: parseFloat(rawThresholds.deprivation) || 6
                                                };

                                                const isDeprived = weightedAbsences >= thresholds.deprivation;
                                                const isSecondWarning = !isDeprived && weightedAbsences >= thresholds.warning2;
                                                const isFirstWarning = !isDeprived && !isSecondWarning && weightedAbsences >= thresholds.warning1;

                                                let statusColor = 'text-green-600';
                                                let warningText = '';
                                                if (isDeprived) { statusColor = 'text-red-700'; warningText = '(محروم)'; }
                                                else if (isSecondWarning) { statusColor = 'text-red-600'; warningText = '(إنذار ثاني)'; }
                                                else if (isFirstWarning) { statusColor = 'text-orange-600'; warningText = '(إنذار أول)'; }

                                                // Calculate grades
                                                const courseItemIds = gradeItems.filter(i => i.course_id === course.id).map(i => i.id);
                                                const studentCourseGrades = studentGrades.filter(
                                                    g => g.student_id === searchedStudent.id && courseItemIds.includes(g.grade_item_id)
                                                );
                                                const totalScore = studentCourseGrades.reduce((sum, g) => sum + g.score, 0);
                                                const maxScore = gradeItems.filter(i => i.course_id === course.id).reduce((sum, i) => sum + i.max_score, 0);

                                                return (
                                                    <div key={course.id} className="border border-slate-200 rounded-lg p-4">
                                                        <div className="flex justify-between items-center mb-2">
                                                            <span className="font-bold text-slate-800">{course.name}</span>
                                                            <span className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-600">{course.code}</span>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-500">الغياب:</span>
                                                                <span className={`font-bold ${statusColor}`}>
                                                                    {absencePct}% {warningText}
                                                                </span>
                                                            </div>
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-500">أعمال السنة:</span>
                                                                <span className="font-bold text-indigo-600">{totalScore} / {maxScore}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                    </div>
                                </div>
                            </div>
                        ) : searchQuery && (
                            <div className="text-center text-slate-500 py-8">
                                لا توجد نتائج للبحث
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const renderExportModal = () => {
        if (!exportModalConfig.isOpen) return null;
        const { type, selectedItems } = exportModalConfig;
        const courseGradeItems = gradeItems.filter(i => i.course_id === selectedCourse.id);

        const toggleItem = (id) => {
            if (selectedItems.includes(id)) {
                setExportModalConfig({ ...exportModalConfig, selectedItems: selectedItems.filter(item => item !== id) });
            } else {
                setExportModalConfig({ ...exportModalConfig, selectedItems: [...selectedItems, id] });
            }
        };

        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                        <h3 className="text-xl font-bold text-slate-800">خيارات التصدير</h3>
                        <button onClick={() => setExportModalConfig({ ...exportModalConfig, isOpen: false })} className="text-slate-400 hover:text-slate-600">
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                    <div className="p-6 max-h-[60vh] overflow-y-auto">
                        <p className="text-sm text-slate-500 mb-4">اختر البنود التي تريد إظهارها في التقرير:</p>
                        <div className="space-y-3">

                            {/* Grades Report Options */}
                            {type === 'grades' && (
                                <>
                                    <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200 opacity-75 cursor-not-allowed">
                                        <input type="checkbox" checked disabled className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500" />
                                        <span className="font-medium text-slate-700">اسم الطالب</span>
                                    </label>
                                    <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200 opacity-75 cursor-not-allowed">
                                        <input type="checkbox" checked disabled className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500" />
                                        <span className="font-medium text-slate-700">الرقم الجامعي</span>
                                    </label>
                                    {courseGradeItems.map(item => (
                                        <label key={item.id} className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg border border-slate-200 cursor-pointer transition-colors">
                                            <input
                                                type="checkbox"
                                                checked={selectedItems.includes(item.id)}
                                                onChange={() => toggleItem(item.id)}
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                            />
                                            <span className="font-medium text-slate-700">{item.name} ({item.max_score})</span>
                                        </label>
                                    ))}
                                    <label className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg border border-slate-200 cursor-pointer transition-colors">
                                        <input
                                            type="checkbox"
                                            checked={selectedItems.includes('total')}
                                            onChange={() => toggleItem('total')}
                                            className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                        />
                                        <span className="font-medium text-slate-700">المجموع الكلي</span>
                                    </label>
                                </>
                            )}

                            {/* Warning Report Options */}
                            {type === 'warning' && (
                                <>
                                    <div className="mb-4 grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">من تاريخ</label>
                                            <input
                                                type="date"
                                                value={exportDates.start}
                                                onChange={(e) => setExportDates({ ...exportDates, start: e.target.value })}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">إلى تاريخ</label>
                                            <input
                                                type="date"
                                                value={exportDates.end}
                                                onChange={(e) => setExportDates({ ...exportDates, end: e.target.value })}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                            />
                                        </div>
                                    </div>



                                    {[
                                        { id: 'name', label: 'اسم الطالب' },
                                        { id: 'university_id', label: 'الرقم الجامعي' },
                                        { id: 'absences', label: 'عدد مرات الغياب' },
                                        { id: 'percentage', label: 'نسبة الغياب' },
                                        { id: 'status', label: 'الحالة' }
                                    ].map(option => (
                                        <label key={option.id} className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg border border-slate-200 cursor-pointer transition-colors">
                                            <input
                                                type="checkbox"
                                                checked={selectedItems.includes(option.id)}
                                                onChange={() => toggleItem(option.id)}
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                            />
                                            <span className="font-medium text-slate-700">{option.label}</span>
                                        </label>
                                    ))}
                                </>
                            )}

                            {/* Single Grade Item Report Options */}
                            {type === 'single_grade_item' && (
                                <>
                                    {[
                                        { id: 'name', label: 'اسم الطالب' },
                                        { id: 'university_id', label: 'الرقم الجامعي' },
                                        { id: 'score', label: 'الدرجة' }
                                    ].map(option => (
                                        <label key={option.id} className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg border border-slate-200 cursor-pointer transition-colors">
                                            <input
                                                type="checkbox"
                                                checked={selectedItems.includes(option.id)}
                                                onChange={() => toggleItem(option.id)}
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                            />
                                            <span className="font-medium text-slate-700">{option.label}</span>
                                        </label>
                                    ))}
                                </>
                            )}

                        </div>

                        {/* Signature Fields */}
                        <div className="mt-6 pt-6 border-t border-slate-200">
                            <p className="text-sm font-medium text-slate-700 mb-3">بيانات التوقيع (اختياري):</p>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-sm text-slate-600 mb-1">اسم أستاذ المقرر</label>
                                    <input
                                        type="text"
                                        value={exportSignatures.instructorName}
                                        onChange={(e) => setExportSignatures({ ...exportSignatures, instructorName: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                        placeholder="د/ ..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm text-slate-600 mb-1">اسم المعيد/المدرس المساعد</label>
                                    <input
                                        type="text"
                                        value={exportSignatures.taName}
                                        onChange={(e) => setExportSignatures({ ...exportSignatures, taName: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                        placeholder="أ/ ..."
                                    />
                                </div>
                            </div>
                        </div>

                    </div>
                    <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
                        <button
                            onClick={
                                type === 'grades' ? executeExportGrades :
                                    type === 'warning' ? executeExportWarning :
                                        executeExportSingleGradeItem
                            }
                            className="flex-1 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-bold flex items-center justify-center gap-2"
                        >
                            <FileText className="w-5 h-5" />
                            تصدير PDF
                        </button>
                        <button
                            onClick={() => setExportModalConfig({ ...exportModalConfig, isOpen: false })}
                            className="px-6 py-2.5 bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                        >
                            إلغاء
                        </button>
                    </div>
                </div>
            </div >
        );
    };
    const [confirmationModal, setConfirmationModal] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

    const renderConfirmationModal = () => {
        if (!confirmationModal.isOpen) return null;

        return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4 animate-[fadeIn_0.2s_ease-out]">
                <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-[scaleIn_0.2s_ease-out]">
                    <div className="p-6 text-center">
                        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <AlertTriangle className="w-8 h-8 text-red-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 mb-2">{confirmationModal.title}</h3>
                        <p className="text-slate-600 mb-6 leading-relaxed">
                            {confirmationModal.message}
                        </p>
                        <div className="flex gap-3 justify-center">
                            <button
                                onClick={() => {
                                    confirmationModal.onConfirm();
                                    setConfirmationModal({ ...confirmationModal, isOpen: false });
                                }}
                                className="bg-red-600 text-white px-6 py-2.5 rounded-lg font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
                            >
                                نعم، إنهاء الجلسة
                            </button>
                            <button
                                onClick={() => setConfirmationModal({ ...confirmationModal, isOpen: false })}
                                className="bg-slate-100 text-slate-700 px-6 py-2.5 rounded-lg font-bold hover:bg-slate-200 transition-colors"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderDeviceDetailsModal = () => {
        if (!viewingDevicesFor) return null;

        const student = students.find(s => s.id === viewingDevicesFor.studentId);
        if (!student) return null;

        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-[scaleIn_0.2s_ease-out]">
                    <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                        <h3 className="font-bold text-lg text-slate-800">الأجهزة المستخدمة - {student.name}</h3>
                        <button onClick={() => setViewingDevicesFor(null)} className="text-slate-400 hover:text-slate-600 transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <div className="p-6 max-h-[60vh] overflow-y-auto">
                        {viewingDevicesFor.devices.length > 0 ? (
                            <div className="space-y-3">
                                {viewingDevicesFor.devices.map((device, index) => (
                                    <div key={index} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 group">
                                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 mt-1">
                                            <Zap className="w-4 h-4" />
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-bold text-slate-800 text-sm">{device.name}</p>
                                                    <p className="text-xs text-slate-500 mt-1" dir="ltr">ID: {device.id}</p>
                                                    {device.ip && (
                                                        <p className="text-xs text-slate-500 mt-0.5" dir="ltr">IP: {device.ip}</p>
                                                    )}
                                                    {device.location && (
                                                        <div className="mt-1">
                                                            {device.location.address ? (
                                                                <p className="text-xs text-slate-600 flex items-start gap-1">
                                                                    <MapPin className="w-3 h-3 flex-shrink-0 mt-0.5 text-indigo-500" />
                                                                    <span className="line-clamp-2" title={device.location.address}>
                                                                        {device.location.address}
                                                                    </span>
                                                                </p>
                                                            ) : (
                                                                <a
                                                                    href={`https://www.google.com/maps?q=${device.location.lat},${device.location.lng}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-xs text-indigo-600 hover:underline flex items-center gap-1"
                                                                >
                                                                    <MapPin className="w-3 h-3" />
                                                                    عرض الموقع
                                                                </a>
                                                            )}
                                                        </div>
                                                    )}
                                                    <p className="text-xs text-slate-400 mt-1">
                                                        {new Date(device.timestamp).toLocaleString('ar-EG')}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => handleDeleteDevice(device.id, viewingDevicesFor.studentId)}
                                                    className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                                    title="حذف الجهاز"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-slate-500">
                                <p>لا توجد بيانات للأجهزة المسجلة لهذا الطالب في هذه الجلسة.</p>
                            </div>
                        )}
                    </div>
                    <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                        <button
                            onClick={() => setViewingDevicesFor(null)}
                            className="px-4 py-2 bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                        >
                            إغلاق
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const renderCancellationModal = () => {
        if (!isCancellationModalOpen) return null;
        return (
            <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-[scaleIn_0.2s_ease-out]">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                        <h3 className="font-bold text-lg text-slate-800">إلغاء المحاضرة</h3>
                        <button onClick={() => setIsCancellationModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <div className="p-6">
                        <label className="block text-sm font-medium text-slate-700 mb-2">سبب الإلغاء</label>
                        <textarea
                            value={cancellationReason}
                            onChange={(e) => setCancellationReason(e.target.value)}
                            placeholder="أجازة رسمية، اعتذار الدكتور..."
                            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none h-32 resize-none"
                            autoFocus
                        />
                        <p className="text-xs text-slate-500 mt-2">
                            سيظهر هذا السبب في تقارير الحضور والغياب لهذا الأسبوع.
                        </p>
                    </div>
                    <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                        <button
                            onClick={() => setIsCancellationModalOpen(false)}
                            className="px-4 py-2 bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                        >
                            تراجع
                        </button>
                        <button
                            onClick={confirmCancellation}
                            disabled={!cancellationReason.trim()}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:bg-red-300 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            <XCircle className="w-4 h-4" />
                            تأكيد الإلغاء
                        </button>
                    </div>
                </div>
            </div>
        );
    };



    return (
        <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    {selectedCourse && (
                        <button
                            onClick={() => setSelectedCourse(null)}
                            className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                        >
                            <ChevronLeft className="w-6 h-6 text-slate-600" />
                        </button>
                    )}
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">
                            {selectedCourse ? selectedCourse.name : 'المقررات الدراسية'}
                        </h1>
                        <p className="text-slate-500 mt-1">
                            {selectedCourse
                                ? `${selectedCourse.code} - ${selectedCourse.department}`
                                : 'إدارة الحضور والغياب وأعمال السنة للمقررات'}
                        </p>
                    </div>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={() => setIsSearchModalOpen(true)}
                        className="flex items-center px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                    >
                        <Search className="w-4 h-4 ml-2" />
                        بحث عن طالب
                    </button>
                </div>
            </div>



            {/* Content */}
            {coursesError ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
                    <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
                    <h3 className="text-lg font-bold text-red-800 mb-2">خطأ في تحميل البيانات</h3>
                    <p className="text-red-600 dir-ltr font-mono text-sm">{coursesError}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-bold"
                    >
                        إعادة المحاولة
                    </button>
                </div>
            ) : loadingCourses ? (
                <div className="flex items-center justify-center min-h-[400px]">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        <p className="text-slate-500 font-medium">جاري تحميل البيانات...</p>
                    </div>
                </div>
            ) : !selectedCourse ? (
                renderCourseList()
            ) : (
                <div className="space-y-6">
                    <div className="border-b border-slate-200">
                        <nav className="flex gap-6">
                            <button
                                onClick={() => setActiveTab('qr')}
                                className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'qr'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                إنشاء PIN للحضور
                            </button>
                            <button
                                onClick={() => setActiveTab('attendance')}
                                className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'attendance'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                الحضور والغياب
                            </button>

                            <button
                                onClick={() => setActiveTab('classwork')}
                                className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'classwork'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                أعمال السنة
                            </button>
                            <button
                                onClick={() => setActiveTab('checklist')}
                                className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'checklist'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                ملف المقرر
                            </button>
                            <button
                                onClick={() => setActiveTab('reports')}
                                className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'reports'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                التقارير
                            </button>
                            <button
                                onClick={() => handleOpenSettings()}
                                className={`pb-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'settings'
                                    ? 'border-indigo-600 text-indigo-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                الإعدادات
                            </button>
                        </nav>
                    </div>

                    {/* Tab Content */}
                    {activeTab === 'attendance' && renderAttendanceTab()}

                    {activeTab === 'classwork' && renderClassWorkTab()}
                    {activeTab === 'checklist' && renderChecklistTab()}
                    {activeTab === 'reports' && renderReportsTab()}
                    {activeTab === 'settings' && renderSettingsTab()}
                    {activeTab === 'qr' && renderQrTab()}
                </div>
            )}
            {/* Modals */}

            {/* Bulk Grade Modal */}
            {bulkGradeModal.isOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[70] p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full transform transition-all animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="p-6 border-b bg-gradient-to-r from-amber-50 to-orange-50 border-amber-100 rounded-t-2xl">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                                    <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-amber-900">تطبيق درجة على كل الطلاب</h3>
                                    <p className="text-sm text-amber-700">{enrolledStudents.length} طالب مسجل</p>
                                </div>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">اختر بند التقييم</label>
                                <CustomSelect
                                    value={bulkGradeModal.gradeItemId}
                                    onChange={(value) => setBulkGradeModal(prev => ({ ...prev, gradeItemId: value }))}
                                    options={gradeItems
                                        .filter(i => i.course_id === selectedCourse?.id)
                                        .map(item => ({
                                            value: item.id,
                                            label: `${item.name} (${item.max_score} درجة)`
                                        }))}
                                    placeholder="اختر البند"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">الدرجة</label>
                                <input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    max={gradeItems.find(i => i.id === bulkGradeModal.gradeItemId)?.max_score || 100}
                                    value={bulkGradeModal.score}
                                    onChange={(e) => setBulkGradeModal(prev => ({ ...prev, score: e.target.value }))}
                                    placeholder="أدخل الدرجة"
                                    className="w-full px-4 py-3 border border-slate-300 rounded-xl text-lg font-medium text-center focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                                />
                                {bulkGradeModal.gradeItemId && (
                                    <p className="text-xs text-slate-500 mt-1 text-center">
                                        الحد الأقصى: {gradeItems.find(i => i.id === bulkGradeModal.gradeItemId)?.max_score} درجة
                                    </p>
                                )}
                            </div>

                            <div className="bg-amber-50 p-3 rounded-lg border border-amber-200">
                                <p className="text-sm text-amber-800 text-center">
                                    ⚠️ سيتم تطبيق هذه الدرجة على <strong>{enrolledStudents.length}</strong> طالب
                                </p>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-6 py-4 bg-slate-50 rounded-b-2xl flex gap-3 justify-end">
                            <button
                                onClick={() => setBulkGradeModal({ isOpen: false, gradeItemId: '', score: '' })}
                                className="px-6 py-2.5 rounded-lg font-medium text-slate-700 hover:bg-slate-200 transition-colors"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={handleBulkGradeApply}
                                disabled={!bulkGradeModal.gradeItemId || bulkGradeModal.score === ''}
                                className="px-6 py-2.5 rounded-lg font-medium bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                تطبيق على الكل
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            {confirmModal.isOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[70] p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full transform transition-all animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className={`p-6 border-b ${confirmModal.type === 'danger' ? 'bg-red-50 border-red-100' :
                            confirmModal.type === 'warning' ? 'bg-amber-50 border-amber-100' :
                                'bg-blue-50 border-blue-100'
                            }`}>
                            <div className="flex items-start gap-4">
                                <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center ${confirmModal.type === 'danger' ? 'bg-red-100' :
                                    confirmModal.type === 'warning' ? 'bg-amber-100' :
                                        'bg-blue-100'
                                    }`}>
                                    {confirmModal.type === 'danger' ? (
                                        <XCircle className={`w-6 h-6 text-red-600`} />
                                    ) : confirmModal.type === 'warning' ? (
                                        <AlertTriangle className={`w-6 h-6 text-amber-600`} />
                                    ) : (
                                        <CheckCircle className={`w-6 h-6 text-blue-600`} />
                                    )}
                                </div>
                                <div className="flex-1">
                                    <h3 className={`text-lg font-bold ${confirmModal.type === 'danger' ? 'text-red-900' :
                                        confirmModal.type === 'warning' ? 'text-amber-900' :
                                            'text-blue-900'
                                        }`}>
                                        {confirmModal.title}
                                    </h3>
                                </div>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="p-6">
                            <p className="text-slate-700 leading-relaxed">
                                {confirmModal.message}
                            </p>
                        </div>

                        {/* Footer */}
                        <div className="px-6 py-4 bg-slate-50 rounded-b-2xl flex gap-3 justify-end">
                            <button
                                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                                className="px-6 py-2.5 rounded-lg font-medium text-slate-700 hover:bg-slate-200 transition-colors"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={confirmModal.onConfirm}
                                className={`px-6 py-2.5 rounded-lg font-medium text-white transition-all hover:shadow-lg ${confirmModal.type === 'danger' ? 'bg-red-600 hover:bg-red-700' :
                                    confirmModal.type === 'warning' ? 'bg-amber-600 hover:bg-amber-700' :
                                        'bg-blue-600 hover:bg-blue-700'
                                    }`}
                            >
                                تأكيد
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Course Invitation Modal */}
            {isInviteModalOpen && (
                <div className="fixed inset-0 flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full transform transition-all animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="p-6 border-b bg-green-50 border-green-100">
                            <div className="flex items-start gap-4">
                                <div className="flex-shrink-0 w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                                    <UserPlus className="w-6 h-6 text-green-600" />
                                </div>
                                <div className="flex-1">
                                    <h3 className="text-lg font-bold text-green-900">دعوة مدرس للمقرر</h3>
                                    <p className="text-sm text-green-700 mt-1">أدخل البريد الإلكتروني للمدرس المراد دعوته</p>
                                </div>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-6">
                            {/* Invite Form */}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    البريد الإلكتروني
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="email"
                                        value={inviteEmail}
                                        onChange={(e) => setInviteEmail(e.target.value)}
                                        placeholder="instructor@example.com"
                                        className="flex-1 px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                                        dir="ltr"
                                    />
                                </div>
                            </div>

                            {/* Separator */}
                            <div className="border-t border-slate-100"></div>

                            {/* Team Lists */}
                            {loadingTeam ? (
                                <div className="text-center py-4 text-slate-500 text-sm">جاري تحميل الفريق...</div>
                            ) : (
                                <div className="space-y-6">
                                    {/* 1. Pending Invitations */}
                                    {teamData.invitations.length > 0 && (
                                        <div>
                                            <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-orange-400"></div>
                                                الذين قمت بدعوتهم (معلق)
                                            </h4>
                                            <div className="space-y-2">
                                                {teamData.invitations.map(inv => (
                                                    <div key={inv.id} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-100">
                                                        <div>
                                                            <div className="text-sm font-bold text-slate-700">{inv.invitee?.full_name || 'مستخدم'}</div>
                                                            <div className="text-xs text-slate-500 font-mono">{inv.invitee?.email}</div>
                                                        </div>
                                                        <button
                                                            onClick={() => handleCancelInvitation(inv.id)}
                                                            className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded transition-colors text-xs font-medium"
                                                            title="إلغاء الدعوة"
                                                        >
                                                            إلغاء
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* 2. Active Collaborators */}
                                    {teamData.collaborators.length > 0 && (
                                        <div>
                                            <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                                المشاركون في المقرر
                                            </h4>
                                            <div className="space-y-2">
                                                {teamData.collaborators.map(collab => (
                                                    <div key={collab.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                                                        <div>
                                                            <div className="text-sm font-bold text-slate-700">{collab.user?.full_name || 'مستخدم'}</div>
                                                            <div className="text-xs text-slate-500 font-mono">{collab.user?.email}</div>
                                                        </div>
                                                        {collab.role !== 'owner' && (
                                                            <button
                                                                onClick={() => handleRevokeTeamMember(collab.user_id)}
                                                                className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded transition-colors"
                                                                title="إزالة من الفريق"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                        {collab.role === 'owner' && (
                                                            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">المالك</span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {teamData.invitations.length === 0 && teamData.collaborators.length === 0 && (
                                        <div className="text-center py-4 text-slate-400 text-sm italic">
                                            لا يوجد مشاركين أو دعوات معلقة
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-6 py-4 bg-slate-50 rounded-b-2xl flex gap-3 justify-end">
                            <button
                                onClick={() => {
                                    setIsInviteModalOpen(false);
                                    setInviteEmail('');
                                    setInviteCourseId(null);
                                }}
                                disabled={isInviteSending}
                                className="px-6 py-2.5 rounded-lg font-medium text-slate-700 hover:bg-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={handleSendInvite}
                                disabled={isInviteSending}
                                className="px-6 py-2.5 rounded-lg font-medium text-white bg-green-600 hover:bg-green-700 transition-all hover:shadow-lg flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isInviteSending ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        جاري الإرسال...
                                    </>
                                ) : (
                                    <>
                                        <UserPlus className="w-4 h-4" />
                                        إرسال الدعوة
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* QR Display Modal for Students */}
            {showQRDisplay && generatedQr && (
                <div className="fixed inset-0 bg-slate-900 z-[9999] flex flex-col items-center justify-center p-8">
                    {/* Close Button */}
                    <button
                        onClick={() => setShowQRDisplay(false)}
                        className="absolute top-6 left-6 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors group"
                    >
                        <X className="w-6 h-6 text-white group-hover:scale-110 transition-transform" />
                    </button>

                    {/* Timer */}
                    {timeLeft !== null && (
                        <div className="absolute top-6 right-6 bg-white/10 backdrop-blur-sm px-6 py-3 rounded-2xl">
                            <div className="text-white font-mono font-bold text-3xl">
                                {Math.floor(timeLeft / 60000)}:{((timeLeft % 60000) / 1000).toFixed(0).padStart(2, '0')}
                            </div>
                        </div>
                    )}

                    {/* Main Content */}
                    <div className="flex flex-col items-center gap-8">
                        {/* QR Code */}
                        <div className="bg-white p-12 rounded-3xl shadow-2xl">
                            <img
                                src={generatedQr.qrUrl}
                                alt="QR Code"
                                className="w-[500px] h-[500px] object-contain"
                            />
                        </div>

                        {/* Camera Link */}
                        <div className="bg-white/10 backdrop-blur-md px-12 py-6 rounded-2xl border-2 border-white/20 max-w-4xl">
                            <div className="flex items-center gap-4 mb-3">
                                <Camera className="w-8 h-8 text-white flex-shrink-0" />
                                <span className="text-white font-bold text-2xl">رابط الكاميرا:</span>
                            </div>
                            <code className="block text-center text-white/90 font-mono text-3xl font-bold break-all" dir="ltr">
                                {`${window.location.host}/cam`}
                            </code>
                        </div>

                        {/* Instructions */}
                        <div className="text-center">
                            <p className="text-white/80 text-xl font-medium">
                                افتح الرابط أعلاه واستخدم الكاميرا لمسح الكود
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {renderCreateCourseModal()}
            {renderEditCourseModal()}

            {renderSearchModal()}
            {renderAddStudentModal()}
            {renderAddGradeItemModal()}
            {renderEditGradeItemModal()}
            {renderExportModal()}
            {renderCancellationModal()}
            {renderDeviceDetailsModal()}
            {renderDeleteConfirmationModal()}
            {renderConfirmationModal()}

            {/* Absent Students Summary Modal */}
            {isAbsentModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[10000] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-[scaleIn_0.3s_ease-out]">
                        {/* Header */}
                        <div className="bg-red-600 p-6 flex justify-between items-center text-white">
                            <div className="flex items-center gap-3">
                                <div className="bg-white/20 p-2 rounded-lg">
                                    <Users className="w-8 h-8 text-white" />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold">قائمة الطلاب الغائبين</h2>
                                    <p className="text-red-100 text-sm">الجلسة الحالية: {qrConfig.type === 'lecture' ? 'محاضرة' : qrConfig.type === 'section' ? 'سكشن' : 'معمل'} - الأسبوع {qrConfig.week}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsAbsentModalOpen(false)}
                                className="bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-6 overflow-auto flex-1 bg-slate-50">
                            {absentStudentsList.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-slate-500 min-h-[300px]">
                                    <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
                                    <p className="text-xl font-bold text-slate-700">جميع الطلاب حاضرين!</p>
                                    <p>لا يوجد غياب في هذه الجلسة.</p>
                                </div>
                            ) : (
                                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                                    <div className="p-4 bg-red-50 border-b border-red-100 flex items-center justify-between">
                                        <div className="flex items-center gap-2 text-red-700">
                                            <AlertTriangle className="w-5 h-5" />
                                            <span className="font-bold">تنبيه للطلاب:</span>
                                            <span>يرجى مراجعة القائمة أدناه. إذا كان اسمك موجوداً، فهذا يعني أنه تم تسجيلك كـ "غائب".</span>
                                        </div>
                                        <span className="bg-red-200 text-red-800 px-3 py-1 rounded-full text-sm font-bold">
                                            عدد الغائبين: {absentStudentsList.length}
                                        </span>
                                    </div>
                                    <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <label className="text-sm font-medium text-slate-700">عدد الطلاب</label>
                                            <div className="relative">
                                                <button
                                                    onClick={() => setIsAbsentStudentsPerPageOpen(!isAbsentStudentsPerPageOpen)}
                                                    className="flex items-center justify-between px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none min-w-[100px] bg-white text-slate-700"
                                                >
                                                    <span className="flex-1 text-center">
                                                        {absentStudentsPerPage >= absentStudentsList.length ? 'الكل' : absentStudentsPerPage}
                                                    </span>
                                                    <ChevronDown className="w-4 h-4 text-slate-500" />
                                                </button>

                                                {isAbsentStudentsPerPageOpen && (
                                                    <div className="absolute top-full left-0 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-20 pt-[5px]">
                                                        {[
                                                            { value: 10, label: '10' },
                                                            { value: 20, label: '20' },
                                                            { value: 50, label: '50' },
                                                            { value: 100, label: '100' },
                                                            { value: 9999, label: 'الكل' }
                                                        ].map((option) => (
                                                            <button
                                                                key={option.value}
                                                                onClick={() => {
                                                                    setAbsentStudentsPerPage(option.value >= 9999 ? absentStudentsList.length : option.value);
                                                                    setAbsentStudentsPage(1);
                                                                    setIsAbsentStudentsPerPageOpen(false);
                                                                }}
                                                                className={`w-[calc(100%-8px)] mx-1 rounded-md px-4 py-2 text-center text-sm transition-colors mb-1
                                                                    ${(absentStudentsPerPage === option.value || (option.value >= 9999 && absentStudentsPerPage >= absentStudentsList.length))
                                                                        ? 'bg-blue-600 text-white'
                                                                        : 'text-slate-700 hover:bg-slate-50'
                                                                    }`}
                                                            >
                                                                {option.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-right">
                                            <thead className="bg-slate-50 border-b border-slate-200">
                                                <tr>
                                                    <th className="hidden md:table-cell px-6 py-4 text-slate-600 font-bold w-16">#</th>
                                                    <th className="px-6 py-4 text-slate-600 font-bold">
                                                        <span className="md:hidden">الرقم الجامعي</span>
                                                        <span className="hidden md:inline">اسم الطالب</span>
                                                    </th>
                                                    <th className="hidden md:table-cell px-6 py-4 text-slate-600 font-bold">الرقم الجامعي (ID)</th>
                                                    <th className="px-6 py-4 text-slate-600 font-bold text-center">حاضر</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {(() => {
                                                    const sortedList = [...absentStudentsList].sort((a, b) => a.name.localeCompare(b.name, 'ar', { sensitivity: 'base' }));
                                                    const indexOfLast = absentStudentsPage * absentStudentsPerPage;
                                                    const indexOfFirst = indexOfLast - absentStudentsPerPage;
                                                    const currentList = sortedList.slice(indexOfFirst, indexOfLast);

                                                    return currentList.map((student, index) => (
                                                        <React.Fragment key={student.id}>
                                                            <tr className="hover:bg-slate-50 transition-colors">
                                                                <td className="hidden md:table-cell px-6 py-4 text-slate-400 font-mono">{index + 1}</td>
                                                                <td className="px-6 py-4 font-bold text-slate-800 text-lg flex items-center gap-2">
                                                                    <button
                                                                        onClick={() => toggleRow(student.id)}
                                                                        className="md:hidden text-gray-400 hover:text-indigo-600 transition-colors"
                                                                    >
                                                                        {expandedRows[student.id] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                                                    </button>
                                                                    <span className="md:hidden font-mono dir-ltr">{student.university_id}</span>
                                                                    <span className="hidden md:inline">{student.name}</span>
                                                                </td>
                                                                <td className="hidden md:table-cell px-6 py-4 font-mono text-slate-600 text-lg dir-ltr text-right">{student.university_id}</td>
                                                                <td className="px-6 py-4 text-center">
                                                                    <button
                                                                        onClick={async () => {
                                                                            try {
                                                                                await handleAttendanceChange(student.id, 'present');
                                                                                // Remove from absent list
                                                                                setAbsentStudentsList(prev => prev.filter(s => s.id !== student.id));
                                                                                setNotification({ type: 'success', message: `تم تسجيل ${student.name} حاضراً` });
                                                                                setTimeout(() => setNotification(null), 3000);
                                                                            } catch (error) {
                                                                                console.error('Error marking present:', error);
                                                                                setNotification({ type: 'error', message: 'فشل تسجيل الحضور' });
                                                                                setTimeout(() => setNotification(null), 3000);
                                                                            }
                                                                        }}
                                                                        className="px-4 py-2 bg-green-600 text-white rounded-lg font-bold hover:bg-green-700 transition-colors shadow-sm flex items-center gap-2 mx-auto"
                                                                    >
                                                                        <CheckCircle className="w-4 h-4" />
                                                                        حاضر
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                            {expandedRows[student.id] && (
                                                                <tr className="md:hidden bg-slate-50 border-b border-slate-100">
                                                                    <td colSpan="4" className="px-6 py-4">
                                                                        <div className="grid grid-cols-1 gap-2 text-sm text-slate-600">
                                                                            <div className="flex justify-between p-2 bg-white rounded border border-slate-200">
                                                                                <span>#</span>
                                                                                <span className="font-mono">{index + 1}</span>
                                                                            </div>
                                                                            <div className="flex justify-between p-2 bg-white rounded border border-slate-200">
                                                                                <span>اسم الطالب</span>
                                                                                <span className="font-bold">{student.name}</span>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </React.Fragment>
                                                    ));
                                                })()}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Pagination Controls */}
                                    {absentStudentsPerPage !== 'all' && absentStudentsPerPage < 9999 && absentStudentsList.length > absentStudentsPerPage && (
                                        <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex items-center justify-between">
                                            <div className="text-sm text-slate-500">
                                                عرض <span className="font-bold">{((absentStudentsPage - 1) * absentStudentsPerPage) + 1}</span> إلى{' '}
                                                <span className="font-bold">{Math.min(absentStudentsPage * absentStudentsPerPage, absentStudentsList.length)}</span> من{' '}
                                                <span className="font-bold">{absentStudentsList.length}</span> طالب
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => setAbsentStudentsPage(prev => Math.max(prev - 1, 1))}
                                                    disabled={absentStudentsPage === 1}
                                                    className="px-3 py-1 bg-white border border-slate-300 rounded-lg text-sm disabled:opacity-50 hover:bg-slate-50"
                                                >
                                                    السابق
                                                </button>
                                                <span className="px-2 py-1 flex items-center text-sm font-medium">
                                                    صفحة {absentStudentsPage} من {Math.ceil(absentStudentsList.length / absentStudentsPerPage)}
                                                </span>
                                                <button
                                                    onClick={() => setAbsentStudentsPage(prev => Math.min(prev + 1, Math.ceil(absentStudentsList.length / absentStudentsPerPage)))}
                                                    disabled={absentStudentsPage >= Math.ceil(absentStudentsList.length / absentStudentsPerPage)}
                                                    className="px-3 py-1 bg-white border border-slate-300 rounded-lg text-sm disabled:opacity-50 hover:bg-slate-50"
                                                >
                                                    التالي
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-4 bg-white border-t border-slate-200 flex justify-between gap-3">
                            <button
                                onClick={async () => {
                                    if (!selectedCourse || !absentStudentsList.length) return;

                                    const sessionType = qrConfig.type === 'lecture' ? 'Lecture' : qrConfig.type === 'section' ? 'Section' : 'Lab';
                                    const title = 'قائمة الطلاب الغائبين';
                                    const subtitle = `
                                        <div style="font-family: 'Tajawal', sans-serif; margin-bottom: 20px; direction: ltr;">
                                            <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-family: sans-serif;">
                                                <tr style="border-bottom: 1px solid #e5e7eb;">
                                                    <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Name : <span style="color: #1f2937;">${selectedCourse.name}</span></td>
                                                </tr>
                                                <tr style="border-bottom: 1px solid #e5e7eb;">
                                                    <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Course Code : <span style="color: #1f2937;">${selectedCourse.code}</span></td>
                                                </tr>
                                                <tr style="border-bottom: 1px solid #e5e7eb;">
                                                    <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Session : <span style="color: #1f2937;">${sessionType} - Week ${qrConfig.week}</span></td>
                                                </tr>
                                                <tr style="border-bottom: 1px solid #e5e7eb;">
                                                    <td style="padding: 8px 5px; color: #4b5563; font-weight: bold; text-align: left; font-size: 14px;">Date : <span style="color: #1f2937;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></td>
                                                </tr>
                                            </table>
                                        </div>
                                    `;

                                    const columns = [
                                        { header: '#', key: 'index' },
                                        { header: 'اسم الطالب', key: 'name' },
                                        { header: 'الرقم الجامعي', key: 'university_id' }
                                    ];

                                    const data = absentStudentsList.map((student, index) => ({
                                        index: index + 1,
                                        name: student.name,
                                        university_id: student.university_id
                                    }));

                                    const courseCode = selectedCourse.code || 'course';
                                    const filename = `absent_students_${courseCode}_${qrConfig.type}_week${qrConfig.week}.pdf`;

                                    const pdfOptions = {
                                        ...selectedCourse.pdf_settings,
                                        instructorName: exportSignatures.instructorName,
                                        taName: exportSignatures.taName
                                    };

                                    await generateSimplePDF(title, columns, data, filename, subtitle, pdfOptions);
                                }}
                                className="px-6 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg flex items-center gap-2 disabled:opacity-50"
                                disabled={!absentStudentsList.length}
                            >
                                <Download className="w-5 h-5" />
                                تحميل PDF
                            </button>
                            <button
                                onClick={() => setIsAbsentModalOpen(false)}
                                className="px-8 py-3 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-900 transition-colors shadow-lg"
                            >
                                إغلاق القائمة
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Hidden file input for Course File uploads */}
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleCourseFileUpload}
                className="hidden"
                accept="*/*"
            />

            {/* Email Confirmation Modal */}
            {showEmailConfirmModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-[scaleIn_0.2s_ease-out]">
                        {/* Header */}
                        <div className="bg-gradient-to-r from-amber-50 to-amber-100 p-6 border-b border-amber-200">
                            <div className="flex items-center justify-center gap-3">
                                <div className="p-3 bg-amber-100 rounded-full">
                                    <AlertTriangle className="w-8 h-8 text-amber-600" />
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-slate-800 text-center mt-4">
                                تأكيد تثبيت البريد الإلكتروني
                            </h3>
                        </div>

                        {/* Content */}
                        <div className="p-6 space-y-4">
                            <p className="text-center text-slate-600">
                                هل أنت متأكد من تثبيت هذا البريد الإلكتروني؟
                            </p>
                            <div className="p-3 bg-slate-100 rounded-lg text-center">
                                <p className="text-indigo-600 font-mono font-bold" dir="ltr">
                                    {pendingCoordinatorEmail}
                                </p>
                            </div>
                            <p className="text-sm text-amber-600 text-center">
                                ⚠️ بعد التثبيت، لن تتمكن من تعديل البريد الإلكتروني (يمكنك حذفه فقط)
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="p-4 bg-slate-50 border-t border-slate-200 flex gap-3">
                            <button
                                onClick={handleConfirmCoordinatorEmail}
                                className="flex-1 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
                            >
                                <CheckCircle className="w-5 h-5" />
                                نعم، تثبيت
                            </button>
                            <button
                                onClick={() => setShowEmailConfirmModal(false)}
                                className="flex-1 py-3 bg-white text-slate-700 border border-slate-300 rounded-xl font-bold hover:bg-slate-100 transition-colors"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reset Checklist Confirmation Modal */}
            {showResetChecklistModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-[scaleIn_0.2s_ease-out]">
                        {/* Header */}
                        <div className="bg-gradient-to-r from-red-50 to-orange-50 p-6 border-b border-red-100">
                            <div className="flex items-center justify-center">
                                <div className="p-4 bg-red-100 rounded-full">
                                    <RefreshCw className="w-10 h-10 text-red-600" />
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-slate-800 text-center mt-4">
                                إعادة تعيين البيانات
                            </h3>
                        </div>

                        {/* Content */}
                        <div className="p-6 space-y-4">
                            <p className="text-center text-slate-600 text-lg">
                                هل أنت متأكد من إعادة تعيين جميع البيانات؟
                            </p>
                            <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                                <div className="flex items-center gap-3 text-slate-600">
                                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                    <span>حذف جميع الاختيارات (✓ / ✗ / N/A)</span>
                                </div>
                                <div className="flex items-center gap-3 text-slate-600">
                                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                    <span>مسح بيانات النموذج (Semester, Year, etc.)</span>
                                </div>
                                <div className="flex items-center gap-3 text-slate-600">
                                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                    <span>إزالة البيانات المحفوظة للمقرر</span>
                                </div>
                            </div>
                            <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg text-center">
                                ⚠️ لا يمكن التراجع عن هذا الإجراء
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="p-4 bg-slate-50 border-t border-slate-200 flex gap-3">
                            <button
                                onClick={confirmResetChecklist}
                                className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
                            >
                                <RefreshCw className="w-5 h-5" />
                                نعم، إعادة تعيين
                            </button>
                            <button
                                onClick={() => setShowResetChecklistModal(false)}
                                className="flex-1 py-3 bg-white text-slate-700 border border-slate-300 rounded-xl font-bold hover:bg-slate-100 transition-colors"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Attendance;
