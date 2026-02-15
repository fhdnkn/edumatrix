import pb from './pocketbase';

export const getEffectiveUserId = async () => {
    const user = pb.authStore.record;
    if (!user) return null;

    const impersonatedUserStr = localStorage.getItem('impersonatedUser');
    if (impersonatedUserStr) {
        try {
            const impersonatedUser = JSON.parse(impersonatedUserStr);
            console.log('Using impersonated user ID:', impersonatedUser.id);
            return impersonatedUser.id;
        } catch (e) {
            console.error('Error parsing impersonated user', e);
        }
    }
    return user.id;
};

export const getEffectiveUser = async () => {
    const user = pb.authStore.record;
    if (!user) return null;

    const impersonatedUserStr = localStorage.getItem('impersonatedUser');
    if (impersonatedUserStr) {
        try {
            return JSON.parse(impersonatedUserStr);
        } catch (e) {
            console.error('Error parsing impersonated user', e);
        }
    }
    return user;
};
