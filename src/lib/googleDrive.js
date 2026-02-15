// Google Drive API Helper
// This module handles Google Drive authentication and file operations
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/drive.file';

// Course file folder structure (17 folders)
export const COURSE_FILE_FOLDERS = [
    'Course Specification',
    'Essential Book of the Course',
    'Course and Sections Materials',
    'Marks of Classwork Items',
    'Classwork and self learning activities',
    'Sample of Students Work',
    'Quizzes and their Model Answers',
    'Midterm and Model Answer',
    'Classwork marks of the students',
    'Final Exam and Model Answer',
    'Final Exam Evaluation',
    'Marks of the student in the Course',
    'Report on course grade statistics',
    'Course Report',
    'Evaluation of internal - External',
    'Results of Students course evaluation',
    'LMS'
];

// Initialize Google API
let gapiLoaded = false;
let gisLoaded = false;
let tokenClient = null;
let accessToken = null;

// Load Google API script
export const loadGoogleAPI = () => {
    return new Promise((resolve, reject) => {
        // Check if already loaded
        if (gapiLoaded && gisLoaded) {
            resolve();
            return;
        }

        // Load GAPI
        const gapiScript = document.createElement('script');
        gapiScript.src = 'https://apis.google.com/js/api.js';
        gapiScript.onload = () => {
            window.gapi.load('client', async () => {
                await window.gapi.client.init({
                    discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'],
                });
                gapiLoaded = true;
                checkAllLoaded(resolve);
            });
        };
        gapiScript.onerror = reject;
        document.body.appendChild(gapiScript);

        // Load GIS (Google Identity Services)
        const gisScript = document.createElement('script');
        gisScript.src = 'https://accounts.google.com/gsi/client';
        gisScript.onload = () => {
            gisLoaded = true;
            checkAllLoaded(resolve);
        };
        gisScript.onerror = reject;
        document.body.appendChild(gisScript);
    });
};

const checkAllLoaded = (resolve) => {
    if (gapiLoaded && gisLoaded) {
        initTokenClient();
        resolve();
    }
};

// Try to restore token from localStorage
const restoreToken = () => {
    const savedToken = localStorage.getItem('googleDriveToken');
    const savedExpiry = localStorage.getItem('googleDriveTokenExpiry');

    if (savedToken && savedExpiry) {
        const expiryTime = parseInt(savedExpiry, 10);
        // Check if token is still valid (with 5 minute buffer)
        if (Date.now() < expiryTime - 300000) {
            accessToken = savedToken;
            return true;
        } else {
            // Token expired, clear it
            localStorage.removeItem('googleDriveToken');
            localStorage.removeItem('googleDriveTokenExpiry');
        }
    }
    return false;
};

// Save token to localStorage
const saveToken = (token, expiresIn = 3600) => {
    accessToken = token;
    // expiresIn is in seconds, convert to milliseconds and add to current time
    const expiryTime = Date.now() + (expiresIn * 1000);
    localStorage.setItem('googleDriveToken', token);
    localStorage.setItem('googleDriveTokenExpiry', expiryTime.toString());
};

// Clear token from localStorage
const clearToken = () => {
    accessToken = null;
    localStorage.removeItem('googleDriveToken');
    localStorage.removeItem('googleDriveTokenExpiry');
};

// Initialize token client
const initTokenClient = () => {
    // Try to restore saved token first
    restoreToken();

    tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: GOOGLE_SCOPES,
        callback: (response) => {
            if (response.access_token) {
                saveToken(response.access_token, response.expires_in || 3600);
            }
        },
    });
};

// Request access token (triggers Google login popup)
export const requestGoogleAccess = () => {
    return new Promise((resolve, reject) => {
        if (!tokenClient) {
            reject(new Error('Google API not loaded'));
            return;
        }

        tokenClient.callback = (response) => {
            if (response.error) {
                reject(new Error(response.error));
            } else {
                saveToken(response.access_token, response.expires_in || 3600);
                resolve(response.access_token);
            }
        };

        // Use 'select_account' instead of 'consent' to allow silent refresh
        tokenClient.requestAccessToken({ prompt: '' });
    });
};

