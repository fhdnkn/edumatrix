/**
 * Simple LocalStorage Cache Manager with Expiry
 * 
 * Usage:
 * const data = loadFromCache('my_key');
 * saveToCache('my_key', data, 60); // Cache for 60 minutes
 */

const VALIDITY_DURATION_MINUTES = 60 * 24; // Default: 24 Hours

export const saveToCache = (key, data, durationMinutes = VALIDITY_DURATION_MINUTES) => {
    try {
        const item = {
            value: data,
            expiry: new Date().getTime() + durationMinutes * 60 * 1000,
            timestamp: new Date().getTime()
        };
        localStorage.setItem(key, JSON.stringify(item));
    } catch (error) {
        console.warn('Failed to save to cache', error);
    }
};

export const loadFromCache = (key) => {
    try {
        const itemStr = localStorage.getItem(key);
        if (!itemStr) return null;

        const item = JSON.parse(itemStr);
        const now = new Date().getTime();

        // Check if expired
        if (now > item.expiry) {
            localStorage.removeItem(key);
            return null;
        }

        return item.value;
    } catch (error) {
        console.warn('Failed to load from cache', error);
        return null;
    }
};

export const clearCache = (keyPattern) => {
    if (!keyPattern) {
        localStorage.clear();
        return;
    }

    Object.keys(localStorage).forEach(key => {
        if (key.includes(keyPattern)) {
            localStorage.removeItem(key);
        }
    });
};
