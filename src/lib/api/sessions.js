import pb from '../pocketbase';

/**
 * Fetch all sessions for a specific course
 */
export const fetchSessions = async (courseId) => {
    try {
        const data = await pb.collection('sessions_metadata').getFullList({
            filter: `course_id = "${courseId}"`,
            sort: '-date',
        });
        return data || [];
    } catch (error) {
        console.error('Error fetching sessions:', error);
        throw error;
    }
};

/**
 * Create a new session
 */
export const createSession = async (sessionData) => {
    try {
        const data = await pb.collection('sessions_metadata').create({
            course_id: sessionData.course_id,
            type: sessionData.type,
            session_number: sessionData.session_number,
            date: sessionData.date,
            status: sessionData.status || 'active',
            reason: sessionData.reason || null,
            duration_minutes: sessionData.duration_minutes || null
        });
        return data;
    } catch (error) {
        console.error('Error creating session:', error);
        throw error;
    }
};

/**
 * Update a session
 */
export const updateSession = async (sessionId, updates) => {
    try {
        const data = await pb.collection('sessions_metadata').update(sessionId, updates);
        return data;
    } catch (error) {
        console.error('Error updating session:', error);
        throw error;
    }
};

/**
 * Cancel a session
 */
export const cancelSession = async (sessionId, reason) => {
    try {
        const data = await pb.collection('sessions_metadata').update(sessionId, {
            status: 'cancelled',
            reason: reason
        });
        return data;
    } catch (error) {
        console.error('Error cancelling session:', error);
        throw error;
    }
};

/**
 * Delete a session
 */
export const deleteSession = async (sessionId) => {
    try {
        await pb.collection('sessions_metadata').delete(sessionId);
        return true;
    } catch (error) {
        console.error('Error deleting session:', error);
        throw error;
    }
};

/**
 * Get a specific session
 */
export const getSession = async (courseId, sessionType, sessionNumber) => {
    try {
        const records = await pb.collection('sessions_metadata').getFullList({
            filter: `course_id = "${courseId}" && type = "${sessionType}" && session_number = ${sessionNumber}`,
        });
        return records.length > 0 ? records[0] : null;
    } catch (error) {
        console.error('Error getting session:', error);
        return null;
    }
};

/**
 * Uncancel a session (restore to active)
 */
export const uncancelSession = async (sessionId) => {
    try {
        const data = await pb.collection('sessions_metadata').update(sessionId, {
            status: 'active',
            reason: null
        });
        return data;
    } catch (error) {
        console.error('Error uncancelling session:', error);
        throw error;
    }
};

/**
 * Create or update session (upsert based on course_id, type, session_number)
 */
export const upsertSession = async (sessionData) => {
    try {
        const existing = await getSession(
            sessionData.course_id,
            sessionData.type,
            sessionData.session_number
        );

        if (existing) {
            return await updateSession(existing.id, {
                status: sessionData.status,
                reason: sessionData.reason,
                date: sessionData.date
            });
        } else {
            return await createSession(sessionData);
        }
    } catch (error) {
        console.error('Error upserting session:', error);
        throw error;
    }
};
