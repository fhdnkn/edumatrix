/**
 * Device Fingerprinting Utility
 * Generates a unique fingerprint for each device based on hardware/software characteristics
 * This fingerprint persists across different browsers on the same device
 */

/**
 * Generate a hash from a string (simple DJB2 algorithm)
 */
function hashString(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) + hash) + str.charCodeAt(i);
    }
    return hash >>> 0; // Convert to unsigned 32-bit integer
}

/**
 * Get Canvas fingerprint (GPU/rendering signature)
 */
function getCanvasFingerprint() {
    try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        // Draw text with specific styling
        ctx.textBaseline = 'top';
        ctx.font = '14px "Arial"';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#f60';
        ctx.fillRect(125, 1, 62, 20);
        ctx.fillStyle = '#069';
        ctx.fillText('EduMatrix 🎓', 2, 15);
        ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
        ctx.fillText('EduMatrix 🎓', 4, 17);

        return canvas.toDataURL();
    } catch (e) {
        return 'canvas-error';
    }
}

/**
 * Generate a unique device fingerprint
 * @returns {string} A unique device identifier
 */
export function generateDeviceFingerprint() {
    const components = [];

    // 1. Screen characteristics
    components.push(`screen:${screen.width}x${screen.height}x${screen.colorDepth}`);
    components.push(`avail:${screen.availWidth}x${screen.availHeight}`);

    // 2. Timezone
    components.push(`tz:${Intl.DateTimeFormat().resolvedOptions().timeZone}`);
    components.push(`offset:${new Date().getTimezoneOffset()}`);

    // 3. Language
    components.push(`lang:${navigator.language || navigator.userLanguage}`);

    // 4. Platform
    components.push(`platform:${navigator.platform}`);

    // 5. Hardware concurrency (CPU cores)
    components.push(`cores:${navigator.hardwareConcurrency || 'unknown'}`);

    // 6. Device memory (if available)
    if (navigator.deviceMemory) {
        components.push(`mem:${navigator.deviceMemory}`);
    }

    // 7. Touch support
    components.push(`touch:${navigator.maxTouchPoints || 0}`);

    // 8. Canvas fingerprint
    components.push(`canvas:${hashString(getCanvasFingerprint())}`);

    // 9. User Agent (partial - platform info only)
    const ua = navigator.userAgent;
    const platformMatch = ua.match(/(Android|iPhone|iPad|iPod|Mac|Win|Linux)/i);
    if (platformMatch) {
        components.push(`ua_platform:${platformMatch[0]}`);
    }

    // Combine all components and hash them
    const fingerprintString = components.join('|');
    const fingerprintHash = hashString(fingerprintString);

    // Return a readable format: fp_[hash]_[timestamp_suffix]
    return `fp_${fingerprintHash}`;
}

/**
 * Get or create a persistent device fingerprint
 * Tries localStorage first, then generates new one with a Unique Random Component
 * @returns {string} Device fingerprint
 */
export function getDeviceFingerprint() {
    const STORAGE_KEY = 'device_fingerprint';

    // Try to get from localStorage first
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            return stored;
        }
    } catch (e) {
        console.warn('localStorage not available for fingerprint storage');
    }

    // Generate hardware-based fingerprint
    const hardwareFingerprint = generateDeviceFingerprint();

    // Generate a Random UUID component to distinguish identical devices
    // This is crucial for mass-produced phones (e.g. 50 students with iPhone 13)
    const randomUuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });

    // Combine hardware hash + random ID
    const uniqueFingerprint = `${hardwareFingerprint}_uid_${randomUuid}`;

    // Try to store it
    try {
        localStorage.setItem(STORAGE_KEY, uniqueFingerprint);
    } catch (e) {
        console.warn('Could not store fingerprint in localStorage');
    }

    return uniqueFingerprint;
}
