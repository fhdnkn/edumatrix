import pb from '../pocketbase';

/**
 * Send a course invitation to a user
 */
export const sendCourseInvitation = async (courseId, inviteeEmail) => {
    // 1. Check if user exists in the system
    const users = await pb.collection('profiles').getFullList({
        filter: `email = "${inviteeEmail}"`,
    });

    if (users.length === 0) {
        throw new Error('هذا المستخدم غير موجود في النظام');
    }

    const user = users[0];

    // 2. Get current user
    const currentUser = pb.authStore.record;
    if (!currentUser) {
        throw new Error('يجب تسجيل الدخول أولاً');
    }

    // 3. Check if user is inviting themselves
    if (user.id === currentUser.id) {
        throw new Error('لا يمكنك دعوة نفسك');
    }

    // 4. Check if already a collaborator
    try {
        const existingCollab = await pb.collection('course_collaborators').getFullList({
            filter: `course_id = "${courseId}" && user_id = "${user.id}"`,
        });
        if (existingCollab.length > 0) {
            throw new Error('هذا المستخدم مشارك في المقرر بالفعل');
        }
    } catch (e) {
        if (e.message === 'هذا المستخدم مشارك في المقرر بالفعل') throw e;
    }

    // 5. Check if already has a pending invitation
    try {
        const existingInvite = await pb.collection('course_invitations').getFullList({
            filter: `course_id = "${courseId}" && invitee_id = "${user.id}" && status = "pending"`,
        });
        if (existingInvite.length > 0) {
            throw new Error('تم إرسال دعوة لهذا المستخدم مسبقاً');
        }
    } catch (e) {
        if (e.message === 'تم إرسال دعوة لهذا المستخدم مسبقاً') throw e;
    }

    // 6. Create invitation
    const data = await pb.collection('course_invitations').create({
        course_id: courseId,
        inviter_id: currentUser.id,
        invitee_id: user.id,
        status: 'pending'
    });

    return data;
};

/**
 * Fetch all pending invitations for the current user
 */
export const fetchPendingInvitations = async () => {
    try {
        const user = pb.authStore.record;
        if (!user) {
            console.log('No user logged in, returning empty invitations');
            return [];
        }

        console.log('Fetching invitations for user:', user.id);

        const invitations = await pb.collection('course_invitations').getFullList({
            filter: `invitee_id = "${user.id}" && status = "pending"`,
            sort: '-created',
        });

        if (!invitations || invitations.length === 0) {
            console.log('No pending invitations found');
            return [];
        }

        // Manually fetch related data
        const enrichedInvitations = await Promise.all(
            invitations.map(async (inv) => {
                try {
                    // Fetch course data
                    let course = null;
                    try {
                        course = await pb.collection('courses').getOne(inv.course_id);
                    } catch (e) {
                        console.error('Course fetch error:', e);
                    }

                    // Fetch inviter data
                    let inviter = null;
                    try {
                        inviter = await pb.collection('profiles').getOne(inv.inviter_id);
                    } catch (e) {
                        console.error('Inviter fetch error:', e);
                    }

                    return { ...inv, course, inviter };
                } catch (err) {
                    console.error(`Error processing invitation ${inv.id}:`, err);
                    return { ...inv, course: null, inviter: null };
                }
            })
        );

        return enrichedInvitations;
    } catch (error) {
        console.error('Error in fetchPendingInvitations:', error);
        throw error;
    }
};

/**
 * Respond to a course invitation (accept or reject)
 */
export const respondToInvitation = async (invitationId, accept) => {
    // 1. Fetch the invitation
    const invitation = await pb.collection('course_invitations').getOne(invitationId);

    if (!invitation) {
        throw new Error('الدعوة غير موجودة');
    }

    if (invitation.status !== 'pending') {
        throw new Error('تم الرد على هذه الدعوة مسبقاً');
    }

    // 2. Update invitation status
    await pb.collection('course_invitations').update(invitationId, {
        status: accept ? 'accepted' : 'rejected'
    });

    // 3. If accepted, add to collaborators
    if (accept) {
        await pb.collection('course_collaborators').create({
            course_id: invitation.course_id,
            user_id: invitation.invitee_id,
            role: 'collaborator'
        });
    }

    return true;
};

/**
 * Fetch all collaborators for a course
 */
export const fetchCourseCollaborators = async (courseId) => {
    try {
        const data = await pb.collection('course_collaborators').getFullList({
            filter: `course_id = "${courseId}"`,
            expand: 'user_id',
            sort: '-created',
        });

        return (data || []).map(record => ({
            ...record,
            user: record.expand?.user_id || null,
        }));
    } catch (error) {
        console.error('Error fetching collaborators:', error);
        throw error;
    }
};

/**
 * Remove a collaborator from a course
 */
export const removeCollaborator = async (courseId, userId) => {
    const records = await pb.collection('course_collaborators').getFullList({
        filter: `course_id = "${courseId}" && user_id = "${userId}"`,
    });

    for (const record of records) {
        await pb.collection('course_collaborators').delete(record.id);
    }

    return true;
};

/**
 * Fetch all pending invitations for a specific course (Owner View)
 */
export const fetchCourseInvitations = async (courseId) => {
    const data = await pb.collection('course_invitations').getFullList({
        filter: `course_id = "${courseId}" && status = "pending"`,
        expand: 'invitee_id',
        sort: '-created',
    });

    return (data || []).map(record => ({
        ...record,
        invitee: record.expand?.invitee_id || null,
    }));
};

/**
 * Cancel a pending invitation (Owner Action)
 */
export const cancelCourseInvitation = async (invitationId) => {
    await pb.collection('course_invitations').delete(invitationId);
    return true;
};

export const debugFetchCollaborators = async (courseId) => {
    const data = await pb.collection('course_collaborators').getFullList({
        filter: `course_id = "${courseId}"`,
    });
    console.log('[DEBUG] Raw Collaborators:', data);
    return data;
};
