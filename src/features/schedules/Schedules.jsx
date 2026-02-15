import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import clsx from 'clsx';
import LectureSchedule from './LectureSchedule';
import MidtermSchedule from './MidtermSchedule';
import FinalSchedule from './FinalSchedule';

const Schedules = () => {
    const [activeTab, setActiveTab] = useState('lectures');

    const tabs = [
        { id: 'lectures', label: 'جداول المحاضرات' },
        { id: 'midterm', label: 'جداول الميدتيرم' },
        { id: 'final', label: 'جداول الفاينل' },
    ];

    const renderTabContent = () => {
        switch (activeTab) {
            case 'lectures':
                return <LectureSchedule />;
            case 'midterm':
                return <MidtermSchedule />;
            case 'final':
                return <FinalSchedule />;
            default:
                return null;
        }
    };

    return (
        <div className="space-y-6 p-6">
            <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-indigo-50 rounded-lg flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-indigo-600" />
                </div>
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">إنشاء الجداول</h2>
                    <p className="text-slate-500">إدارة وإنشاء جداول المحاضرات والاختبارات</p>
                </div>
            </div>

            <div className="space-y-6">
                {/* Tabs */}
                <div className="bg-white rounded-xl border border-slate-200 px-4">
                    <nav className="flex items-center gap-8" dir="rtl">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={clsx(
                                    "py-4 text-sm font-medium border-b-2 transition-all duration-200 whitespace-nowrap",
                                    activeTab === tab.id
                                        ? "border-indigo-600 text-indigo-600"
                                        : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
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

export default Schedules;
