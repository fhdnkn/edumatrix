import React from 'react';

const LectureSchedule = () => {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">جداول المحاضرات</h1>
                    <p className="text-slate-500 mt-1">إدارة وإنشاء جداول المحاضرات الدراسية</p>
                </div>
                <button className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">
                    إنشاء جدول جديد
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">لا توجد جداول محاضرات حالياً</h3>
                <p className="text-gray-500 max-w-sm mx-auto">ابدأ بإنشاء جدول محاضرات جديد للفصل الدراسي الحالي</p>
            </div>
        </div>
    );
};

export default LectureSchedule;
