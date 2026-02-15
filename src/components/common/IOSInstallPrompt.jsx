import React, { useState, useEffect } from 'react';
import { X, Share, PlusSquare } from 'lucide-react';

const IOSInstallPrompt = () => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        // Detect iOS
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

        // Detect if already in standalone mode
        const isStandalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;

        // Show if iOS and NOT standalone and hasn't been dismissed recently
        const hasDismissed = localStorage.getItem('iosInstallPromptDismissed');

        if (isIOS && !isStandalone && !hasDismissed) {
            // Delay slightly to let splash screen finish or content load
            const timer = setTimeout(() => setIsVisible(true), 3000);
            return () => clearTimeout(timer);
        }
    }, []);

    const handleDismiss = () => {
        setIsVisible(false);
        // Don't show again for a while (e.g., 7 days)
        // For now, just set a flag. Could use a timestamp for better logic.
        localStorage.setItem('iosInstallPromptDismissed', 'true');
    };

    if (!isVisible) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none pb-safe-area">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/40 pointer-events-auto transition-opacity" onClick={handleDismiss} />

            {/* Modal */}
            <div className="bg-white rounded-t-2xl p-6 w-full max-w-md shadow-2xl transform transition-transform duration-300 ease-out translate-y-0 pointer-events-auto m-2 mb-4 rounded-xl">
                <div className="flex justify-between items-start mb-4">
                    <div className="flex gap-3">
                        <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
                            <img src="/favicon.png" alt="App Icon" className="w-8 h-8 object-contain" />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg text-slate-900">تثبيت التطبيق</h3>
                            <p className="text-sm text-slate-500">للحصول على أفضل تجربة، أضف التطبيق للشاشة الرئيسية</p>
                        </div>
                    </div>
                    <button onClick={handleDismiss} className="text-slate-400 hover:text-slate-600">
                        <X size={20} />
                    </button>
                </div>

                <div className="space-y-4 border-t border-slate-100 pt-4">
                    <div className="flex items-center gap-4">
                        <span className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-sm">1</span>
                        <p className="text-sm text-slate-700">اضغط على زر المشاركة <Share size={16} className="inline mx-1 text-blue-500" /> في الأسفل</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-sm">2</span>
                        <p className="text-sm text-slate-700">اختر <strong>"إضافة إلى الشاشة الرئيسية"</strong> <PlusSquare size={16} className="inline mx-1 text-gray-500" /></p>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-sm">3</span>
                        <p className="text-sm text-slate-700">اضغط على <strong>"إضافة"</strong> في الزاوية العلوية</p>
                    </div>
                </div>

                <button
                    onClick={handleDismiss}
                    className="mt-6 w-full py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 transition-colors"
                >
                    فهمت، سأقوم بذلك الآن
                </button>

                {/* Arrow pointing down to share button for Safari */}
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white rotate-45 transform translate-y-1"></div>
            </div>
        </div>
    );
};

export default IOSInstallPrompt;
