const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    // App info
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    getPlatform: () => ipcRenderer.invoke('get-platform'),

    // Network
    checkNetwork: () => ipcRenderer.invoke('check-network'),
    onNetworkChange: (callback) => {
        window.addEventListener('online', () => callback(true));
        window.addEventListener('offline', () => callback(false));
    },

    // Updates
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
    onUpdateStatus: (callback) => {
        ipcRenderer.on('update-status', (event, data) => callback(data));
    },

    // Check if running in Electron
    isElectron: true,

    // Platform info
    platform: process.platform,

    // IPC communication
    send: (channel, data) => {
        const validChannels = ['sync-request', 'update-check'];
        if (validChannels.includes(channel)) {
            ipcRenderer.send(channel, data);
        }
    },
    receive: (channel, func) => {
        const validChannels = ['sync-complete', 'update-available', 'network-status', 'update-status'];
        if (validChannels.includes(channel)) {
            ipcRenderer.on(channel, (event, ...args) => func(...args));
        }
    },
});

// Notify when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
    console.log('Electron Preload: DOM Content Loaded');
});
