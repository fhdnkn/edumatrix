// Check if running in Electron
export const isElectron = () => {
    // Check for window.electronAPI (exposed via preload)
    if (typeof window !== 'undefined' && window.electronAPI) {
        return true;
    }

    // Fallback check
    if (typeof window !== 'undefined' &&
        typeof window.process === 'object' &&
        window.process.type === 'renderer') {
        return true;
    }

    return false;
};

// Get Electron API
export const getElectronAPI = () => {
    if (isElectron()) {
        return window.electronAPI;
    }
    return null;
};

// Check network status
export const checkNetworkStatus = async () => {
    const api = getElectronAPI();
    if (api && api.checkNetwork) {
        return await api.checkNetwork();
    }
    // Fallback for web
    return navigator.onLine;
};

// Subscribe to network changes
export const onNetworkChange = (callback) => {
    const api = getElectronAPI();
    if (api && api.onNetworkChange) {
        api.onNetworkChange(callback);
    } else {
        // Fallback for web
        window.addEventListener('online', () => callback(true));
        window.addEventListener('offline', () => callback(false));
    }
};

// Get app version
export const getAppVersion = async () => {
    const api = getElectronAPI();
    if (api && api.getAppVersion) {
        return await api.getAppVersion();
    }
    return '1.0.0'; // Default for web
};

// Get platform
export const getPlatform = async () => {
    const api = getElectronAPI();
    if (api && api.getPlatform) {
        return await api.getPlatform();
    }
    return 'web';
};

// Get asset path - converts absolute paths to relative for Electron
export const getAssetPath = (path) => {
    if (!path) return path;

    // In Electron, convert /path to ./path for file:// protocol
    if (isElectron() && path.startsWith('/')) {
        return '.' + path;
    }

    return path;
};