// Check if user is connected to Google Drive
export const isGoogleConnected = () => {
    // Try to restore token if not in memory
    if (!accessToken) {
        restoreToken();
    }
    return !!accessToken;
};

// Get current access token
export const getAccessToken = () => {
    // Try to restore token if not in memory
    if (!accessToken) {
        restoreToken();
    }
    return accessToken;
};

// Revoke access
export const revokeGoogleAccess = () => {
    if (accessToken) {
        window.google.accounts.oauth2.revoke(accessToken, () => {
            clearToken();
        });
    } else {
        clearToken();
    }
};

// Create a folder in Google Drive
export const createFolder = async (folderName, parentId = null) => {
    if (!accessToken) {
        throw new Error('Not connected to Google Drive');
    }

    const metadata = {
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
    };

    if (parentId) {
        metadata.parents = [parentId];
    }

    const response = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(metadata),
    });

    if (!response.ok) {
        throw new Error('Failed to create folder');
    }

    return response.json();
};

// Create course file structure (main folder + 17 subfolders)
export const createCourseFileStructure = async (courseCode, courseName) => {
    if (!accessToken) {
        throw new Error('Not connected to Google Drive');
    }

    // Create main course folder
    const mainFolderName = `${courseCode} - ${courseName} - ملف المقرر`;
    const mainFolder = await createFolder(mainFolderName);

    // Create subfolders
    const subfolders = [];
    for (let i = 0; i < COURSE_FILE_FOLDERS.length; i++) {
        const folderName = `${i + 1}. ${courseCode} ${COURSE_FILE_FOLDERS[i]}`;
        const subfolder = await createFolder(folderName, mainFolder.id);
        subfolders.push({
            id: subfolder.id,
            name: folderName,
            index: i + 1
        });
    }

    return {
        mainFolder: {
            id: mainFolder.id,
            name: mainFolderName,
        },
        subfolders
    };
};

// Upload a file to a specific folder
export const uploadFile = async (file, folderId, fileName = null) => {
    if (!accessToken) {
        throw new Error('Not connected to Google Drive');
    }

    const metadata = {
        name: fileName || file.name,
        parents: [folderId],
    };

    const formData = new FormData();
    formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    formData.append('file', file);

    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
        },
        body: formData,
    });

    if (!response.ok) {
        throw new Error('Failed to upload file');
    }

    return response.json();
};

