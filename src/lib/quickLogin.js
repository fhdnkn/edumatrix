import pb from './pocketbase';

/**
 * Generates a 4-digit random code and stores the current session tokens.
 * @returns {Promise<{code: string, error: object}>} The generated code or error.
 */
export const generateQuickLoginCode = async () => {
    try {
        if (!pb.authStore.isValid) {
            throw new Error('Not authenticated');
        }

        let code;
        let isUnique = false;
        let attempts = 0;

        // Try to generate a unique code (max 3 attempts)
        while (!isUnique && attempts < 3) {
            code = Math.floor(1000 + Math.random() * 9000).toString();

            // Check if code exists and is valid (not used and not expired)
            try {
                const existing = await pb.collection('quick_logins').getFullList({
                    filter: `code = "${code}" && used = false && expires_at >= "${new Date().toISOString()}"`,
                });
                if (existing.length === 0) {
                    isUnique = true;
                }
            } catch {
                isUnique = true; // Safe to continue
            }
            attempts++;
        }

        if (!isUnique) {
            throw new Error('Could not generate a unique code. Please try again.');
        }

        // Calculate expiration (e.g., 60 seconds from now)
        const expiresAt = new Date(Date.now() + 60 * 1000).toISOString();

        // Store in database
        await pb.collection('quick_logins').create({
            code,
            auth_token: pb.authStore.token,
            user_id: pb.authStore.record?.id,
            expires_at: expiresAt,
            used: false
        });

        return { code, error: null };
    } catch (error) {
        console.error('Error generating quick login code:', error);
        return { code: null, error };
    }
};

/**
 * Redeems a quick login code to get session tokens.
 * @param {string} code - The 4-digit code.
 * @returns {Promise<{data: object, error: object}>} Session data or error.
 */
export const redeemQuickLoginCode = async (code) => {
    try {
        // Find the quick login record
        const records = await pb.collection('quick_logins').getFullList({
            filter: `code = "${code}" && used = false && expires_at >= "${new Date().toISOString()}"`,
        });

        if (!records || records.length === 0) {
            return { data: null, error: { message: 'Invalid or expired code' } };
        }

        const loginRecord = records[0];

        // Mark as used
        await pb.collection('quick_logins').update(loginRecord.id, {
            used: true
        });

        // Return the auth token and user_id
        return {
            data: {
                auth_token: loginRecord.auth_token,
                user_id: loginRecord.user_id
            },
            error: null
        };
    } catch (error) {
        console.error('Error redeeming quick login code:', error);
        return { data: null, error };
    }
};
