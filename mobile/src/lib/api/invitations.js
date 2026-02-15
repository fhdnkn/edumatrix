import { supabase } from '../supabase';

/**
 * Send a course invitation to a user
 * @param {string} courseId - The course ID
 * @param {string} inviteeEmail - The email of the user to invite
 * @returns {Promise} The created invitation
 */
export const sendCourseInvitation = async (courseId, inviteeEmail) => {
    // 1. Check if user exists in the system (using profiles table)
    const { data: user, error: userError } = await supabase
        .from('profiles')
        .select('id, email, full_name')
        .eq('email', inviteeEmail)
        .single();

    if (userError || !user) {
        throw new Error('هذا المستخدم غير موجود في النظام');
    }

    // 2. Get current user
    const { data: { user: currentUser } } = await supabase.auth.getUser();

    if (!currentUser) {
        throw new Error('يجب تسجيل الدخول أولاً');
    }

    // 3. Check if user is inviting themselves
    if (user.id === currentUser.id) {
        throw new Error('لا يمكنك دعوة نفسك');
    }

    // 4. Check if already a collaborator
    const { data: existingCollab } = await supabase
        .from('course_collaborators')
        .select('*')
        .eq('course_id', courseId)
        .eq('user_id', user.id)
        .single();

    if (existingCollab) {
        throw new Error('هذا المستخدم مشارك في المقرر بالفعل');
    }

    // 5. Check if already has a pending invitation
    const { data: existingInvite } = await supabase
        .from('course_invitations')
        .select('*')
        .eq('course_id', courseId)
        .eq('invitee_id', user.id)
        .eq('status', 'pending')
        .single();

    if (existingInvite) {
        throw new Error('تم إرسال دعوة لهذا المستخدم مسبقاً');
    }

    // 6. Create invitation
    const { data, error } = await supabase
        .from('course_invitations')
        .insert({
            course_id: courseId,
            inviter_id: currentUser.id,
            invitee_id: user.id,
            status: 'pending'
        })
        .select()
        .single();

    if (error) throw error;
    return data;
};

/**
 * Fetch all pending invitations for the current user
 * @returns {Promise<Array>} Array of pending invitations
 */
export const fetchPendingInvitations = async () => {
    try {
        // Get current user first
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            console.log('No user logged in, returning empty invitations');
            return [];
        }

        console.log('Fetching invitations for user:', user.id);

        // Fetch invitations
        const { data: invitations, error: invError } = await supabase
            .from('course_invitations')
            .select('*')
            .eq('invitee_id', user.id)
            .eq('status', 'pending')
            .order('created_at', { ascending: false });

        if (invError) {
            console.error('Error fetching invitations:', invError);
            throw invError;
        }

        if (!invitations || invitations.length === 0) {
            console.log('No pending invitations found');
            return [];
        }

        console.log('Raw invitations:', invitations);

        // Manually fetch related data for each invitation
        const enrichedInvitations = await Promise.all(
            invitations.map(async (inv) => {
                try {
                    console.log(`Fetching data for invitation ${inv.id}...`);

                    // Fetch course data
                    console.log(`  Fetching course ${inv.course_id}...`);
                    const { data: course, error: courseError } = await supabase
                        .from('courses')
                        .select('id, name, code, department')
                        .eq('id', inv.course_id)
                        .single();

                    if (courseError) {
                        console.error(`  Course fetch error:`, courseError);
                    } else {
                        console.log(`  Course fetched:`, course);
                    }

                    // Fetch inviter data
                    console.log(`  Fetching inviter ${inv.inviter_id}...`);
                    const { data: inviter, error: inviterError } = await supabase
                        .from('profiles')
                        .select('id, full_name, email')
                        .eq('id', inv.inviter_id)
                        .single();

                    if (inviterError) {
                        console.error(`  Inviter fetch error:`, inviterError);
                    } else {
                        console.log(`  Inviter fetched:`, inviter);
                    }

                    return {
                        ...inv,
                        course: course || null,
                        inviter: inviter || null
                    };
                } catch (err) {
                    console.error(`Error processing invitation ${inv.id}:`, err);
                    return {
                        ...inv,
                        course: null,
                        inviter: null
                    };
                }
            })
        );

        console.log('Enriched invitations:', enrichedInvitations);
        return enrichedInvitations;
    } catch (error) {
        console.error('Error in fetchPendingInvitations:', error);
        console.error('Error details:', error.message, error.stack);
        throw error;
    }
};

/**
 * Respond to a course invitation (accept or reject)
 * @param {string} invitationId - The invitation ID
 * @param {boolean} accept - True to accept, false to reject
 * @returns {Promise<boolean>}
 */
export const respondToInvitation = async (invitationId, accept) => {
    // 1. Fetch the invitation
    const { data: invitation, error: fetchError } = await supabase
        .from('course_invitations')
        .select('*')
        .eq('id', invitationId)
        .single();

    if (fetchError) throw fetchError;

    if (!invitation) {
        throw new Error('الدعوة غير موجودة');
    }

    if (invitation.status !== 'pending') {
        throw new Error('تم الرد على هذه الدعوة مسبقاً');
    }

    // 2. Update invitation status
    const { error: updateError } = await supabase
        .from('course_invitations')
        .update({ status: accept ? 'accepted' : 'rejected' })
        .eq('id', invitationId);

    if (updateError) throw updateError;

    // 3. If accepted, add to collaborators
    if (accept) {
        const { error: collabError } = await supabase
            .from('course_collaborators')
            .insert({
                course_id: invitation.course_id,
                user_id: invitation.invitee_id,
                role: 'collaborator'
            });

        if (collabError) throw collabError;
    }

    return true;
};

/**
 * Fetch all collaborators for a course
 * @param {string} courseId - The course ID
 * @returns {Promise<Array>} Array of collaborators
 */
export const fetchCourseCollaborators = async (courseId) => {
    const { data, error } = await supabase
        .from('course_collaborators')
        .select(`
            *,
            user:profiles!user_id(id, full_name, email)
        `)
        .eq('course_id', courseId)
        .order('added_at', { ascending: false });

    if (error) throw error;
    return data || [];
};

/**
 * Remove a collaborator from a course
 * @param {string} courseId - The course ID
 * @param {string} userId - The user ID to remove
 * @returns {Promise<boolean>}
 */
export const removeCollaborator = async (courseId, userId) => {
    const { error } = await supabase
        .from('course_collaborators')
        .delete()
        .eq('course_id', courseId)
        .eq('user_id', userId);

    if (error) throw error;
    return true;
};

/**
 * Fetch all pending invitations for a specific course (Owner View)
 * @param {string} courseId - The course ID
 * @returns {Promise<Array>} Array of pending invitations with invitee details
 */
export const fetchCourseInvitations = async (courseId) => {
    const { data: invitations, error } = await supabase
        .from('course_invitations')
        .select(`
            *,
            invitee:profiles!invitee_id(id, full_name, email)
        `)
        .eq('course_id', courseId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

    if (error) throw error;
    return invitations || [];
};

/**
 * Cancel a pending invitation (Owner Action)
 * @param {string} invitationId - The invitation ID
 * @returns {Promise<boolean>}
 */
export const cancelCourseInvitation = async (invitationId) => {
    const { error } = await supabase
        .from('course_invitations')
        .delete()
        .eq('id', invitationId);

    if (error) throw error;
    return true;
};
