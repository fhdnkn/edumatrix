import React, { useState, useEffect, useRef } from 'react';
import { fetchStudents, deleteStudent, unlinkDevice } from '../../lib/api/students';
import { getEffectiveUserId } from '../../lib/impersonation';
import { fetchCourses } from '../../lib/api/courses';
import { useData } from '../../contexts/DataContext';
import { saveToCache, loadFromCache, clearCache } from '../../utils/cache';
import { Users, Search, GraduationCap, FileText, X, Calendar, BookOpen, Trash2, CheckSquare, Square, Loader2, Grid as GridIcon, List as ListIcon, TrendingUp, AlertTriangle, BookMarked, Monitor, Award, ChevronDown, ChevronUp, Smartphone } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { createPortal } from 'react-dom';

const Modal = ({ isOpen, onClose, children }) => {
    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 transition-opacity" aria-hidden="true">
                    <div className="absolute inset-0 bg-slate-900/75 backdrop-blur-sm" onClick={onClose}></div>
                </div>
                <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
                <div className="inline-block align-bottom bg-white rounded-2xl text-right overflow-hidden shadow-2xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full border border-white/10">
                    <div className="absolute top-4 left-4 z-50">
                        <button
                            type="button"
                            className="bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-full p-2 text-white/80 hover:text-white transition-colors focus:outline-none"
                            onClick={onClose}
                        >
                            <span className="sr-only">إغلاق</span>
                            <X className="h-6 w-6" />
                        </button>
                    </div>
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
};

const formatStudentName = (name) => {
    if (!name) return '';
    const parts = name.trim().split(/\s+/);
    if (parts.length <= 3) return name;
    return parts.slice(0, 3).join(' ');
};

