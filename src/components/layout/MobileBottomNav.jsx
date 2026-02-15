import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
    LayoutGrid,
    UserCheck,
    Calendar,
    User,
    Menu,
    Smartphone
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import clsx from 'clsx';

const MobileBottomNav = ({ onMenuClick }) => {
    const { permissions } = useAuth();
    const location = useLocation();

    const navItems = [
        {
            to: '/overview',
            icon: LayoutGrid,
            label: 'الرئيسية',
            show: permissions.overview_view
        },
        {
            to: '/quick-login',
            icon: Smartphone,
            label: 'دخول سريع',
            show: permissions.quick_login_access
        },
        {
            to: '/attendance',
            icon: UserCheck,
            label: 'الحضور',
            show: permissions.attendance_access
        },
        {
            to: '/schedules',
            icon: Calendar,
            label: 'الجداول',
            show: permissions.schedules_access
        },
        {
            to: '/profile',
            icon: User,
            label: 'حسابي',
            show: true
        }
    ];

    // Filter items to show
    const authorizedItems = navItems.filter(item => item.show);
    const showMoreButton = authorizedItems.length > 5;

    // If > 5 items, show first 4 + Menu key. Otherwise show all (up to 5)
    const visibleItems = showMoreButton ? authorizedItems.slice(0, 4) : authorizedItems;

    return (
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 pb-safe-area shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-40">
            <div className="flex justify-around items-center h-16">
                {visibleItems.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) => clsx(
                            "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors duration-200",
                            isActive ? "text-indigo-600" : "text-slate-400 hover:text-slate-600"
                        )}
                    >
                        {({ isActive }) => (
                            <>
                                <item.icon
                                    size={24}
                                    strokeWidth={isActive ? 2.5 : 2}
                                    fill={isActive ? "currentColor" : "none"}
                                    className={clsx("transition-transform duration-200", isActive && "scale-110")}
                                />
                                <span className="text-[10px] font-medium">{item.label}</span>
                            </>
                        )}
                    </NavLink>
                ))}

                {/* Menu Button - Only show if we have more items than can fit */}
                {showMoreButton && (
                    <button
                        onClick={onMenuClick}
                        className="flex flex-col items-center justify-center w-full h-full space-y-1 text-slate-400 hover:text-slate-600 transition-colors duration-200"
                    >
                        <Menu size={24} strokeWidth={2} />
                        <span className="text-[10px] font-medium">المزيد</span>
                    </button>
                )}
            </div>
        </div>
    );
};

export default MobileBottomNav;
