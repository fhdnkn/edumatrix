/**
 * SeparatorPdfContext
 * This context lives at App level, so the PDF generation process
 * continues running even when navigating away from the Attendance page.
 */
import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { generateSeparatorPdf } from '../utils/separatorPdfGenerator';

const SeparatorPdfContext = createContext(null);

export const useSeparatorPdf = () => {
    const context = useContext(SeparatorPdfContext);
    if (!context) {
        throw new Error('useSeparatorPdf must be used within SeparatorPdfProvider');
    }
    return context;
};

export const SeparatorPdfProvider = ({ children }) => {
    const [progress, setProgress] = useState({ show: false, percent: 0, message: '' });
    const [isGenerating, setIsGenerating] = useState(false);
    const googleDriveApiRef = useRef(null);

    // Store the Google Drive API reference (called from Attendance component)
    const setGoogleDriveApi = useCallback((api) => {
        googleDriveApiRef.current = api;
    }, []);

    // Start the generation process
    const startGeneration = useCallback(async (courseFileData, courseId, onSuccess, onError) => {
        if (isGenerating) {
            console.log('SeparatorPdfContext: Already generating, ignoring request');
            return;
        }

        if (!courseFileData?.mainFolder?.id || !googleDriveApiRef.current) {
            onError?.('يجب إنشاء ملف المقرر أولاً والاتصال بـ Google Drive');
            return;
        }

        setIsGenerating(true);
        setProgress({ show: true, percent: 0, message: 'جاري البدء...' });

        // Clean any stale localStorage
        if (courseId) localStorage.removeItem(`separatorProgress_${courseId}`);

        try {
            await generateSeparatorPdf(
                courseFileData,
                googleDriveApiRef.current,
                (percent, message) => {
                    setProgress({ show: true, percent, message });
                }
            );

            onSuccess?.();
        } catch (error) {
            console.error('SeparatorPdfContext: Error generating separator PDF:', error);
            onError?.(error.message);
        } finally {
            // Always clean up
            if (courseId) localStorage.removeItem(`separatorProgress_${courseId}`);
            setProgress({ show: false, percent: 0, message: '' });
            setIsGenerating(false);
        }
    }, [isGenerating]);

    // Manual close (for the X button)
    const closeProgress = useCallback(() => {
        setProgress({ show: false, percent: 0, message: '' });
        // Note: This doesn't stop the actual generation, just hides the modal.
        // The generation will continue in background and complete silently.
    }, []);

    const value = {
        progress,
        isGenerating,
        setGoogleDriveApi,
        startGeneration,
        closeProgress
    };

    return (
        <SeparatorPdfContext.Provider value={value}>
            {children}
        </SeparatorPdfContext.Provider>
    );
};

export default SeparatorPdfContext;
