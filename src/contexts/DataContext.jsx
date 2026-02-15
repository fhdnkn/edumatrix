/**
 * DataContext - Global State Management for Application Data
 * 
 * This context provides centralized data management to prevent unnecessary
 * re-fetching when navigating between pages OR when returning to the app.
 * 
 * Key Features:
 * - Instant load from localStorage on app start (no loading spinner)
 * - In-memory caching to prevent re-fetches during navigation
 * - Background refresh capability (stale-while-revalidate pattern)
 * - Persistence to localStorage for faster initial app loads
 */

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { fetchCourses } from '../lib/api/courses';
import { fetchStudents } from '../lib/api/students';
import { getEffectiveUserId } from '../lib/impersonation';
import { saveToCache, loadFromCache } from '../utils/cache';

const DataContext = createContext(null);

export const useData = () => {
    const context = useContext(DataContext);
    if (!context) {
        throw new Error('useData must be used within DataProvider');
    }
    return context;
};

// Helper to get initial state from localStorage
const getInitialCourses = () => {
    try {
        const userId = localStorage.getItem('lastUserId');
        if (userId) {
            const cached = loadFromCache(`data_courses_${userId}`);
            if (cached && Array.isArray(cached) && cached.length > 0) {
                return cached;
            }
        }
    } catch (e) {
        console.warn('Failed to load initial courses from cache:', e);
    }
    return [];
};

const getInitialStudents = () => {
    try {
        const userId = localStorage.getItem('lastUserId');
        const cacheKey = userId ? `data_students_${userId}` : 'data_students_admin';
        const cached = loadFromCache(cacheKey);
        if (cached && cached.students && Array.isArray(cached.students)) {
            return { students: cached.students, count: cached.count || 0 };
        }
    } catch (e) {
        console.warn('Failed to load initial students from cache:', e);
    }
    return { students: [], count: 0 };
};

