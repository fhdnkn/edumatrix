import React from 'react';

const MidtermSchedule = () => {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">جداول الميدتيرم</h1>
                    <p className="text-slate-500 mt-1">إدارة وإنشاء جداول اختبارات منتصف الفصل</p>
                </div>
                <button className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">
                    إنشاء جدول جديد
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">لا توجد جداول ميدتيرم حالياً</h3>
                <p className="text-gray-500 max-w-sm mx-auto">قم بإنشاء جدول اختبارات الميدتيرم وتوزيعه على الطلاب</p>
            </div>
        </div>
    );
};

export default MidtermSchedule;
