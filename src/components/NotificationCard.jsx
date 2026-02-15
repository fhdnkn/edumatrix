import React from 'react';
import { Bell, User, Check, X, Clock } from 'lucide-react';

const NotificationCard = ({ notification, onMarkAsRead, onDismiss, isReading }) => {
    const isPersonal = notification.type === 'personal';
    const formattedDate = new Date(notification.created_at).toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    const isRead = !!notification.read_at;

    return (
        <div className={`
            border rounded-lg p-4 transition-all hover:shadow-md relative group
            ${isRead
                ? 'bg-slate-50 border-slate-100 opacity-60'
                : isPersonal
                    ? 'bg-purple-50 border-purple-200'
                    : 'bg-indigo-50 border-indigo-200'
            }
        `}>
            <div className="flex items-start gap-3">
                {/* Icon Box */}
                <div className="flex-shrink-0">
                    <div className={`
                        w-10 h-10 rounded-full flex items-center justify-center
                        ${isRead
                            ? 'bg-slate-200 text-slate-500'
                            : isPersonal
                                ? 'bg-purple-100 text-purple-600'
                                : 'bg-indigo-100 text-indigo-600'
                        }
                    `}>
                        {isPersonal ? <User size={20} /> : <Bell size={20} />}
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1 h-6">
                        <h4 className={`font-bold text-sm leading-tight truncate pr-2 ${isRead ? 'text-slate-600' : 'text-slate-900'}`}>
                            {notification.title}
                        </h4>
                    </div>

                    <p className={`text-sm leading-snug overflow-hidden line-clamp-2 ${isRead ? 'text-slate-500' : 'text-slate-700'}`}>
                        {notification.message}
                    </p>

                    <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock size={10} /> {formattedDate}
                    </div>
                </div>

                {/* Actions (Only for Unread) */}
                {!isRead && (
                    <div className="flex gap-2 flex-shrink-0 self-start">
                        <button
                            onClick={() => onMarkAsRead(notification.id)}
                            disabled={isReading}
                            className={`
                                p-2 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed
                                ${isPersonal ? 'bg-purple-600 hover:bg-purple-700' : 'bg-green-600 hover:bg-green-700'}
                            `}
                            title="تحديد كمقروء"
                        >
                            {isReading ? (
                                <span className="block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <Check className="w-4 h-4" />
                            )}
                        </button>

                        <button
                            onClick={() => onDismiss && onDismiss(notification.id)}
                            className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                            title="تذكيري لاحقاً"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default NotificationCard;
