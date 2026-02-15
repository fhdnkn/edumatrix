import React, { useState, useEffect, useRef } from 'react';
import { FolderOpen, Plus, Calendar, BookOpen, Building, GraduationCap } from 'lucide-react';
import { fetchCourses } from '../../lib/api/courses';
import CustomSelect from '../../components/ui/CustomSelect';
import { getEffectiveUserId } from '../../lib/impersonation';
import { saveToCache, loadFromCache } from '../../utils/cache';
import { useData } from '../../contexts/DataContext';

const CourseFile = () => {
    const { courses: globalCourses, loadCourses: loadGlobalCourses } = useData();
    const initialLoadDone = useRef(false);

    const [courses, setCourses] = useState([]);
    const [selectedCourseId, setSelectedCourseId] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (initialLoadDone.current) return;

        const initCourses = async () => {
            // Use global courses if available (prevents reload on navigation)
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
                if (data && data.length > 0) {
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

    const selectedCourse = courses.find(c => c.id === selectedCourseId);

    const renderContent = () => {
        return (
            <div className="p-8">
                <div className="mb-8">
                    <h2 className="text-center text-2xl font-bold text-slate-800 mb-6 pb-2 border-b-2 border-slate-800 inline-block mx-auto block w-fit">
                        Course File
                    </h2>
                </div>

                {/* Course Information Form */}
                <div className="max-w-4xl mx-auto border-2 border-slate-800">
                    {/* Row 1 */}
                    <div className="grid grid-cols-2 border-b border-slate-800">
                        <div className="p-3 border-r border-slate-800">
                            <label className="text-sm font-semibold text-slate-700">Academic year :</label>
                            <input
                                type="text"
                                className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                placeholder=""
                            />
                        </div>
                        <div className="p-3">
                            <label className="text-sm font-semibold text-slate-700">Semester :</label>
                            <input
                                type="text"
                                className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                placeholder=""
                            />
                        </div>
                    </div>

                    {/* Row 2 */}
                    <div className="grid grid-cols-2 border-b border-slate-800">
                        <div className="p-3 border-r border-slate-800">
                            <label className="text-sm font-semibold text-slate-700">Course Name:</label>
                            <input
                                type="text"
                                className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                placeholder=""
                            />
                        </div>
                        <div className="p-3">
                            <label className="text-sm font-semibold text-slate-700">Course Code:</label>
                            <input
                                type="text"
                                className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                placeholder=""
                            />
                        </div>
                    </div>

                    {/* Row 3 */}
                    <div className="grid grid-cols-2">
                        <div className="p-3 border-r border-slate-800">
                            <label className="text-sm font-semibold text-slate-700">Department:</label>
                            <input
                                type="text"
                                className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                placeholder="Business Technology"
                            />
                        </div>
                        <div className="p-3">
                            <label className="text-sm font-semibold text-slate-700">level:</label>
                            <input
                                type="text"
                                className="w-full mt-1 px-2 py-1 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                placeholder=""
                            />
                        </div>
                    </div>
                </div>

                {/* Content Area */}
                <div className="mt-8 text-center py-12">
                    <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FolderOpen className="w-10 h-10 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-700 mb-2">ملف المقرر</h3>
                    <p className="text-slate-500 mb-6">
                        سيتم إضافة محتوى ملف المقرر هنا قريباً
                    </p>
                    <button className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors font-medium flex items-center gap-2 mx-auto">
                        <Plus className="w-5 h-5" />
                        إضافة محتوى جديد
                    </button>
                </div>
            </div>
        );
    };

    if (loading) {
        return <div className="p-8 text-center text-slate-500">جاري التحميل...</div>;
    }

    return (
        <div className="space-y-6 p-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-amber-50 rounded-lg flex items-center justify-center">
                        <FolderOpen className="w-6 h-6 text-amber-600" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800">ملف المقرر</h2>
                        <p className="text-slate-500">إدارة وثائق ومحتوى المقرر الدراسي</p>
                    </div>
                </div>

                <div className="w-full md:w-64">
                    <CustomSelect
                        value={selectedCourseId}
                        onChange={setSelectedCourseId}
                        options={courses.map(c => ({ value: c.id, label: c.name }))}
                        placeholder="اختر المقرر"
                    />
                </div>
            </div>

            {/* Content Box */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm min-h-[400px]">
                {renderContent()}
            </div>
        </div>
    );
};

export default CourseFile;