const StudentsList = () => {
    // Use global data context for students
    const { students: globalStudents, studentsCount: globalStudentsCount, studentsLoading, loadStudents: loadGlobalStudents, setStudents: setGlobalStudents } = useData();

    // Local state for pagination/search (can differ from global)
    const [localStudents, setLocalStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fetching, setFetching] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [viewMode, setViewMode] = useState('list');
    const [currentPage, setCurrentPage] = useState(1);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [selectedStudents, setSelectedStudents] = useState(new Set());
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
    const [studentToDelete, setStudentToDelete] = useState(null);

    const [totalCount, setTotalCount] = useState(0);
    const ITEMS_PER_PAGE = 10;
    const initialLoadDone = useRef(false);

    // Responsive Table State
    const [expandedRows, setExpandedRows] = useState({});

    const toggleRow = (studentId) => {
        setExpandedRows(prev => ({
            ...prev,
            [studentId]: !prev[studentId]
        }));
    };

    // Initial load - use global data if available
    useEffect(() => {
        if (!initialLoadDone.current) {
            // For default view (page 1, no search), use global data
            if (globalStudents.length > 0 && currentPage === 1 && !searchTerm) {
                setLocalStudents(globalStudents);
                setTotalCount(globalStudentsCount);
                setLoading(false);
            } else {
                loadStudents();
            }
            initialLoadDone.current = true;
        }
    }, []);

    // Sync with global students for default view
    useEffect(() => {
        if (currentPage === 1 && !searchTerm && globalStudents.length > 0) {
            setLocalStudents(globalStudents);
            setTotalCount(globalStudentsCount);
            setLoading(false);
        }
    }, [globalStudents, globalStudentsCount]);

    // Debounce Search
    useEffect(() => {
        if (!initialLoadDone.current) return;
        const timer = setTimeout(() => {
            setCurrentPage(1);
            loadStudents();
        }, 500);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Pagination Change
    useEffect(() => {
        if (!initialLoadDone.current) return;
        // For default view, use global data
        if (currentPage === 1 && !searchTerm && globalStudents.length > 0) {
            setLocalStudents(globalStudents);
            setTotalCount(globalStudentsCount);
            setLoading(false);
        } else {
            loadStudents();
        }
    }, [currentPage]);

    const loadStudents = async () => {
        const isDefaultView = currentPage === 1 && !searchTerm;

        // For default view, try global context first
        if (isDefaultView && globalStudents.length > 0) {
            setLocalStudents(globalStudents);
            setTotalCount(globalStudentsCount);
            setLoading(false);

            // Background refresh via context
            setFetching(true);
            loadGlobalStudents({}, true).finally(() => setFetching(false));
            return;
        }

        try {
            const userId = await getEffectiveUserId();
            let options = {
                page: currentPage,
                limit: ITEMS_PER_PAGE,
                search: searchTerm
            };

            const cacheKey = userId ? `students_list_${userId}_p${currentPage}_s${searchTerm}` : `students_list_admin_p${currentPage}`;

            // Try cache for non-default views
            const cachedData = loadFromCache(cacheKey);
            if (cachedData) {
                setLocalStudents(cachedData.students);
                setTotalCount(cachedData.count);
                setLoading(false);
                setFetching(true);
            } else {
                setLoading(true);
            }

            if (userId) {
                const courses = await fetchCourses(userId);
                const courseIds = courses.map(c => c.id);
                options.courseIds = courseIds;
            }

            const { data, count } = await fetchStudents(options);

            setLocalStudents(data);
            setTotalCount(count || 0);

            // Update global state for default view
            if (isDefaultView) {
                setGlobalStudents(data);
            }

            saveToCache(cacheKey, { students: data, count: count || 0 }, 60);

        } catch (error) {
            console.error('Error loading students:', error);
            if (localStudents.length === 0) setLocalStudents([]);
        } finally {
            setLoading(false);
            setFetching(false);
        }
    };



    const [deviceToDelete, setDeviceToDelete] = useState(null);

    const handleUnlinkDevice = (studentId, deviceId, deviceName) => {
        setDeviceToDelete({ studentId, deviceId, deviceName });
    };

    const confirmUnlinkDevice = async () => {
        if (!deviceToDelete) return;

        const { studentId, deviceId, deviceName } = deviceToDelete;

        try {
            await unlinkDevice(studentId, deviceId);
            // Optimistic update: Remove device info from student
            setLocalStudents(prev => prev.map(s => {
                if (s.id !== studentId) return s;
                return { ...s, device_id: null, device_name: null };
            }));
            setDeviceToDelete(null); // Close modal
        } catch (error) {
            console.error(error);
            alert('حدث خطأ أثناء فك ارتباط الجهاز.');
        }
    };

    // Selection Logic
    const toggleSelectAll = () => {
        const allSelected = currentStudents.every(s => selectedStudents.has(s.id));
        const newSelected = new Set(selectedStudents);

        if (allSelected) {
            // Unselect all on this page
            currentStudents.forEach(s => newSelected.delete(s.id));
        } else {
            // Select all on this page
            currentStudents.forEach(s => newSelected.add(s.id));
        }
        setSelectedStudents(newSelected);
    };

    const toggleSelectStudent = (id) => {
        const newSelected = new Set(selectedStudents);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedStudents(newSelected);
    };

    const handleBulkDelete = async () => {
        if (!window.confirm('هل أنت متأكد من حذف الطلاب المحددين؟')) return;

        setLoading(true);
        try {
            await Promise.all(Array.from(selectedStudents).map(id => deleteStudent(id)));
            setSelectedStudents(new Set());
            loadStudents();
        } catch (error) {
            console.error('Error deleting students:', error);
            alert('حدث خطأ أثناء حذف الطلاب');
        } finally {
            setLoading(false);
        }
    };

    const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

    // We no longer filter client-side
    const currentStudents = localStudents;



    // Calculate KPI Stats
    const stats = React.useMemo(() => {
        const total = totalCount;
        let totalAttendance = 0;
        let totalRecords = 0;
        let atRisk = 0;

        // Calculate based on loaded students (approximation for current page/view)
        // In a real robust system, this might come from a dedicated API
        currentStudents.forEach(s => {
            const records = s.attendance_records || [];
            const present = records.filter(r => r.status === 'present').length;
            if (records.length > 0) {
                const rate = (present / records.length) * 100;
                totalAttendance += rate;
                totalRecords++;
                if (rate < 75) atRisk++;
            }
        });

        const avgAttendance = totalRecords > 0 ? Math.round(totalAttendance / totalRecords) : 0;

        return { total, avgAttendance, atRisk };
    }, [currentStudents, totalCount]);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold text-slate-800">الطلاب</h1>
                        {fetching && !loading && (
                            <span className="flex items-center gap-1 text-xs text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full animate-pulse">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                جاري التحديث...
                            </span>
                        )}
                    </div>
                    <p className="text-slate-500 mt-1">قائمة جميع الطلاب المسجلين في النظام</p>
                </div>

                {/* View Toggles */}
                <div className="flex bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
                    <button
                        onClick={() => setViewMode('list')}
                        className={`p-2 rounded-md transition-colors ${viewMode === 'list' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                        title="عرض كقائمة"
                    >
                        <ListIcon size={20} />
                    </button>
                    <button
                        onClick={() => setViewMode('grid')}
                        className={`p-2 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                        title="عرض كشبكة"
                    >
                        <GridIcon size={20} />
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between relative overflow-hidden">
                    <div className="relative z-10">
                        <p className="text-sm font-medium text-slate-500 mb-1">إجمالي الطلاب</p>
                        <h3 className="text-3xl font-bold text-slate-800">{stats.total}</h3>
                        <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" />
                            +2 هذا الأسبوع
                        </p>
                    </div>
                    <div className="bg-indigo-50 p-3 rounded-full text-indigo-600 relative z-10">
                        <Users className="w-8 h-8" />
                    </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-slate-500 mb-1">متوسط الحضور</p>
                        <h3 className="text-3xl font-bold text-slate-800">{stats.avgAttendance}%</h3>
                        <p className="text-xs text-slate-400 mt-1">نسبة الحضور العامة</p>
                    </div>
                    <div className={`p-3 rounded-full ${stats.avgAttendance >= 75 ? 'bg-green-50 text-green-600' : 'bg-yellow-50 text-yellow-600'}`}>
                        <CheckSquare className="w-8 h-8" />
                    </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-slate-500 mb-1">معرض للخطر</p>
                        <h3 className="text-3xl font-bold text-slate-800">{stats.atRisk}</h3>
                        <p className="text-xs text-red-500 mt-1">أقل من 75% حضور</p>
                    </div>
                    <div className="bg-red-50 p-3 rounded-full text-red-600">
                        <AlertTriangle className="w-8 h-8" />
                    </div>
                </div>
            </div>

            {/* Search Bar */}
            <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
                <div className="relative max-w-md">
                    <input
                        type="text"
                        placeholder="بحث عن طالب بالاسم أو الرقم الجامعي..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pr-10 pl-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                    <Search className="absolute right-3 top-2.5 h-5 w-5 text-gray-400" />
                </div>
            </div>

            {/* Actions Bar */}
            {selectedStudents.size > 0 && (
                <div className="bg-indigo-50 p-4 rounded-lg flex items-center justify-between border border-indigo-100 animate-fadeIn">
                    <div className="flex items-center gap-2 text-indigo-700">
                        <CheckSquare className="w-5 h-5" />
                        <span className="font-medium">تم تحديد {selectedStudents.size} طالب</span>
                    </div>
                    <button
                        onClick={handleBulkDelete}
                        className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shadow-sm"
                    >
                        <Trash2 size={18} />
                        حذف المحدد
                    </button>
                </div>
            )}

            {/* Students Content */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden min-h-[400px]">
                {viewMode === 'list' ? (
                    /* LIST VIEW */
                    <div className="overflow-x-auto">
                        <table className="w-full text-right">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider w-10">
                                        <input
                                            type="checkbox"
                                            checked={currentStudents.length > 0 && currentStudents.every(s => selectedStudents.has(s.id))}
                                            onChange={toggleSelectAll}
                                            className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 cursor-pointer"
                                        />
                                    </th>
                                    <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">الطالب</th>
                                    <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">الرقم الجامعي</th>
                                    <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">الأداء والحضور</th>
                                    <th className="hidden lg:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider w-1/3">المواد المسجلة</th>
                                    <th className="hidden lg:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">الأجهزة المستخدمة</th>
                                    <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">إجراءات</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {loading ? (
                                    <tr>
                                        <td colSpan="7" className="px-6 py-12 text-center text-gray-500">
                                            <div className="flex flex-col items-center justify-center">
                                                <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-2" />
                                                <p>جاري تحميل بيانات الطلاب...</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : currentStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="px-6 py-12 text-center text-gray-500">
                                            <div className="flex flex-col items-center justify-center opacity-50">
                                                <Users className="w-12 h-12 mb-2" />
                                                <p>لا يوجد طلاب مطابقين للبحث</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    currentStudents.map((student) => {
                                        // Calculate Student Stats
                                        const records = student.attendance_records || [];
                                        const present = records.filter(r => r.status === 'present').length;
                                        const attendanceRate = records.length > 0 ? Math.round((present / records.length) * 100) : 0;

                                        let statusColor = 'ring-gray-200';
                                        let progressColor = 'bg-gray-500';

                                        if (attendanceRate >= 75) {
                                            statusColor = 'ring-green-400';
                                            progressColor = 'bg-green-500';
                                        } else if (attendanceRate >= 50) {
                                            statusColor = 'ring-yellow-400';
                                            progressColor = 'bg-yellow-500';
                                        } else {
                                            statusColor = 'ring-red-400';
                                            progressColor = 'bg-red-500';
                                        }

                                        return (
                                            <React.Fragment key={student.id}>
                                                <tr className={`hover:bg-gray-50 transition-colors ${selectedStudents.has(student.id) ? 'bg-indigo-50 hover:bg-indigo-100' : ''}`}>
                                                    <td className="px-6 py-4 whitespace-nowrap align-top">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedStudents.has(student.id)}
                                                            onChange={() => toggleSelectStudent(student.id)}
                                                            className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="flex items-start gap-3">
                                                            {/* Mobile Expand Toggle */}
                                                            <button
                                                                onClick={() => toggleRow(student.id)}
                                                                className="md:hidden mt-1 text-gray-400 hover:text-indigo-600 transition-colors"
                                                            >
                                                                {expandedRows[student.id] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                                            </button>

                                                            <div className="flex items-center">
                                                                <div className="flex-shrink-0 h-10 w-10 relative">
                                                                    <div className={`h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 ring-2 ring-offset-2 ${statusColor}`}>
                                                                        <GraduationCap size={20} />
                                                                    </div>
                                                                </div>
                                                                <div className="mr-4">
                                                                    <div className="text-sm font-bold text-gray-900">{formatStudentName(student.name)}</div>
                                                                    <div className="text-xs text-gray-500">{student.email || 'لا يوجد بريد إلكتروني'}</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden md:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono font-bold">
                                                        {student.university_id}
                                                    </td>
                                                    <td className="hidden md:table-cell px-6 py-4 align-middle whitespace-nowrap">
                                                        <div className="w-full max-w-[140px]">
                                                            <div className="flex justify-between items-center mb-1">
                                                                <span className="text-xs font-medium text-gray-700">نسبة الحضور</span>
                                                                <span className="text-xs font-bold text-gray-900">{attendanceRate}%</span>
                                                            </div>
                                                            <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                                                                <div className={`h-1.5 rounded-full ${progressColor}`} style={{ width: `${attendanceRate}%` }}></div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="hidden lg:table-cell px-6 py-4 text-sm text-gray-500">
                                                        <div className="flex flex-wrap gap-1">
                                                            {student.enrollments && student.enrollments.filter(e => e.course).length > 0 ? (
                                                                student.enrollments
                                                                    .filter(enrollment => enrollment.course)
                                                                    .slice(0, 3) // Show only first 3
                                                                    .map((enrollment, idx) => (
                                                                        <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                                                            {enrollment.course.name}
                                                                        </span>
                                                                    ))
                                                            ) : (
                                                                <span className="text-gray-400 italic text-xs">لا يوجد مواد</span>
                                                            )}
                                                            {student.enrollments && student.enrollments.filter(e => e.course).length > 3 && (
                                                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
                                                                    +{student.enrollments.filter(e => e.course).length - 3}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    {/* Devices Column */}
                                                    <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap">
                                                        {student.device_id ? (
                                                            <div className="flex flex-col items-start gap-1">
                                                                <div className="flex items-center gap-1.5">
                                                                    <Smartphone size={14} className="text-indigo-500" />
                                                                    <span className="text-xs font-bold text-green-600">
                                                                        جهاز مرتبط
                                                                    </span>
                                                                </div>
                                                                <div className="flex flex-wrap gap-1 max-w-[180px]">
                                                                    <span
                                                                        className="inline-flex items-center gap-1 text-[10px] text-gray-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded truncate max-w-[150px] group/chip"
                                                                        title={`ID: ${student.device_id}`}
                                                                    >
                                                                        <span className="truncate max-w-[100px]">
                                                                            {student.device_name || student.device_id.slice(0, 12) + '...'}
                                                                        </span>
                                                                        <button
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleUnlinkDevice(student.id, student.device_id, student.device_name || 'الجهاز');
                                                                            }}
                                                                            className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full p-0.5 transition-colors"
                                                                            title="فك ارتباط الجهاز"
                                                                        >
                                                                            <X size={12} strokeWidth={3} />
                                                                        </button>
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-gray-400 italic text-xs">لا يوجد</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                        <button
                                                            onClick={() => setSelectedStudent(student)}
                                                            className="flex items-center justify-center gap-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors mx-auto"
                                                        >
                                                            <FileText size={18} />
                                                            <span className="text-sm font-medium">عرض التقرير</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                                {/* Expanded Details Row for Mobile */}
                                                {expandedRows[student.id] && (
                                                    <tr className="md:hidden bg-gray-50/50">
                                                        <td colSpan="7" className="px-6 py-4">
                                                            <div className="grid grid-cols-1 gap-4 text-sm">
                                                                <div className="grid grid-cols-3 gap-2">
                                                                    <div className="font-medium text-gray-600">الرقم الجامعي:</div>
                                                                    <div className="col-span-2 text-gray-900 font-mono">{student.university_id}</div>
                                                                </div>
                                                                <div>
                                                                    <div className="flex justify-between items-center mb-1">
                                                                        <span className="font-medium text-gray-600">نسبة الحضور:</span>
                                                                        <span className="font-bold text-gray-900">{attendanceRate}%</span>
                                                                    </div>
                                                                    <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                                                                        <div className={`h-1.5 rounded-full ${progressColor}`} style={{ width: `${attendanceRate}%` }}></div>
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <div className="font-medium text-gray-600 mb-2">المواد المسجلة:</div>
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {student.enrollments && student.enrollments.filter(e => e.course).length > 0 ? (
                                                                            student.enrollments
                                                                                .filter(enrollment => enrollment.course)
                                                                                .map((enrollment, idx) => (
                                                                                    <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-white text-slate-700 border border-slate-200">
                                                                                        {enrollment.course.name}
                                                                                    </span>
                                                                                ))
                                                                        ) : (
                                                                            <span className="text-gray-400 italic text-xs">لا يوجد مواد</span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                {/* Devices Mobile View */}
                                                                <div>
                                                                    <div className="font-medium text-gray-600 mb-2">الجهاز المرتبط:</div>
                                                                    {student.device_id ? (
                                                                        <div className="bg-white p-2 rounded border border-slate-200">
                                                                            <div className="flex items-center gap-2 mb-2">
                                                                                <Smartphone size={14} className="text-indigo-500" />
                                                                                <span className="text-xs font-bold text-green-600">جهاز مرتبط</span>
                                                                            </div>
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="inline-flex items-center gap-1 text-[11px] text-gray-700 bg-indigo-50 px-2 py-1 rounded border border-indigo-100">
                                                                                    {student.device_name || student.device_id.slice(0, 12) + '...'}
                                                                                </span>
                                                                                <button
                                                                                    onClick={() => handleUnlinkDevice(student.id, student.device_id, student.device_name || 'الجهاز')}
                                                                                    className="bg-red-50 border border-red-200 text-red-500 hover:bg-red-100 rounded-lg px-2 py-1 text-xs font-medium"
                                                                                    title="فك ارتباط الجهاز"
                                                                                >
                                                                                    فك الارتباط
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-gray-400 italic text-xs">لا يوجد جهاز مرتبط</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )
                                                }
                                            </React.Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    /* GRID VIEW */
                    <div className="p-6 bg-slate-50 min-h-[500px]">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-20 text-gray-500">
                                <Loader2 className="w-10 h-10 animate-spin text-indigo-500 mb-3" />
                                <p>جاري تحميل الكروت...</p>
                            </div>
                        ) : currentStudents.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-gray-500 opacity-60">
                                <Users className="w-16 h-16 mb-4" />
                                <p className="text-lg">لا يوجد طلاب للعرض</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {currentStudents.map((student) => {
                                    const records = student.attendance_records || [];
                                    const present = records.filter(r => r.status === 'present').length;
                                    const attendanceRate = records.length > 0 ? Math.round((present / records.length) * 100) : 0;
                                    const coursesCount = student.enrollments?.filter(e => e.course).length || 0;

                                    let badgeColor = 'bg-gray-100 text-gray-600';
                                    if (attendanceRate >= 75) badgeColor = 'bg-green-100 text-green-700';
                                    else if (attendanceRate >= 50) badgeColor = 'bg-yellow-100 text-yellow-700';
                                    else badgeColor = 'bg-red-100 text-red-700';

                                    const isSelected = selectedStudents.has(student.id);

                                    return (
                                        <div
                                            key={student.id}
                                            className={`bg-white rounded-xl overflow-hidden border transition-all duration-200 hover:shadow-lg group relative ${isSelected ? 'ring-2 ring-indigo-500 border-transparent shadow-md' : 'border-slate-200 shadow-sm'}`}
                                        >

                                            {/* Selection Checkbox (Absolute) */}
                                            <div className="absolute top-3 right-3 z-10">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleSelectStudent(student.id)}
                                                    className="w-5 h-5 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 cursor-pointer shadow-sm bg-white"
                                                />
                                            </div>

                                            {/* Header Banner */}
                                            <div className="h-20 bg-gradient-to-r from-indigo-500 to-purple-600 opacity-90 relative">
                                                <div className="absolute -bottom-10 left-1/2 transform -translate-x-1/2">
                                                    <div className="w-20 h-20 rounded-full border-4 border-white bg-white flex items-center justify-center shadow-md">
                                                        <GraduationCap size={32} className="text-indigo-600" />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Content */}
                                            <div className="pt-12 pb-6 px-6 text-center">
                                                <h3 className="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors truncate">
                                                    {formatStudentName(student.name)}
                                                </h3>
                                                <p className="text-sm text-gray-500 font-mono mb-4">{student.university_id}</p>

                                                {/* Stats Grid */}
                                                <div className="grid grid-cols-3 gap-2 mb-6 w-full bg-slate-50 p-3 rounded-lg border border-slate-100">
                                                    <div className="text-center border-l border-slate-200 pl-1">
                                                        <span className="block text-[10px] text-slate-500">الحضور</span>
                                                        <span className={`block font-bold mt-1 text-sm ${attendanceRate >= 75 ? 'text-green-600' : 'text-red-500'}`}>
                                                            {attendanceRate}%
                                                        </span>
                                                    </div>
                                                    <div className="text-center border-l border-slate-200 pl-1">
                                                        <span className="block text-[10px] text-slate-500">الأجهزة</span>
                                                        <span className="block font-bold text-slate-800 mt-1 text-sm">
                                                            {[...new Set(records.filter(r => r.device_id).map(r => r.device_id))].length}
                                                        </span>
                                                    </div>
                                                    <div className="text-center">
                                                        <span className="block text-[10px] text-slate-500">المواد</span>
                                                        <span className="block font-bold text-slate-800 mt-1 text-sm">{coursesCount}</span>
                                                    </div>
                                                </div>

                                                {/* Action Button */}
                                                <button
                                                    onClick={() => setSelectedStudent(student)}
                                                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-indigo-200 text-indigo-700 font-medium rounded-lg hover:bg-indigo-50 hover:border-indigo-300 transition-colors shadow-sm"
                                                >
                                                    <FileText size={18} />
                                                    عرض التقرير المفصل
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Pagination */}
            {
                totalCount > ITEMS_PER_PAGE && (
                    <div className="bg-white px-4 py-3 border-t border-gray-200 flex items-center justify-between sm:px-6">
                        <div className="flex-1 flex justify-between sm:hidden">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                            >
                                السابق
                            </button>
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                            >
                                التالي
                            </button>
                        </div>
                        <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                            <div>
                                <p className="text-sm text-gray-700">
                                    عرض <span className="font-medium">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> إلى <span className="font-medium">{Math.min(currentPage * ITEMS_PER_PAGE, totalCount)}</span> من <span className="font-medium">{totalCount}</span> طالب
                                </p>
                            </div>
                            <div>
                                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                                    <button
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                        disabled={currentPage === 1}
                                        className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        السابق
                                    </button>

                                    {/* Smart Pagination Logic */}
                                    {(() => {
                                        const pageNumbers = [];
                                        const maxVisiblePages = 5;

                                        if (totalPages <= maxVisiblePages) {
                                            for (let i = 1; i <= totalPages; i++) {
                                                pageNumbers.push(i);
                                            }
                                        } else {
                                            pageNumbers.push(1);
                                            let startPage = Math.max(2, currentPage - 1);
                                            let endPage = Math.min(totalPages - 1, currentPage + 1);

                                            if (currentPage <= 3) {
                                                endPage = Math.min(totalPages - 1, 4);
                                            }
                                            if (currentPage >= totalPages - 2) {
                                                startPage = Math.max(2, totalPages - 3);
                                            }

                                            if (startPage > 2) {
                                                pageNumbers.push('...');
                                            }
                                            for (let i = startPage; i <= endPage; i++) {
                                                pageNumbers.push(i);
                                            }
                                            if (endPage < totalPages - 1) {
                                                pageNumbers.push('...');
                                            }
                                            pageNumbers.push(totalPages);
                                        }

                                        return pageNumbers.map((page, index) => (
                                            <button
                                                key={index}
                                                onClick={() => typeof page === 'number' ? setCurrentPage(page) : null}
                                                disabled={page === '...'}
                                                className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${page === currentPage
                                                    ? 'z-10 bg-indigo-50 border-indigo-500 text-indigo-600'
                                                    : page === '...'
                                                        ? 'bg-white border-gray-300 text-gray-700 cursor-default'
                                                        : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                                                    }`}
                                            >
                                                {page}
                                            </button>
                                        ));
                                    })()}

                                    <button
                                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                        disabled={currentPage === totalPages}
                                        className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        التالي
                                    </button>
                                </nav>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Student Report Modal */}
            <Modal isOpen={!!selectedStudent} onClose={() => setSelectedStudent(null)}>
                {selectedStudent && (
                    <div className="bg-slate-50 min-h-[600px]">
                        {/* 1. Header Section */}
                        <div className="relative bg-gradient-to-r from-indigo-600 to-purple-700 h-40">
                            <div className="absolute -bottom-16 left-1/2 transform -translate-x-1/2 flex flex-col items-center">
                                <div className="w-32 h-32 rounded-full border-4 border-white bg-white shadow-lg flex items-center justify-center mb-3">
                                    <GraduationCap className="w-16 h-16 text-indigo-600" />
                                </div>
                                <h2 className="text-2xl font-bold text-slate-800 mt-2">{formatStudentName(selectedStudent.name)}</h2>
                                <p className="text-slate-500 font-mono dir-ltr">{selectedStudent.university_id}</p>
                            </div>
                        </div>

                        <div className="mt-24 px-8 pb-8">
                            {/* 2. Top Stats Row */}
                            {(() => {
                                // Calculate Overall Stats
                                const allRecords = selectedStudent.attendance_records || [];
                                const totalPresent = allRecords.filter(r => r.status === 'present').length;
                                const totalAbsent = allRecords.filter(r => r.status === 'absent').length;
                                const overallRate = allRecords.length > 0 ? Math.round((totalPresent / allRecords.length) * 100) : 0;
                                const totalCourses = selectedStudent.enrollments?.filter(e => e.course).length || 0;
                                const warningCount = allRecords.length > 0 && overallRate < 75 ? 1 : 0; // Simple logic, can be refined per course

                                const COLORS = ['#4f46e5', '#e2e8f0'];
                                const pieData = [
                                    { name: 'Present', value: overallRate },
                                    { name: 'Remaining', value: 100 - overallRate }
                                ];

                                return (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                                        {/* Attendance Card */}
                                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between">
                                            <div>
                                                <p className="text-slate-500 text-sm font-medium mb-1">نسبة الحضور العامة</p>
                                                <h3 className="text-4xl font-bold text-slate-800">{overallRate}%</h3>
                                                <p className={`text-xs mt-2 font-medium ${overallRate >= 75 ? 'text-green-600' : 'text-red-500'}`}>
                                                    {overallRate >= 75 ? 'أداء ممتاز' : 'يحتاج تحسين'}
                                                </p>
                                            </div>
                                            <div className="h-20 w-20">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <PieChart>
                                                        <Pie
                                                            data={pieData}
                                                            cx="50%"
                                                            cy="50%"
                                                            innerRadius={25}
                                                            outerRadius={35}
                                                            startAngle={90}
                                                            endAngle={-270}
                                                            dataKey="value"
                                                            stroke="none"
                                                        >
                                                            {pieData.map((entry, index) => (
                                                                <Cell key={`cell-${index}`} fill={index === 0 ? (overallRate >= 75 ? '#10b981' : '#ef4444') : '#f1f5f9'} />
                                                            ))}
                                                        </Pie>
                                                    </PieChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </div>

                                        {/* Courses Stats */}
                                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                                                    <BookMarked size={20} />
                                                </div>
                                                <div>
                                                    <p className="text-sm text-slate-500 font-medium">المواد المسجلة</p>
                                                    <h4 className="text-xl font-bold text-slate-800">{totalCourses} مواد</h4>
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-xs text-slate-600">
                                                    <span>محاضرات</span>
                                                    <span className="font-bold">12</span>
                                                </div>
                                                <div className="flex justify-between text-xs text-slate-600">
                                                    <span>سكاشن</span>
                                                    <span className="font-bold">8</span>
                                                </div>
                                                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-2">
                                                    <div className="bg-indigo-500 h-full w-3/4 rounded-full"></div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Absences Stats */}
                                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className="p-2 bg-red-50 text-red-600 rounded-lg">
                                                    <AlertTriangle size={20} />
                                                </div>
                                                <div>
                                                    <p className="text-sm text-slate-500 font-medium">إجمالي الغياب</p>
                                                    <h4 className="text-xl font-bold text-slate-800">{totalAbsent} محاضرات</h4>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 mt-4">
                                                <div className="bg-green-50 p-2 rounded text-center">
                                                    <span className="block text-xs text-green-600 mb-1">حضور</span>
                                                    <span className="font-bold text-green-700">{totalPresent}</span>
                                                </div>
                                                <div className="bg-red-50 p-2 rounded text-center">
                                                    <span className="block text-xs text-red-600 mb-1">غياب</span>
                                                    <span className="font-bold text-red-700">{totalAbsent}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* 3. Detailed Course List */}
                            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <Monitor className="text-indigo-600" size={20} />
                                تفاصيل المواد الدراسية
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {selectedStudent.enrollments && selectedStudent.enrollments.filter(e => e.course).length > 0 ? (
                                    selectedStudent.enrollments
                                        .filter(e => e.course)
                                        .map((enrollment, idx) => {
                                            const courseRecords = selectedStudent.attendance_records?.filter(r => r.course_id === enrollment.course.id) || [];
                                            const present = courseRecords.filter(r => r.status === 'present').length;
                                            const absent = courseRecords.filter(r => r.status === 'absent').length;
                                            const rate = courseRecords.length > 0
                                                ? Math.round((present / courseRecords.length) * 100)
                                                : 0;

                                            return (
                                                <div key={idx} className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
                                                    <div className={`absolute top-0 right-0 w-1.5 h-full ${rate >= 75 ? 'bg-green-500' : 'bg-red-500'}`}></div>

                                                    <div className="flex justify-between items-start mb-4 pl-2">
                                                        <div>
                                                            <h4 className="font-bold text-slate-800 text-lg group-hover:text-indigo-600 transition-colors">{enrollment.course.name}</h4>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-600">{enrollment.course.code}</span>
                                                                <span className="text-xs text-slate-400">3 ساعات معتمدة</span>
                                                            </div>
                                                        </div>
                                                        <div className={`flex flex-col items-center justify-center w-12 h-12 rounded-full ${rate >= 75 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                                                            <span className="text-sm font-bold">{rate}%</span>
                                                        </div>
                                                    </div>

                                                    <div className="bg-slate-50 rounded-lg p-3 grid grid-cols-3 gap-2 text-center text-sm">
                                                        <div>
                                                            <span className="block text-xs text-slate-400 mb-1">إجمالي</span>
                                                            <span className="font-bold text-slate-700">{courseRecords.length}</span>
                                                        </div>
                                                        <div>
                                                            <span className="block text-xs text-green-600 mb-1">حضور</span>
                                                            <span className="font-bold text-green-700">{present}</span>
                                                        </div>
                                                        <div>
                                                            <span className="block text-xs text-red-500 mb-1">غياب</span>
                                                            <span className="font-bold text-red-700">{absent}</span>
                                                        </div>
                                                    </div>

                                                    {/* Progress Bar */}
                                                    <div className="mt-4">
                                                        <div className="flex justify-between text-xs mb-1">
                                                            <span className="text-slate-400">التقدم</span>
                                                            <span className={rate >= 75 ? 'text-green-600' : 'text-red-500'}>{rate >= 75 ? 'آمن' : 'خطر الحرمان'}</span>
                                                        </div>
                                                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-500 ${rate >= 75 ? 'bg-green-500' : 'bg-red-500'}`}
                                                                style={{ width: `${rate}%` }}
                                                            ></div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                ) : (
                                    <div className="col-span-2 py-12 text-center text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
                                        <BookOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
                                        <p>لا يوجد مواد مسجلة لهذا الطالب</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Delete Device Modal */}
            <Modal isOpen={!!deviceToDelete} onClose={() => setDeviceToDelete(null)}>
                <div className="bg-white p-6 max-w-sm w-full mx-auto overflow-hidden">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mb-4 ring-8 ring-red-50/50">
                            <AlertTriangle className="w-7 h-7 text-red-500" />
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 mb-2 font-tajawal">تأكيد حذف الجهاز</h3>
                        <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                            هل أنت متأكد من حذف الجهاز
                            <span className="font-bold text-gray-800 mx-1 dir-ltr font-mono bg-gray-100 px-1.5 py-0.5 rounded text-xs">
                                {deviceToDelete?.deviceName || deviceToDelete?.deviceId?.slice(0, 8)}
                            </span>؟
                            <br />
                            سيؤدي هذا الإجراء إلى فك ارتباط الجهاز بالطالب، مما يسمح له بالتسجيل من جهاز آخر.
                        </p>
                        <div className="flex gap-3 w-full">
                            <button
                                onClick={() => setDeviceToDelete(null)}
                                className="flex-1 px-4 py-2.5 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all text-sm"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={confirmUnlinkDevice}
                                className="flex-1 px-4 py-2.5 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 shadow-sm shadow-red-200 transition-all flex items-center justify-center gap-2 text-sm"
                            >
                                <Trash2 size={16} />
                                حذف الجهاز
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>
        </div >
    );
};

export default StudentsList;
