import PocketBase from 'pocketbase';

// PocketBase configuration
const pbUrl = import.meta.env.VITE_POCKETBASE_URL || 'http://localhost:8090';

const pb = new PocketBase(pbUrl);

// Disable auto-cancellation to avoid issues with concurrent requests
pb.autoCancellation(false);

// Helper function to get current user
export const getCurrentUser = () => {
    return pb.authStore.record;
};

// Helper function to check if user is authenticated
export const isAuthenticated = () => {
    return pb.authStore.isValid;
};

// Listen for auth changes
pb.authStore.onChange((token, record) => {
    if (record) {
        console.log('✓ Auth state changed: Logged in');
    } else {
        console.log('✓ Auth state changed: Logged out');
    }
});

export { pb };
export default pb;
