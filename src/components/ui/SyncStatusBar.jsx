import React from 'react';
import { Cloud, CloudOff, RefreshCw, Check, AlertCircle, Loader2 } from 'lucide-react';
import { useDatabase } from '../../contexts/DatabaseContext';

const SyncStatusBar = () => {
    const { syncStatus, triggerSync, isElectronApp } = useDatabase();
    const { isSyncing, isOnline, pendingCount, lastMessage } = syncStatus;

    // Don't show in web browser (only in Electron)
    if (!isElectronApp) {
        return null;
    }

    return (
        <div className={`fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-2 rounded-full shadow-lg transition-all duration-300 ${isOnline
                ? 'bg-white border border-gray-200'
                : 'bg-amber-50 border border-amber-200'
            }`}>
            {/* Online/Offline Status */}
            <div className={`flex items-center gap-2 ${isOnline ? 'text-green-600' : 'text-amber-600'}`}>
                {isOnline ? (
                    <Cloud className="w-4 h-4" />
                ) : (
                    <CloudOff className="w-4 h-4" />
                )}
                <span className="text-xs font-medium">
                    {isOnline ? 'متصل' : 'غير متصل'}
                </span>
            </div>

            {/* Pending Count */}
            {pendingCount > 0 && (
                <div className="flex items-center gap-1 text-amber-600">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-xs font-medium">
                        {pendingCount} في الانتظار
                    </span>
                </div>
            )}

            {/* Sync Button */}
            {isOnline && (
                <button
                    onClick={triggerSync}
                    disabled={isSyncing}
                    className={`p-1.5 rounded-full transition-colors ${isSyncing
                            ? 'bg-indigo-100 text-indigo-600'
                            : 'hover:bg-gray-100 text-gray-500 hover:text-indigo-600'
                        }`}
                    title={isSyncing ? 'جاري المزامنة...' : 'مزامنة الآن'}
                >
                    {isSyncing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : pendingCount > 0 ? (
                        <RefreshCw className="w-4 h-4" />
                    ) : (
                        <Check className="w-4 h-4 text-green-500" />
                    )}
                </button>
            )}

            {/* Last Message (tooltip on hover) */}
            {lastMessage && (
                <span className="text-xs text-gray-500 hidden group-hover:block">
                    {lastMessage}
                </span>
            )}
        </div>
    );
};

export default SyncStatusBar;
