import React, { useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const InactivityHandler = () => {
    const { user, signOut } = useAuth();
    const navigate = useNavigate();
    const timerRef = useRef(null);
    const INACTIVITY_LIMIT = 10 * 60 * 1000; // 10 minutes in milliseconds

    const logout = async () => {
        console.log('Auto-logging out due to inactivity...');
        try {
            await signOut();
            navigate('/login');
        } catch (error) {
            console.error('Auto-logout failed:', error);
        }
    };

    const resetTimer = () => {
        if (timerRef.current) clearTimeout(timerRef.current);

        // Start timer for all logged-in users
        if (user) {
            timerRef.current = setTimeout(logout, INACTIVITY_LIMIT);
        }
    };

    useEffect(() => {
        // If not logged in, do nothing
        if (!user) return;

        // Initial set
        resetTimer();

        // Events to listen for
        const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];

        // Throttled reset handler
        let lastReset = Date.now();
        const handleActivity = () => {
            const now = Date.now();
            // Throttle to avoid excessive resets (e.g., every 5 seconds)
            if (now - lastReset > 5000) {
                resetTimer();
                lastReset = now;
            }
        };

        events.forEach(event => {
            document.addEventListener(event, handleActivity);
        });

        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
            events.forEach(event => {
                document.removeEventListener(event, handleActivity);
            });
        };
    }, [user, signOut, navigate]); // Re-run if user changes

    return null; // Renderless component
};

export default InactivityHandler;
