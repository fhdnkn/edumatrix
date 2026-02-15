import pb from '../pocketbase';

/**
 * Fetch a specific system setting by key
 */
export const fetchSetting = async (key) => {
    try {
        const records = await pb.collection('system_settings').getFullList({
            filter: `key = "${key}"`,
        });

        if (records.length === 0) return null;
        return records[0]?.value;
    } catch (error) {
        console.error(`Error fetching setting '${key}':`, error);
        return null;
    }
};

/**
 * Update or Insert a system setting
 */
export const updateSetting = async (key, value) => {
    try {
        // Check if exists
        const existing = await pb.collection('system_settings').getFullList({
            filter: `key = "${key}"`,
        });

        if (existing.length > 0) {
            await pb.collection('system_settings').update(existing[0].id, {
                value,
                updated_at: new Date().toISOString()
            });
        } else {
            await pb.collection('system_settings').create({
                key,
                value,
                updated_at: new Date().toISOString()
            });
        }
        return true;
    } catch (error) {
        console.error(`Error updating setting '${key}':`, error);
        throw error;
    }
};

/**
 * Upload an asset file
 */
export const uploadAsset = async (file, path) => {
    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('name', `${path}-${Date.now()}`);

        const record = await pb.collection('system_assets').create(formData);

        // Get the file URL
        const url = pb.files.getURL(record, record.file);
        return url;
    } catch (error) {
        console.error('Error uploading asset:', error);
        throw error;
    }
};
