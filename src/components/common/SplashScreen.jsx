import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { getAssetPath } from '../../lib/electron';

const SplashScreen = ({ onFinish }) => {
    const [isVisible, setIsVisible] = useState(true);
    const [opacity, setOpacity] = useState(1);

    useEffect(() => {
        // Start fade out after 2.5 seconds
        const timer = setTimeout(() => {
            setOpacity(0);
        }, 2000);

        // Remove from DOM after fade out completes
        const cleanupTimer = setTimeout(() => {
            setIsVisible(false);
            if (onFinish) onFinish();
        }, 2500); // 2000ms delay + 500ms transition

        return () => {
            clearTimeout(timer);
            clearTimeout(cleanupTimer);
        };
    }, [onFinish]);

    if (!isVisible) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-indigo-600 transition-opacity duration-500 ease-in-out"
            style={{ opacity: opacity }}
        >
            <div className="animate-bounce-subtle">
                <div className="bg-white p-6 rounded-3xl shadow-2xl mb-6 flex items-center justify-center w-32 h-32">
                    <img
                        src={getAssetPath("/edumatrix_logo.png")}
                        alt="Edumatrix"
                        className="w-full h-auto object-contain"
                    />
                </div>
            </div>

            <h1 className="text-white text-3xl font-bold tracking-wider mb-2 animate-fade-in-up">Edumatrix</h1>
            <p className="text-indigo-200 text-sm animate-pulse">نظام إدارة الحضور الذكي</p>

            <div className="absolute bottom-10 flex flex-col items-center">
                <div className="w-8 h-8 border-4 border-indigo-400 border-t-white rounded-full animate-spin"></div>
            </div>
        </div>
    );
};

export default SplashScreen;
