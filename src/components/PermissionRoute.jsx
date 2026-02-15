import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

/**
 * PermissionRoute - حماية الـ routes بناءً على الصلاحيات
 * @param {string} requiredPermission - الصلاحية المطلوبة للدخول
 * @param {string} fallbackPath - المسار اللي هيروح له لو مش عنده صلاحية (افتراضي: /overview)
 */
const PermissionRoute = ({ children, requiredPermission, fallbackPath = '/overview' }) => {
    const { user, permissions, loading } = useAuth();

    // لو لسه بيحمل، ما نعرضش حاجة
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    // لو مش مسجل دخول، ارجعه لصفحة الدخول
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // لو مش محتاج صلاحية محددة، اسمح له بالدخول
    if (!requiredPermission) {
        return children;
    }

    // شيك على الصلاحية
    const hasPermission = permissions[requiredPermission] === true;

    // لو معندوش الصلاحية، ارجعه للصفحة الافتراضية
    if (!hasPermission) {
        return <Navigate to={fallbackPath} replace />;
    }

    // كل شيء تمام، اعرض الصفحة
    return children;
};

export default PermissionRoute;
