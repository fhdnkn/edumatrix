import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { initDatabase, closeDatabase } from '../lib/localDatabase';
import { getPendingSyncCount } from '../lib/localDataAccess';
import { setupAutoSync, addSyncListener, startSync, getSyncStatus, isOnline } from '../lib/syncEngine';
import { isElectron } from '../lib/electron';

const DatabaseContext = createContext(null);

export const DatabaseProvider = ({ children }) => {
    const [isInitialized, setIsInitialized] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [syncStatus, setSyncStatus] = useState({
        isSyncing: false,
        isOnline: true,
        pendingCount: 0,
        lastMessage: ''
    });

    // Initialize database
    useEffect(() => {
        const init = async () => {
            try {
                setIsLoading(true);
                await initDatabase();
                setIsInitialized(true);

                // Setup auto sync
                setupAutoSync();

                // Add sync listener
                const unsubscribe = addSyncListener((status) => {
                    setSyncStatus(prev => ({
                        ...prev,
                        isSyncing: status.status === 'syncing',
                        isOnline: status.status !== 'offline',
                        lastMessage: status.message,
                        pendingCount: getPendingSyncCount()
                    }));
                });

                // Update initial status
                setSyncStatus({
                    isSyncing: false,
                    isOnline: isOnline(),
                    pendingCount: getPendingSyncCount(),
                    lastMessage: ''
                });

                console.log('✅ Database initialized successfully');

                return () => {
                    unsubscribe();
                };
            } catch (err) {
                console.error('❌ Failed to initialize database:', err);
                setError(err.message);
            } finally {
                setIsLoading(false);
            }
        };

        init();

        return () => {
            closeDatabase();
        };
    }, []);

    // Manual sync trigger
    const triggerSync = useCallback(async () => {
        setSyncStatus(prev => ({ ...prev, isSyncing: true }));
        await startSync();
        setSyncStatus(prev => ({
            ...prev,
            isSyncing: false,
            pendingCount: getPendingSyncCount()
        }));
    }, []);

    // Refresh pending count
    const refreshPendingCount = useCallback(() => {
        setSyncStatus(prev => ({
            ...prev,
            pendingCount: getPendingSyncCount()
        }));
    }, []);

    const value = {
        isInitialized,
        isLoading,
        error,
        syncStatus,
        triggerSync,
        refreshPendingCount,
        isElectronApp: isElectron(),
    };

    return (
        <DatabaseContext.Provider value={value}>
            {children}
        </DatabaseContext.Provider>
    );
};

export const useDatabase = () => {
    const context = useContext(DatabaseContext);
    if (!context) {
        throw new Error('useDatabase must be used within a DatabaseProvider');
    }
    return context;
};

export default DatabaseContext;
