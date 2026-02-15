import pb from '../pocketbase';

/**
 * Create a new notification
 */
export const createNotification = async (notification) => {
    const user = pb.authStore.record;
    if (!user) {
        throw new Error('User not authenticated');
    }

    const insertData = {
        title: notification.title,
        message: notification.message,
        type: notification.type,
        target_user_id: notification.targetUserId || null,
        created_by: user.id,
        is_active: true
    };

    if (notification.expiresAt && notification.expiresAt.trim()) {
        insertData.expires_at = notification.expiresAt;
    }

    const data = await pb.collection('notifications').create(insertData);
    return data;
};

/**
 * Fetch active notifications for the current user
 */
export const fetchActiveNotifications = async () => {
    const user = pb.authStore.record;
    if (!user) {
        throw new Error('User not authenticated');
    }

    const now = new Date().toISOString();

    // Get all active notifications (general + personal)
    const notifications = await pb.collection('notifications').getFullList({
        filter: `is_active = true && (target_user_id = "" || target_user_id = "${user.id}") && (expires_at = "" || expires_at >= "${now}")`,
        sort: '-created',
    });

    // Get read and snooze status
    let statusRecords = [];
    try {
        statusRecords = await pb.collection('user_notifications_read').getFullList({
            filter: `user_id = "${user.id}"`,
        });
    } catch { /* no status records */ }

    const readNotificationIds = new Set();
    const snoozedNotificationIds = new Set();
    const nowDate = new Date();

    (statusRecords || []).forEach(r => {
        if (r.read_at) {
            readNotificationIds.add(r.notification_id);
        }
        if (r.snoozed_until && new Date(r.snoozed_until) > nowDate) {
            snoozedNotificationIds.add(r.notification_id);
        }
    });

    const enrichedNotifications = (notifications || []).map(notif => ({
        ...notif,
        isRead: readNotificationIds.has(notif.id),
        isSnoozed: snoozedNotificationIds.has(notif.id)
    }));

    return enrichedNotifications.filter(n => !n.isRead && !n.isSnoozed);
};

/**
 * Snooze a notification for a number of days
 */
export const snoozeNotification = async (notificationId, days = 2) => {
    const user = pb.authStore.record;
    if (!user) throw new Error('User not authenticated');

    const snoozedUntil = new Date();
    snoozedUntil.setDate(snoozedUntil.getDate() + days);

    // Check if status record exists
    const existing = await pb.collection('user_notifications_read').getFullList({
        filter: `user_id = "${user.id}" && notification_id = "${notificationId}"`,
    });

    if (existing.length > 0) {
        await pb.collection('user_notifications_read').update(existing[0].id, {
            snoozed_until: snoozedUntil.toISOString()
        });
    } else {
        await pb.collection('user_notifications_read').create({
            user_id: user.id,
            notification_id: notificationId,
            snoozed_until: snoozedUntil.toISOString()
        });
    }
};

/**
 * Mark a notification as read
 */
export const markNotificationAsRead = async (notificationId) => {
    const user = pb.authStore.record;
    if (!user) {
        throw new Error('User not authenticated');
    }

    const existing = await pb.collection('user_notifications_read').getFullList({
        filter: `user_id = "${user.id}" && notification_id = "${notificationId}"`,
    });

    if (existing.length > 0) {
        const data = await pb.collection('user_notifications_read').update(existing[0].id, {
            read_at: new Date().toISOString()
        });
        return data;
    } else {
        const data = await pb.collection('user_notifications_read').create({
            notification_id: notificationId,
            user_id: user.id,
            read_at: new Date().toISOString()
        });
        return data;
    }
};

/**
 * Delete a notification (only by creator)
 */
export const deleteNotification = async (notificationId) => {
    await pb.collection('notifications').delete(notificationId);
    return true;
};

/**
 * Fetch all users (for targeting specific users)
 */
export const fetchAllUsers = async () => {
    try {
        const data = await pb.collection('profiles').getFullList({
            sort: 'full_name',
        });
        return data || [];
    } catch (error) {
        console.error('Error fetching users:', error);
        return [];
    }
};

/**
 * Fetch notifications created by current user (for management)
 */
export const fetchMyNotifications = async () => {
    const user = pb.authStore.record;
    if (!user) {
        throw new Error('User not authenticated');
    }

    const data = await pb.collection('notifications').getFullList({
        filter: `created_by = "${user.id}"`,
        sort: '-created',
    });

    return data || [];
};
