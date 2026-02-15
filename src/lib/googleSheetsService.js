import { appConfig } from '../config/appConfig';

let tokenClient = null;
let accessToken = null;
let gapiLoaded = false;
let gsiLoaded = false;

// Load Google API Script
export const loadGoogleApi = () => {
    return new Promise((resolve, reject) => {
        if (gapiLoaded) {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://apis.google.com/js/api.js';
        script.onload = () => {
            window.gapi.load('client', async () => {
                try {
                    await window.gapi.client.init({
                        discoveryDocs: [
                            'https://sheets.googleapis.com/$discovery/rest?version=v4',
                            'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'
                        ]
                    });
                    gapiLoaded = true;
                    resolve();
                } catch (err) {
                    reject(err);
                }
            });
        };
        script.onerror = reject;
        document.body.appendChild(script);
    });
};

// Load Google Identity Services
export const loadGoogleIdentity = () => {
    return new Promise((resolve, reject) => {
        if (gsiLoaded) {
            resolve();
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.onload = () => {
            gsiLoaded = true;
            resolve();
        };
        script.onerror = reject;
        document.body.appendChild(script);
    });
};

// Initialize Google OAuth
export const initGoogleAuth = async () => {
    await loadGoogleApi();
    await loadGoogleIdentity();

    return new Promise((resolve) => {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: appConfig.google.clientId,
            scope: appConfig.google.scopes.join(' '),
            callback: (response) => {
                if (response.access_token) {
                    accessToken = response.access_token;
                    window.gapi.client.setToken({ access_token: accessToken });
                    resolve(response);
                }
            }
        });
        resolve(tokenClient);
    });
};

// Request access token (triggers Google login popup)
export const requestAccessToken = () => {
    return new Promise((resolve, reject) => {
        if (!tokenClient) {
            reject(new Error('Token client not initialized'));
            return;
        }

        tokenClient.callback = (response) => {
            if (response.error) {
                reject(response);
            } else {
                accessToken = response.access_token;
                window.gapi.client.setToken({ access_token: accessToken });
                resolve(response);
            }
        };

        tokenClient.requestAccessToken({ prompt: 'consent' });
    });
};

// Check if user is authenticated
export const isAuthenticated = () => {
    return !!accessToken;
};

// Get access token
export const getAccessToken = () => {
    return accessToken;
};

// Revoke access token (logout)
export const revokeAccess = () => {
    if (accessToken) {
        window.google.accounts.oauth2.revoke(accessToken, () => {
            accessToken = null;
            window.gapi.client.setToken(null);
        });
    }
};

// Get list of spreadsheets from Drive
export const getSpreadsheetsList = async () => {
    if (!accessToken) {
        throw new Error('Not authenticated');
    }

    try {
        const response = await window.gapi.client.drive.files.list({
            q: "mimeType='application/vnd.google-apps.spreadsheet'",
            fields: 'files(id, name, modifiedTime)',
            orderBy: 'modifiedTime desc',
            pageSize: 50
        });

        return response.result.files || [];
    } catch (err) {
        console.error('Error fetching spreadsheets:', err);
        throw err;
    }
};

// Get spreadsheet data by ID
export const getSpreadsheetData = async (spreadsheetId, range = 'Sheet1') => {
    if (!accessToken) {
        throw new Error('Not authenticated');
    }

    try {
        const response = await window.gapi.client.sheets.spreadsheets.values.get({
            spreadsheetId: spreadsheetId,
            range: range
        });

        return response.result.values || [];
    } catch (err) {
        console.error('Error fetching spreadsheet data:', err);
        throw err;
    }
};

// Get spreadsheet metadata (sheet names, etc.)
export const getSpreadsheetMetadata = async (spreadsheetId) => {
    if (!accessToken) {
        throw new Error('Not authenticated');
    }

    try {
        const response = await window.gapi.client.sheets.spreadsheets.get({
            spreadsheetId: spreadsheetId
        });

        return response.result;
    } catch (err) {
        console.error('Error fetching spreadsheet metadata:', err);
        throw err;
    }
};

// Extract spreadsheet ID from URL
export const extractSpreadsheetId = (url) => {
    const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
};

// Get public spreadsheet data (no auth required)
export const getPublicSpreadsheetData = async (spreadsheetId, sheetName = 'Sheet1') => {
    const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;

    try {
        const response = await fetch(url);
        const text = await response.text();

        // Parse the JSONP response
        const jsonMatch = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*?)\);/);
        if (!jsonMatch) {
            throw new Error('Invalid response format');
        }

        const data = JSON.parse(jsonMatch[1]);

        if (data.status !== 'ok') {
            throw new Error(data.errors?.[0]?.message || 'Error fetching data');
        }

        // Convert to 2D array
        const rows = data.table.rows.map(row =>
            row.c.map(cell => cell?.v ?? '')
        );

        // Add headers
        const headers = data.table.cols.map(col => col.label || '');

        return [headers, ...rows];
    } catch (err) {
        console.error('Error fetching public spreadsheet:', err);
        throw err;
    }
};
