import React, { useState, useEffect } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
    LayoutGrid,
    PieChart,
    Calendar,
    Users,
    Plus,
    Minus,
    UserCheck,
    BarChart2,
    FolderOpen,
    GraduationCap,
    EyeOff,
    UserCog,
    ShieldCheck,
    Award,
    Settings,
    Smartphone,
    FileStack,
    Cpu
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import clsx from 'clsx';
import { getAssetPath } from '../../lib/electron';

const Sidebar = ({ isCollapsed, isMobileOpen, closeMobileSidebar }) => {
    const [isDashboardOpen, setIsDashboardOpen] = useState(false);
    const [isSchedulesOpen, setIsSchedulesOpen] = useState(false);
    const { permissions, refreshProfile, impersonatedUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const handleExitImpersonation = async () => {
        localStorage.removeItem('impersonatedUser');
        await refreshProfile();
        navigate('/users');
    };

    const toggleDashboard = () => {
        if (!isDashboardOpen) setIsSchedulesOpen(false);
        setIsDashboardOpen(!isDashboardOpen);
    };

    const toggleSchedules = () => {
        if (!isSchedulesOpen) setIsDashboardOpen(false);
        setIsSchedulesOpen(!isSchedulesOpen);
    };

    const isSubMenuActive = [
        '/course-evaluation',
        '/student-satisfaction',
        '/faculty-opinions'
    ].includes(location.pathname);

    const isSchedulesActive = location.pathname.startsWith('/schedules');

    return (
        <>
            {/* Mobile Overlay */}
            {isMobileOpen && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 z-20 md:hidden"
                    onClick={closeMobileSidebar}
                />
            )}

            <aside
                className={clsx(
                    "fixed top-0 right-0 h-full bg-white border-l border-slate-100 shadow-sm z-30 transition-all duration-300 ease-in-out md:relative flex flex-col",
                    isCollapsed ? "w-20" : "w-64",
                    isMobileOpen ? "translate-x-0" : "translate-x-full md:translate-x-0"
                )}
            >
                {/* Impersonation Banner - Top of Sidebar */}
                {impersonatedUser && !isCollapsed && (
                    <div className="mx-3 mt-3 p-3 rounded-xl bg-indigo-600 shadow-md text-center">
                        <p className="text-[10px] text-indigo-100 font-semibold mb-1 uppercase tracking-wider">تشاهد النظام باسم:</p>
                        <p className="font-bold text-sm text-white truncate px-1 mb-3" title={impersonatedUser.full_name || impersonatedUser.email}>
                            {impersonatedUser.full_name || impersonatedUser.email}
                        </p>
                        <button
                            onClick={handleExitImpersonation}
                            className="flex items-center justify-center gap-2 w-full bg-white/20 hover:bg-white/30 py-1.5 rounded-lg text-xs font-bold text-white transition-all duration-200 border border-white/10"
                        >
                            <EyeOff size={14} />
                            إنهاء المشاهدة
                        </button>
                    </div>
                )}

                {/* Header */}
                <div className={clsx(
                    "flex items-center h-16 overflow-hidden transition-all duration-300 shrink-0",
                    isCollapsed ? "justify-center" : "justify-end p-6"
                )}>
                    <Link to="/" className={clsx(
                        "flex items-center overflow-hidden transition-all duration-300",
                        isCollapsed ? "gap-0" : "gap-3"
                    )}>
                        <img
                            src={getAssetPath("/edumatrix_logo.png")}
                            alt="Edumatrix"
                            className={clsx(
                                "h-8 object-contain transition-all duration-300 ml-[15px] cursor-pointer",
                                isCollapsed ? "w-10" : "w-32"
                            )}
                        />
                    </Link>
                </div>

                {/* Navigation */}
                <nav className="px-2 flex-1 overflow-y-auto">
                    {/* Overview Link */}
                    {permissions.overview_view && (
                        <NavLink
                            to="/overview"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <LayoutGrid className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        نظرة عامة
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Quick Login Link */}
                    {permissions.quick_login_access && (
                        <NavLink
                            to="/quick-login"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <Smartphone className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        الدخول السريع
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Users Link */}
                    {permissions.users_manage && (
                        <NavLink
                            to="/users"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <Users className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        المستخدمين
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Students Link */}
                    {permissions.students_manage && (
                        <NavLink
                            to="/students"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <GraduationCap className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        الطلاب
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Attendance Link */}
                    {permissions.attendance_access && (
                        <NavLink
                            to="/attendance"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <UserCheck className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        حضور وغياب
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Separator File Link */}
                    {permissions.separator_file_access && (
                        <NavLink
                            to="/separator-file"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <FileStack className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        ملف الفواصل
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Analytics Link */}
                    {permissions.analytics_access && (
                        <NavLink
                            to="/analytics"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <BarChart2 className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        تحليل الاستبيانات
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}




                    {/* Automation Link */}
                    {permissions.analytics_access && (
                        <NavLink
                            to="/automation"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <Cpu className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        أتمتة المهام
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Schedules Link */}
                    {permissions.schedules_access && (
                        <NavLink
                            to="/schedules"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <Calendar className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        إنشاء الجداول
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Academic Guidance Link */}
                    {permissions.academic_guidance_access && (
                        <NavLink
                            to="/academic-guidance"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <UserCog className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        الارشاد الاكاديمي
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Control Work Link */}
                    {permissions.control_work_access && (
                        <NavLink
                            to="/control-work"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <ShieldCheck className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        اعمال الكنترول
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Quality Accreditation Link */}
                    {permissions.quality_accreditation_access && (
                        <NavLink
                            to="/quality-accreditation"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <Award className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        الجوده والاعتماد
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}

                    {/* Settings Link - Admin only */}
                    {permissions.users_manage && (
                        <NavLink
                            to="/settings"
                            className={({ isActive }) => clsx(
                                "flex items-center px-4 py-2.5 text-slate-600 rounded-md hover:bg-slate-100 hover:text-slate-900 text-sm mb-1 transition-colors relative",
                                "mt-auto",
                                isActive && "bg-indigo-50 text-indigo-600 font-bold"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <div className="absolute left-[-0.5rem] top-1/2 -translate-y-1/2 w-1 h-9 bg-indigo-600 rounded-r-md"></div>
                                    )}
                                    <Settings className={clsx("w-5 h-5 flex-shrink-0", isCollapsed ? "mx-auto" : "ml-3")} />
                                    <span className={clsx("whitespace-nowrap overflow-hidden transition-opacity", isCollapsed ? "opacity-0 w-0" : "opacity-100")}>
                                        الإعدادات
                                    </span>
                                </>
                            )}
                        </NavLink>
                    )}


                </nav>
            </aside>
        </>
    );
};

export default Sidebar;