// List files in a folder
export const listFilesInFolder = async (folderId) => {
    if (!accessToken) {
        throw new Error('Not connected to Google Drive');
    }

    try {
        const response = await fetch(
            `https://www.googleapis.com/drive/v3/files?q='${folderId}'+in+parents+and+trashed=false&fields=files(id,name,mimeType,size,createdTime,webViewLink)`,
            {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                },
            }
        );

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('listFilesInFolder failed:', response.status, errorData);
            throw new Error(`Failed to list files: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
        }

        const data = await response.json();
        return data.files || [];
    } catch (error) {
        console.error('listFilesInFolder error:', error);
        throw error;
    }
};

// Delete a file
export const deleteFile = async (fileId) => {
    if (!accessToken) {
        throw new Error('Not connected to Google Drive');
    }

    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
        method: 'DELETE',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
        },
    });

    if (!response.ok) {
        throw new Error('Failed to delete file');
    }

    return true;
};

// Rename a file or folder
export const renameFile = async (fileId, newName) => {
    if (!accessToken) {
        throw new Error('Not connected to Google Drive');
    }

    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
        method: 'PATCH',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: newName }),
    });

    if (!response.ok) {
        throw new Error('Failed to rename file');
    }

    return response.json();
};

// Get folder link
export const getFolderLink = (folderId) => {
    return `https://drive.google.com/drive/folders/${folderId}`;
};

// Share folder with email
export const shareFolder = async (folderId, email, role = 'writer') => {
    if (!accessToken) {
        throw new Error('Not connected to Google Drive');
    }

    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${folderId}/permissions`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            role: role,
            type: 'user',
            emailAddress: email
        }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'Failed to share folder');
    }

    return response.json();
    return response.json();
};

// Download folder as ZIP
export const downloadFolderAsZip = async (folderId, folderName) => {
    if (!accessToken) throw new Error('Not connected to Google Drive');

    const zip = new JSZip();
    const rootZip = zip.folder(folderName);

    const processFolder = async (currentFolderId, currentZip) => {
        const files = await listFilesInFolder(currentFolderId);

        const promises = files.map(async (file) => {
            if (file.mimeType === 'application/vnd.google-apps.folder') {
                const newFolder = currentZip.folder(file.name);
                await processFolder(file.id, newFolder);
            } else {
                if (!file.mimeType.startsWith('application/vnd.google-apps')) {
                    try {
                        const response = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
                            headers: { 'Authorization': `Bearer ${accessToken}` }
                        });
                        if (response.ok) {
                            const blob = await response.blob();
                            currentZip.file(file.name, blob);
                        }
                    } catch (e) {
                        console.error(`Failed to download file ${file.name}`, e);
                    }
                }
            }
        });
        await Promise.all(promises);
    };

    await processFolder(folderId, rootZip);
    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, `${folderName}.zip`);
};

// Download a file as blob (for regular files)
export const downloadFileAsBlob = async (fileId) => {
    if (!accessToken) throw new Error('Not connected to Google Drive');

    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
    });

    if (!response.ok) {
        throw new Error('Failed to download file');
    }

    return await response.blob();
};

// Export Google Docs files (Docs, Sheets, Slides) as PDF
export const exportGoogleDocAsPdf = async (fileId, mimeType) => {
    if (!accessToken) throw new Error('Not connected to Google Drive');

    // Google Docs files need to be exported
    const response = await fetch(
        `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=application/pdf`,
        {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        }
    );

    if (!response.ok) {
        throw new Error('Failed to export file as PDF');
    }

    return await response.blob();
};

// Get file as PDF blob (handles both regular files and Google Docs)
export const getFileAsPdfBlob = async (fileId, mimeType) => {
    if (!accessToken) throw new Error('Not connected to Google Drive');

    // Google Docs types that need export
    const googleDocsTypes = [
        'application/vnd.google-apps.document',      // Google Docs
        'application/vnd.google-apps.spreadsheet',   // Google Sheets
        'application/vnd.google-apps.presentation',  // Google Slides
    ];

    if (googleDocsTypes.includes(mimeType)) {
        // Export Google Docs as PDF
        return await exportGoogleDocAsPdf(fileId, mimeType);
    } else if (mimeType === 'application/pdf') {
        // Already a PDF, just download it
        return await downloadFileAsBlob(fileId);
    } else {
        // For other file types (images, etc.), download as-is
        return await downloadFileAsBlob(fileId);
    }
};

// Get all subfolders with their files (for separator PDF)
export const getAllFoldersWithFiles = async (mainFolderId) => {
    if (!accessToken) throw new Error('Not connected to Google Drive');

    const result = [];

    // Get all items in main folder
    const items = await listFilesInFolder(mainFolderId);

    // Sort by name to maintain order (folders are numbered like "1. Course Specification")
    const sortedItems = items.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

    for (const item of sortedItems) {
        if (item.mimeType === 'application/vnd.google-apps.folder') {
            // It's a folder, get its contents
            const folderFiles = await listFilesInFolder(item.id);

            // Filter out subfolders (only get files)
            const filesOnly = folderFiles.filter(f =>
                f.mimeType !== 'application/vnd.google-apps.folder'
            );

            result.push({
                folder: {
                    id: item.id,
                    name: item.name
                },
                files: filesOnly.sort((a, b) => a.name.localeCompare(b.name))
            });
        }
    }

    return result;
};

export default {
    loadGoogleAPI,
    requestGoogleAccess,
    isGoogleConnected,
    getAccessToken,
    revokeGoogleAccess,
    createFolder,
    createCourseFileStructure,
    uploadFile,
    listFilesInFolder,
    deleteFile,
    renameFile,
    getFolderLink,
    shareFolder,
    downloadFolderAsZip,
    downloadFileAsBlob,
    exportGoogleDocAsPdf,
    getFileAsPdfBlob,
    getAllFoldersWithFiles,
    COURSE_FILE_FOLDERS
};
