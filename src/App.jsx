import React, { useState, useEffect } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';

// Detect if running in Electron
const isElectron = typeof window !== 'undefined' && window.electronAPI?.isElectron;
const Router = isElectron ? HashRouter : BrowserRouter;
import Overview from './features/dashboard/Overview';
import CourseEvaluation from './features/evaluation/CourseEvaluation';
import Profile from './features/profile/Profile';
import Login from './features/auth/Login';
import Schedules from './features/schedules/Schedules';
import UsersList from './features/users/UsersList';
import StudentsList from './features/students/StudentsList';
import Attendance from './features/attendance/Attendance';
import ComingSoon from './components/common/ComingSoon';
import StudentSatisfaction from './features/surveys/StudentSatisfaction';
import StudentAttendance from './features/attendance/StudentAttendance';
import AttendanceAnalytics from './features/attendance/AttendanceAnalytics';
import SmartQRDisplay from './features/attendance/SmartQRDisplay';
import CourseFile from './features/coursefile/CourseFile';
import Settings from './features/settings/Settings';
import QuickLogin from './features/quick-login/QuickLogin';
import AppStore from './features/store/AppStore';

import PermissionRoute from './components/PermissionRoute';
import ChangePassword from './features/auth/ChangePassword';
import LandingPage from './features/landing/LandingPage';
import AcademicGuidance from './features/guidance/AcademicGuidance';
import ControlWork from './features/control/ControlWork';
import QualityAccreditation from './features/quality/QualityAccreditation';
import { appConfig } from './config/appConfig';
import CollegeLandingPage from './features/landing/CollegeLandingPage';
import { fetchSetting } from './lib/api/settings';
import { ToastProvider } from './contexts/ToastContext';
import { SeparatorPdfProvider } from './contexts/SeparatorPdfContext';
import { DataProvider } from './contexts/DataContext';
import { CourseEvaluationProvider } from './contexts/CourseEvaluationContext';
import InactivityHandler from './components/common/InactivityHandler';

import PrivacyPolicy from './features/legal/PrivacyPolicy';
import Support from './features/support/Support';
import SeparatorFile from './features/separator/SeparatorFile';
import SyncStatusBar from './components/ui/SyncStatusBar';
import TaskAutomation from './pages/automation/TaskAutomation';

