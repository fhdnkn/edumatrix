import React, { useState, useEffect } from 'react';
import { UserPlus, Check, X, Bell } from 'lucide-react';
import { fetchPendingInvitations, respondToInvitation } from '../lib/api/invitations';

export const InvitationsNotification = () => {
    const [invitations, setInvitations] = useState([]);
    const [loading, setLoading] = useState(false);
    const [responding, setResponding] = useState(null);

    useEffect(() => {
        loadInvitations();

        // Poll for new invitations every 30 seconds
        const interval = setInterval(loadInvitations, 30000);
        return () => clearInterval(interval);
    }, []);

    const loadInvitations = async () => {
        try {
            setLoading(true);
            console.log('Loading invitations...');
            const data = await fetchPendingInvitations();
            console.log('Invitations loaded:', data);
            setInvitations(data);
        } catch (error) {
            console.error('Error loading invitations:', error);
            console.error('Error details:', {
                message: error.message,
                stack: error.stack,
                name: error.name
            });
        } finally {
            setLoading(false);
        }
    };

    const handleResponse = async (invitationId, accept) => {
        try {
            setResponding(invitationId);
            await respondToInvitation(invitationId, accept);

            // Remove from list
            setInvitations(prev => prev.filter(inv => inv.id !== invitationId));

            // Show success message (you can integrate with your notification system)
            console.log(accept ? 'تم قبول الدعوة' : 'تم رفض الدعوة');
        } catch (error) {
            console.error('Error responding to invitation:', error);
            alert(error.message || 'حدث خطأ');
        } finally {
            setResponding(null);
        }
    };

    if (invitations.length === 0) return null;

    // Debug: log invitations to see structure
    console.log('=== InvitationsNotification Debug ===');
    console.log('Invitations count:', invitations.length);
    invitations.forEach((inv, idx) => {
        console.log(`Invitation ${idx}:`, {
            id: inv.id,
            course: inv.course,
            inviter: inv.inviter,
            inviter_full_name: inv.inviter?.full_name,
            inviter_email: inv.inviter?.email
        });
    });

    return (
        <div className="mb-6 space-y-2">
            <div className="flex items-center gap-2 mb-3">
                <Bell className="w-5 h-5 text-green-600" />
                <h3 className="text-sm font-bold text-slate-700">
                    الدعوات المعلقة ({invitations.length})
                </h3>
            </div>

            {invitations.map(inv => (
                <div
                    key={inv.id}
                    className="bg-green-50 border border-green-200 rounded-lg p-4 transition-all hover:shadow-md"
                >
                    <div className="flex items-start gap-3">
                        <div className="flex-shrink-0">
                            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                                <UserPlus className="w-5 h-5 text-green-600" />
                            </div>
                        </div>

                        <div className="flex-1 min-w-0">
                            <p className="text-sm text-slate-700">
                                دعاك <strong className="text-slate-900">{inv.inviter?.full_name || inv.inviter?.email}</strong> للانضمام إلى مقرر
                            </p>
                            <p className="text-sm font-bold text-slate-900 mt-1">
                                {inv.course?.name}
                                {inv.course?.code && (
                                    <span className="text-xs font-normal text-slate-600 mr-2">
                                        ({inv.course.code})
                                    </span>
                                )}
                            </p>
                            {inv.course?.department && (
                                <p className="text-xs text-slate-500 mt-1">
                                    {inv.course.department}
                                </p>
                            )}
                        </div>

                        <div className="flex gap-2 flex-shrink-0">
                            <button
                                onClick={() => handleResponse(inv.id, true)}
                                disabled={responding === inv.id}
                                className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                title="قبول الدعوة"
                            >
                                <Check className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => handleResponse(inv.id, false)}
                                disabled={responding === inv.id}
                                className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                title="رفض الدعوة"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default InvitationsNotification;
