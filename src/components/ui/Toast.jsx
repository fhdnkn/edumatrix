import React, { useEffect } from 'react';
import { CheckCircle, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export const Toast = ({ message, type = 'info', onClose }) => {
    const icons = {
        success: <CheckCircle className="w-8 h-8 text-green-600" />,
        error: <XCircle className="w-8 h-8 text-red-600" />,
        warning: <AlertTriangle className="w-8 h-8 text-amber-600" />,
        info: <Info className="w-8 h-8 text-blue-600" />
    };

    const styles = {
        success: 'bg-green-50 border-green-200 text-green-900',
        error: 'bg-red-50 border-red-200 text-red-900',
        warning: 'bg-amber-50 border-amber-200 text-amber-900',
        info: 'bg-blue-50 border-blue-200 text-blue-900'
    };

    return (
        <div className={`flex items-center gap-5 px-6 py-5 rounded-2xl shadow-2xl border-2 w-full max-w-md animate-in zoom-in-95 slide-in-from-bottom-5 transition-all duration-300 ${styles[type] || styles.info}`}>
            <div className="flex-shrink-0 p-2 bg-white/50 rounded-full backdrop-blur-sm">
                {icons[type] || icons.info}
            </div>
            <p className="flex-1 text-lg font-bold leading-relaxed">{message}</p>
            <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-black/10 transition-colors"
                title="إغلاق Imgui"
            >
                <X className="w-6 h-6 opacity-60" />
            </button>
        </div>
    );
};
