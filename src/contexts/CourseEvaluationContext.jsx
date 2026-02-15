import React, { createContext, useContext, useState, useEffect } from 'react';

const CourseEvaluationContext = createContext();

export const useCourseEvaluation = () => useContext(CourseEvaluationContext);

const STORAGE_KEY = 'course_evaluation_state_v2';

export const CourseEvaluationProvider = ({ children }) => {
    // 1. Initialize logic: Try to load from LocalStorage first
    const loadInitialState = () => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                return JSON.parse(saved);
            }
        } catch (e) {
            console.error('Error loading state:', e);
        }
        return null; // No saved state
    };

    const savedState = loadInitialState();

    // Recovery Logic: If we were processing but have no data, go back to upload
    // If we have data, ensuring step is verification or download
    let initialStep = savedState?.step || 'upload';
    if (initialStep === 'processing') {
        // Cannot resume processing without the file object, so reset to upload
        initialStep = 'upload';
    }

    // Define State with initial values
    const [step, setStep] = useState(initialStep);
    const [processingSteps, setProcessingSteps] = useState(savedState?.processingSteps || []);

    // fileData often is too large for localStorage, stick to session storage or handle carefully?
    const [fileData, setFileData] = useState(savedState?.fileData || null);
    const [logoBase64, setLogoBase64] = useState(savedState?.logoBase64 || null);

    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false); // Usually don't persist this
    const [noAssistant, setNoAssistant] = useState(savedState?.noAssistant || false);
    const [noLab, setNoLab] = useState(savedState?.noLab || false);

    const [templateData, setTemplateData] = useState(savedState?.templateData || []);
    const [showTemplateManager, setShowTemplateManager] = useState(savedState?.showTemplateManager || false);
    const [matchedCourse, setMatchedCourse] = useState(savedState?.matchedCourse || null);

    // Form State
    const [formData, setFormData] = useState(savedState?.formData || {
        department: '',
        instructor: '',
        assistant: '',
        courseName: ''
    });

    // 2. Persist logic: Save to LocalStorage on change
    useEffect(() => {
        const stateToSave = {
            step,
            processingSteps,
            fileData,
            logoBase64,
            noAssistant,
            noLab,
            templateData, // We can also keep this separate if preferred
            showTemplateManager,
            matchedCourse,
            formData
        };

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
        } catch (e) {
            console.warn('Storage quota exceeded, could not save full state. Clearing fileData from persistence to save critical form data.');
            // Fallback: don't save huge fileData, but save form progress
            const lightState = { ...stateToSave, fileData: null, logoBase64: null };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(lightState));
        }
    }, [step, processingSteps, fileData, logoBase64, noAssistant, noLab, templateData, showTemplateManager, matchedCourse, formData]);

    const resetProcess = () => {
        setStep('upload');
        setFileData(null);
        setLogoBase64(null);
        setProcessingSteps([]);
        setFormData({ department: '', instructor: '', assistant: '', courseName: '' });
        setNoAssistant(false);
        setNoLab(false);
        setMatchedCourse(null);
        // We do NOT clear templateData here as usually users want to keep the database
        // But if you want a FULL reset including template, uncomment below:
        // setTemplateData([]);

        // Force clear specific storage entry
        // localStorage.removeItem(STORAGE_KEY); // Or let the useEffect update it to default
    };

    const value = {
        step, setStep,
        processingSteps, setProcessingSteps,
        fileData, setFileData,
        logoBase64, setLogoBase64,
        isGeneratingPdf, setIsGeneratingPdf,
        noAssistant, setNoAssistant,
        noLab, setNoLab,
        templateData, setTemplateData,
        showTemplateManager, setShowTemplateManager,
        matchedCourse, setMatchedCourse,
        formData, setFormData,
        resetProcess
    };

    return (
        <CourseEvaluationContext.Provider value={value}>
            {children}
        </CourseEvaluationContext.Provider>
    );
};
