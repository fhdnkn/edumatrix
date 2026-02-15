import React from 'react';

const ControlWork = () => {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">اعمال الكنترول</h1>
                    <p className="text-slate-500 mt-1">إدارة وتنظيم أعمال الكنترول والتصحيح</p>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">محتوى اعمال الكنترول قيد التطوير</h3>
                <p className="text-gray-500 max-w-sm mx-auto">سيتم إضافة نظام أعمال الكنترول الكامل قريباً</p>
            </div>
        </div>
    );
};

export default ControlWork;