export const DataProvider = ({ children }) => {
    // =========================================
    // COURSES STATE - Initialize from localStorage
    // =========================================
    const initialCourses = getInitialCourses();
    const [courses, setCourses] = useState(initialCourses);
    const [coursesLoading, setCoursesLoading] = useState(initialCourses.length === 0);
    const [coursesError, setCoursesError] = useState(null);
    const coursesLoadedRef = useRef(initialCourses.length > 0);
    const coursesLoadingRef = useRef(false);

    // =========================================
    // STUDENTS STATE - Initialize from localStorage
    // =========================================
    const initialStudents = getInitialStudents();
    const [students, setStudents] = useState(initialStudents.students);
    const [studentsCount, setStudentsCount] = useState(initialStudents.count);
    const [studentsLoading, setStudentsLoading] = useState(initialStudents.students.length === 0);
    const studentsLoadedRef = useRef(initialStudents.students.length > 0);
    const studentsLoadingRef = useRef(false);

    // Save current user ID for next app load
    useEffect(() => {
        const saveUserId = async () => {
            try {
                const userId = await getEffectiveUserId();
                if (userId) {
                    localStorage.setItem('lastUserId', userId);
                }
            } catch (e) {
                // Ignore
            }
        };
        saveUserId();
    }, []);

    // =========================================
    // LOAD COURSES
    // =========================================
    const loadCourses = useCallback(async (forceRefresh = false) => {
        // Skip if already loading
        if (coursesLoadingRef.current && !forceRefresh) {
            return courses;
        }

        // Skip if already loaded (unless forceRefresh)
        if (coursesLoadedRef.current && !forceRefresh && courses.length > 0) {
            setCoursesLoading(false);
            return courses;
        }

        coursesLoadingRef.current = true;

        try {
            const userId = await getEffectiveUserId();
            if (!userId) {
                setCoursesLoading(false);
                coursesLoadingRef.current = false;
                return [];
            }

            // Save userId for next app load
            localStorage.setItem('lastUserId', userId);
            const cacheKey = `data_courses_${userId}`;

            // If we have data in state (from initial load), just do background refresh
            if (courses.length > 0 && !forceRefresh) {
                setCoursesLoading(false);
                coursesLoadedRef.current = true;

                // Background refresh
                fetchCourses(userId).then(freshData => {
                    if (freshData && freshData.length > 0) {
                        setCourses(freshData);
                        saveToCache(cacheKey, freshData, 60);
                    }
                }).catch(console.error);

                coursesLoadingRef.current = false;
                return courses;
            }

            // Try cache first (for immediate display)
            if (!forceRefresh) {
                const cachedCourses = loadFromCache(cacheKey);
                if (cachedCourses && cachedCourses.length > 0) {
                    setCourses(cachedCourses);
                    setCoursesLoading(false);
                    coursesLoadedRef.current = true;

                    // Background refresh
                    fetchCourses(userId).then(freshData => {
                        if (freshData && freshData.length > 0) {
                            setCourses(freshData);
                            saveToCache(cacheKey, freshData, 60);
                        }
                    }).catch(console.error);

                    coursesLoadingRef.current = false;
                    return cachedCourses;
                }
            }

            // Fetch fresh data
            setCoursesLoading(true);
            const data = await fetchCourses(userId);
            setCourses(data || []);
            saveToCache(cacheKey, data || [], 60);
            coursesLoadedRef.current = true;
            setCoursesError(null);
            return data || [];

        } catch (error) {
            console.error('DataContext: Error loading courses:', error);
            setCoursesError(error.message);
            return [];
        } finally {
            setCoursesLoading(false);
            coursesLoadingRef.current = false;
        }
    }, [courses]);

    // =========================================
    // LOAD STUDENTS
    // =========================================
    const loadStudents = useCallback(async (options = {}, forceRefresh = false) => {
        const { page = 1, limit = 10, search = '', courseIds = null } = options;
        const isDefaultView = page === 1 && !search;

        // Skip if already loading
        if (studentsLoadingRef.current && !forceRefresh) {
            return { data: students, count: studentsCount };
        }

        // For default view, use cache and skip if already loaded
        if (isDefaultView && studentsLoadedRef.current && !forceRefresh && students.length > 0) {
            setStudentsLoading(false);
            return { data: students, count: studentsCount };
        }

        studentsLoadingRef.current = true;

        try {
            const userId = await getEffectiveUserId();
            const cacheKey = userId ? `data_students_${userId}` : 'data_students_admin';

            // If we have data in state (from initial load), just do background refresh
            if (isDefaultView && students.length > 0 && !forceRefresh) {
                setStudentsLoading(false);
                studentsLoadedRef.current = true;

                // Background refresh
                fetchStudents({ page, limit, search, courseIds }).then(freshData => {
                    if (freshData && freshData.data) {
                        setStudents(freshData.data);
                        setStudentsCount(freshData.count || 0);
                        saveToCache(cacheKey, { students: freshData.data, count: freshData.count }, 60);
                    }
                }).catch(console.error);

                studentsLoadingRef.current = false;
                return { data: students, count: studentsCount };
            }

            // For default view, try cache first
            if (isDefaultView && !forceRefresh) {
                const cachedData = loadFromCache(cacheKey);
                if (cachedData && cachedData.students && cachedData.students.length > 0) {
                    setStudents(cachedData.students);
                    setStudentsCount(cachedData.count);
                    setStudentsLoading(false);
                    studentsLoadedRef.current = true;

                    // Background refresh
                    fetchStudents({ page, limit, search, courseIds }).then(freshData => {
                        if (freshData && freshData.data) {
                            setStudents(freshData.data);
                            setStudentsCount(freshData.count || 0);
                            saveToCache(cacheKey, { students: freshData.data, count: freshData.count }, 60);
                        }
                    }).catch(console.error);

                    studentsLoadingRef.current = false;
                    return cachedData;
                }
            }

            // Fetch fresh
            setStudentsLoading(true);
            const fetchOptions = { page, limit, search };
            if (courseIds) fetchOptions.courseIds = courseIds;

            const result = await fetchStudents(fetchOptions);

            if (isDefaultView) {
                setStudents(result.data || []);
                setStudentsCount(result.count || 0);
                saveToCache(cacheKey, { students: result.data || [], count: result.count || 0 }, 60);
                studentsLoadedRef.current = true;
            }

            return { data: result.data || [], count: result.count || 0 };

        } catch (error) {
            console.error('DataContext: Error loading students:', error);
            return { data: [], count: 0 };
        } finally {
            setStudentsLoading(false);
            studentsLoadingRef.current = false;
        }
    }, [students, studentsCount]);

    // =========================================
    // REFRESH / INVALIDATE
    // =========================================
    const refreshCourses = useCallback(() => {
        coursesLoadedRef.current = false;
        return loadCourses(true);
    }, [loadCourses]);

    const refreshStudents = useCallback(() => {
        studentsLoadedRef.current = false;
        return loadStudents({}, true);
    }, [loadStudents]);

    const refreshAll = useCallback(() => {
        coursesLoadedRef.current = false;
        studentsLoadedRef.current = false;
        return Promise.all([loadCourses(true), loadStudents({}, true)]);
    }, [loadCourses, loadStudents]);

    // Clear data on logout
    const clearData = useCallback(() => {
        setCourses([]);
        setStudents([]);
        setStudentsCount(0);
        coursesLoadedRef.current = false;
        studentsLoadedRef.current = false;
        localStorage.removeItem('lastUserId');
    }, []);

    // =========================================
    // AUTO-LOAD ON MOUNT (Background)
    // =========================================
    useEffect(() => {
        // If we have initial data from localStorage, do a background refresh
        if (courses.length > 0 || students.length > 0) {
            // Small delay to not block initial render
            const timer = setTimeout(() => {
                if (courses.length > 0) {
                    loadCourses(false); // Will trigger background refresh
                }
                if (students.length > 0) {
                    loadStudents({}, false); // Will trigger background refresh
                }
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, []); // Only run once on mount

    const value = {
        // Courses
        courses,
        coursesLoading,
        coursesError,
        loadCourses,
        refreshCourses,
        setCourses,

        // Students
        students,
        studentsCount,
        studentsLoading,
        loadStudents,
        refreshStudents,
        setStudents, // For optimistic updates

        // Utils
        refreshAll,
        clearData,
    };

    return (
        <DataContext.Provider value={value}>
            {children}
        </DataContext.Provider>
    );
};

export default DataContext;