function App() {
    const [landingType, setLandingType] = useState(null); // Start as null
    const [isLoadingConfig, setIsLoadingConfig] = useState(true);

    useEffect(() => {
        const loadConfig = async () => {
            try {
                const config = await fetchSetting('landing_page_config');
                if (config && config.type) {
                    setLandingType(config.type);
                } else {
                    // Fallback to default from appConfig
                    setLandingType(appConfig.landingPageType || 'college');
                }
            } catch (error) {
                console.error('Error loading landing page config:', error);
                // Fallback to default
                setLandingType(appConfig.landingPageType || 'college');
            } finally {
                setIsLoadingConfig(false);
            }
        };
        loadConfig();
    }, []);

    // Show loading spinner while config is loading
    if (isLoadingConfig) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    return (
        <AuthProvider>
            <DataProvider>
                <ToastProvider>
                    <SeparatorPdfProvider>
                        <CourseEvaluationProvider>
                            <Router>
                                <InactivityHandler />
                                <Routes>
                                    <Route path="/" element={landingType === 'college' ? <CollegeLandingPage /> : <LandingPage />} />
                                    <Route path="/login" element={<Login />} />
                                    <Route path="/reports/attendance" element={<AttendanceAnalytics />} />
                                    <Route path="/privacy" element={<PrivacyPolicy />} />
                                    <Route path="/support" element={<Support />} />
                                    <Route path="/change-password" element={<ChangePassword />} />
                                    <Route path="/cam" element={<StudentAttendance />} />
                                    <Route path="/:courseCode/:type" element={<SmartQRDisplay />} />

                                    <Route element={
                                        <ProtectedRoute>
                                            <MainLayout />
                                        </ProtectedRoute>
                                    }>
                                        {/* Overview - متاح للكل */}
                                        <Route path="/overview" element={<Overview />} />

                                        {/* Users Management - يحتاج صلاحية users_manage */}
                                        <Route path="/users" element={
                                            <PermissionRoute requiredPermission="users_manage">
                                                <UsersList />
                                            </PermissionRoute>
                                        } />

                                        {/* Students Management - يحتاج صلاحية students_manage */}
                                        <Route path="/students" element={
                                            <PermissionRoute requiredPermission="students_manage">
                                                <StudentsList />
                                            </PermissionRoute>
                                        } />

                                        {/* Attendance - يحتاج صلاحية attendance_access */}
                                        <Route path="/attendance" element={
                                            <PermissionRoute requiredPermission="attendance_access">
                                                <Attendance />
                                            </PermissionRoute>
                                        } />

                                        {/* Separator File - يحتاج صلاحية separator_file_access */}
                                        <Route path="/separator-file" element={
                                            <PermissionRoute requiredPermission="separator_file_access">
                                                <SeparatorFile />
                                            </PermissionRoute>
                                        } />

                                        {/* Attendance Analytics - يحتاج صلاحية attendance_access */}
                                        <Route path="/analytics" element={
                                            <PermissionRoute requiredPermission="attendance_access">
                                                <AttendanceAnalytics />
                                            </PermissionRoute>
                                        } />

                                        {/* Task Automation - يحتاج صلاحية analytics_access */}
                                        <Route path="/automation" element={
                                            <PermissionRoute requiredPermission="analytics_access">
                                                <TaskAutomation />
                                            </PermissionRoute>
                                        } />

                                        {/* Course File - يحتاج صلاحية attendance_access */}
                                        <Route path="/course-file" element={
                                            <PermissionRoute requiredPermission="attendance_access">
                                                <CourseFile />
                                            </PermissionRoute>
                                        } />

                                        {/* Profile - متاح للكل */}
                                        <Route path="/profile" element={<Profile />} />

                                        {/* Schedules - تحتاج صلاحية schedules_access */}
                                        <Route path="/schedules" element={
                                            <PermissionRoute requiredPermission="schedules_access">
                                                <Schedules />
                                            </PermissionRoute>
                                        } />

                                        {/* Academic Guidance - تحتاج صلاحية schedules_access */}
                                        <Route path="/academic-guidance" element={
                                            <PermissionRoute requiredPermission="schedules_access">
                                                <AcademicGuidance />
                                            </PermissionRoute>
                                        } />

                                        {/* Control Work - تحتاج صلاحية schedules_access */}
                                        <Route path="/control-work" element={
                                            <PermissionRoute requiredPermission="schedules_access">
                                                <ControlWork />
                                            </PermissionRoute>
                                        } />

                                        {/* Quality Accreditation - تحتاج صلاحية schedules_access */}
                                        <Route path="/quality-accreditation" element={
                                            <PermissionRoute requiredPermission="schedules_access">
                                                <QualityAccreditation />
                                            </PermissionRoute>
                                        } />

                                        {/* Settings - Admin فقط */}
                                        <Route path="/settings" element={
                                            <PermissionRoute requiredPermission="users_manage">
                                                <Settings />
                                            </PermissionRoute>
                                        } />

                                        {/* Quick Login - متاح للكل (المسجلين) */}
                                        <Route path="/quick-login" element={
                                            <PermissionRoute requiredPermission="quick_login_access">
                                                <QuickLogin />
                                            </PermissionRoute>
                                        } />

                                        {/* App Store / Download Page - متاح للكل (داخل التطبيق) أو يمكن جعله عاماً */}
                                        <Route path="/get-app" element={<AppStore />} />
                                    </Route>

                                    {/* Public Route for App Download (Outside protected layout if needed, but keeping it inside for now based on request flow, or move outside if it should be public) */}
                                    {/* If you want it public (accessible without login), move it up with /login and /privacy */}
                                    <Route path="/download" element={<AppStore />} />
                                </Routes>
                                <SyncStatusBar />
                            </Router>
                        </CourseEvaluationProvider>
                    </SeparatorPdfProvider>
                </ToastProvider>
            </DataProvider>
        </AuthProvider>
    );
}

export default App;
