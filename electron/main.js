const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const { autoUpdater } = require('electron-updater');

// Keep a global reference of the window object
let mainWindow;

// Determine if we're in development or production
const isDev = !app.isPackaged;

// Auto-updater configuration
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

function createWindow() {
    // Create the browser window
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1024,
        minHeight: 768,
        icon: path.join(__dirname, '../public/favicon.ico'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            webSecurity: true,
        },
        show: false, // Don't show until ready
        titleBarStyle: 'default',
        autoHideMenuBar: false,
    });

    // Load the app
    if (isDev) {
        // In development, load from Vite dev server
        mainWindow.loadURL('http://localhost:5173');
        // Open DevTools in development
        mainWindow.webContents.openDevTools();
    } else {
        // In production, load the built files
        mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
        // Open DevTools temporarily for debugging
        mainWindow.webContents.openDevTools();
        // Check for updates in production
        checkForUpdates();
    }

    // Show window when ready to prevent visual flash
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        mainWindow.focus();
    });

    // Handle external links
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });

    // Emitted when the window is closed.
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// Auto-update functions
function checkForUpdates() {
    autoUpdater.checkForUpdates().catch(err => {
        console.log('Update check failed:', err.message);
    });
}

// Auto-updater events
autoUpdater.on('checking-for-update', () => {
    console.log('🔍 Checking for updates...');
    sendToRenderer('update-status', { status: 'checking', message: 'جاري البحث عن تحديثات...' });
});

autoUpdater.on('update-available', (info) => {
    console.log('✅ Update available:', info.version);
    sendToRenderer('update-status', {
        status: 'available',
        message: `تحديث جديد متاح: ${info.version}`,
        version: info.version
    });

    // Ask user if they want to download
    dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'تحديث متاح',
        message: `يوجد تحديث جديد (${info.version})`,
        detail: 'هل تريد تحميل التحديث الآن؟',
        buttons: ['تحميل الآن', 'لاحقاً'],
        defaultId: 0,
        cancelId: 1
    }).then(result => {
        if (result.response === 0) {
            autoUpdater.downloadUpdate();
        }
    });
});

autoUpdater.on('update-not-available', () => {
    console.log('✅ App is up to date');
    sendToRenderer('update-status', { status: 'up-to-date', message: 'التطبيق محدث' });
});

autoUpdater.on('download-progress', (progress) => {
    console.log(`📥 Download progress: ${Math.round(progress.percent)}%`);
    sendToRenderer('update-status', {
        status: 'downloading',
        message: `جاري التحميل: ${Math.round(progress.percent)}%`,
        percent: progress.percent
    });
});

autoUpdater.on('update-downloaded', (info) => {
    console.log('✅ Update downloaded');
    sendToRenderer('update-status', {
        status: 'downloaded',
        message: 'تم تحميل التحديث. سيتم التثبيت عند إعادة التشغيل.',
        version: info.version
    });

    // Ask user if they want to restart now
    dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'تم تحميل التحديث',
        message: 'تم تحميل التحديث بنجاح',
        detail: 'هل تريد إعادة تشغيل التطبيق الآن لتثبيت التحديث؟',
        buttons: ['إعادة التشغيل', 'لاحقاً'],
        defaultId: 0,
        cancelId: 1
    }).then(result => {
        if (result.response === 0) {
            autoUpdater.quitAndInstall();
        }
    });
});

autoUpdater.on('error', (error) => {
    console.error('❌ Update error:', error.message);
    sendToRenderer('update-status', { status: 'error', message: 'حدث خطأ أثناء التحديث' });
});

// Automation Handler
ipcMain.handle('run-automation', async (event, args) => {
    return new Promise((resolve, reject) => {
        const botScript = path.join(app.getAppPath(), 'automation', 'bot.js')
            .replace('app.asar', 'app.asar.unpacked'); // Handle production path if needed

        // Use absolute path to project root for dev, or adjust for production
        // For development environment:
        const projectRoot = path.join(__dirname, '..');
        const scriptPath = path.join(projectRoot, 'automation', 'bot.js');

        const command = `node "${scriptPath}"`;
        console.log('🚀 Executing automation:', command);

        const child = exec(command, { cwd: projectRoot });

        child.stdout.on('data', (data) => {
            console.log(`[Bot]: ${data}`);
            sendToRenderer('automation-log', { type: 'info', message: data.toString().trim() });
        });

        child.stderr.on('data', (data) => {
            console.error(`[Bot Error]: ${data}`);
            sendToRenderer('automation-log', { type: 'error', message: data.toString().trim() });
        });

        child.on('close', (code) => {
            console.log(`[Bot] exited with code ${code}`);
            resolve(code === 0 ? 'success' : 'error');
        });
    });
});


// Helper function to send messages to renderer
function sendToRenderer(channel, data) {
    if (mainWindow && mainWindow.webContents) {
        mainWindow.webContents.send(channel, data);
    }
}

// This method will be called when Electron has finished initialization
app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        // On macOS, re-create window when dock icon is clicked
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

// Quit when all windows are closed
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// IPC Handlers for communication with renderer
ipcMain.handle('get-app-version', () => {
    return app.getVersion();
});

ipcMain.handle('get-platform', () => {
    return process.platform;
});

// Network status handler
ipcMain.handle('check-network', async () => {
    const { net } = require('electron');
    return net.isOnline();
});

// Manual update check
ipcMain.handle('check-for-updates', async () => {
    if (!isDev) {
        try {
            const result = await autoUpdater.checkForUpdates();
            return { success: true, result };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    return { success: false, error: 'Updates disabled in development' };
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});
