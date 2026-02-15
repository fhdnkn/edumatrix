import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import SplashScreen from '../common/SplashScreen';
import IOSInstallPrompt from '../common/IOSInstallPrompt';
import Footer from '../common/Footer';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import clsx from 'clsx';

import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const ImpersonationBanner = () => {
    const navigate = useNavigate();
    const { refreshProfile } = useAuth();
    const impersonatedUserStr = localStorage.getItem('impersonatedUser');

    if (!impersonatedUserStr) return null;

    let impersonatedUser;
    try {
        impersonatedUser = JSON.parse(impersonatedUserStr);
    } catch {
        return null;
    }

    const handleStopImpersonation = async () => {
        localStorage.removeItem('impersonatedUser');
        await refreshProfile();
        navigate('/users');
    };

    return (
        <div className="bg-amber-500 text-white px-4 py-2 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-2">
                <span className="font-bold">⚠️ وضع المشاهدة:</span>
                <span>أنت تشاهد النظام الآن باسم {impersonatedUser.full_name || impersonatedUser.email}</span>
            </div>
            <button
                onClick={handleStopImpersonation}
                className="bg-white text-amber-600 px-4 py-1 rounded-full text-sm font-bold hover:bg-gray-100 transition-colors"
            >
                إلغاء المشاهدة
            </button>
        </div>
    );
};

const MainLayout = () => {
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
    const [showSplash, setShowSplash] = useState(true);

    // Check if splash has already been shown this session
    useEffect(() => {
        const hasSeenSplash = sessionStorage.getItem('hasSeenSplash');
        if (hasSeenSplash) {
            setShowSplash(false);
        }
    }, []);

    const handleSplashFinish = () => {
        setShowSplash(false);
        sessionStorage.setItem('hasSeenSplash', 'true');
    };

    const toggleSidebar = () => setIsSidebarCollapsed(!isSidebarCollapsed);
    const toggleMobileSidebar = () => setIsMobileSidebarOpen(!isMobileSidebarOpen);
    const closeMobileSidebar = () => setIsMobileSidebarOpen(false);

    return (
        <div className="flex h-screen bg-slate-50 overflow-hidden relative">
            {showSplash && <SplashScreen onFinish={handleSplashFinish} />}
            <IOSInstallPrompt />

            <Sidebar
                isCollapsed={isSidebarCollapsed}
                toggleSidebar={toggleSidebar}
                isMobileOpen={isMobileSidebarOpen}
                closeMobileSidebar={closeMobileSidebar}
            />

            {/* Desktop Sidebar Toggle */}
            <button
                onClick={toggleSidebar}
                className={clsx(
                    "hidden md:flex absolute z-40 top-4 w-8 h-8 bg-indigo-600 text-white rounded-full items-center justify-center shadow-lg hover:bg-indigo-700 focus:outline-none transition-all duration-300 ease-in-out",
                    isSidebarCollapsed ? "right-20" : "right-64"
                )}
                style={{ transform: 'translateX(50%)', boxShadow: '0 0 0 8px #f8fafc' }}
            >
                {isSidebarCollapsed ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>


            <div className="flex-1 flex flex-col overflow-y-auto w-full pb-16 md:pb-0 pt-safe-area">
                <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 flex-1">
                    <Header toggleMobileSidebar={toggleMobileSidebar} />
                    <main className="animate-fade-in-up">
                        <Outlet />
                    </main>
                </div>

                {/* Footer */}
                <footer className="w-full bg-slate-50 border-t border-slate-200/60">
                    <Footer />
                </footer>
            </div>

            {/* Mobile Bottom Navigation */}
            <MobileBottomNav onMenuClick={toggleMobileSidebar} />
        </div>
    );
};

export default MainLayout;
