import React, { useState, useRef, useEffect } from 'react';
import {  PanelLeft } from 'lucide-react';
import { Link } from 'react-router-dom';


export default function HeaderComponent({
                                            user,
                                            theme,
                                            onError,
                                            sidebarOpen,
                                            onToggleSidebar,
                                        }) {
    const [showProfileTooltip, setShowProfileTooltip] = useState(false);
    const profileRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (profileRef.current && !profileRef.current.contains(event.target)) {
                setShowProfileTooltip(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const isSuperAdmin = () => {
        if (!user) return false;
        if (typeof user.isSuperAdmin === 'function') return user.isSuperAdmin();
        if (user.roles && Array.isArray(user.roles)) {
            return user.roles.includes('ROLE_SUPER_ADMIN') || user.roles.includes('SUPER_ADMIN');
        }
        return false;
    };

    const getUserInitials = () => {
        if (user?.getInitials && typeof user.getInitials === 'function') return user.getInitials();
        if (user?.name) {
            const names = user.name.trim().split(' ');
            return names.length >= 2
                ? (names[0][0] + names[names.length - 1][0]).toUpperCase()
                : user.name[0].toUpperCase();
        }
        if (user?.username) return user.username[0].toUpperCase();
        return '?';
    };

    const getUserDisplayName = () => {
        if (user?.getDisplayName && typeof user.getDisplayName === 'function') return user.getDisplayName();
        return user?.name || user?.username || 'User';
    };

    return (
        <nav className={`sticky top-0 z-50 px-4 sm:px-6 py-4 flex justify-between items-center
            backdrop-blur-lg border-b
            ${theme === 'light' ? 'bg-white/90 border-gray-200' : 'bg-black/90 border-gray-800'}`}>

            <div className="flex items-center gap-3">
                <button
                    onClick={onToggleSidebar}
                    title={sidebarOpen ? 'Hide SideBar' : 'Show SideBar'}
                    aria-label="Toggle sidebar"
                    className={`p-2 rounded-lg transition-all duration-200
                        ${theme === 'light' ? 'text-black hover:bg-gray-100' : 'text-white hover:bg-gray-800'}`}
                >
                    <span className={`block transition-transform duration-300 ${sidebarOpen ? 'rotate-180' : 'rotate-0'}`}>
                        <PanelLeft size={22} />
                    </span>
                </button>

                <Link
                    to="/dashboard"
                    style={{ textDecoration: 'none' }}
                    className={`transition-all duration-300 overflow-hidden whitespace-nowrap
        hover:opacity-80 flex items-center gap-3
        ${sidebarOpen ? 'opacity-0 max-w-0 pointer-events-none' : 'opacity-100 max-w-xs'}`}>
                    <img
                        src={theme === 'light' ? '/favicon-white.svg' : '/favicon.svg'}
                        alt=""
                        className="h-12 w-12 rounded-xl"
                    />
                    <span className="flex flex-col leading-tight">
        <span className="text-2xl font-black tracking-tight">
            <span className={theme === 'light' ? 'text-black' : 'text-white'}>PR</span>
            <span style={{ color: '#6b6cf5' }}>mate</span>

        </span>
        <span className="text-xs font-medium tracking-widest uppercase bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            Code Reviewer
        </span>
    </span>
                </Link>
            </div>

            <div className="flex items-center gap-3">

                <div className="relative" ref={profileRef}>
                    <button
                        className="focus:outline-none"
                        onMouseEnter={() => setShowProfileTooltip(true)}
                        onMouseLeave={() => setShowProfileTooltip(false)}
                        onClick={() => setShowProfileTooltip(v => !v)}
                        aria-label="Profile"
                    >
                        {user?.avatar ? (
                            <img
                                src={user.avatar}
                                alt="Avatar"
                                className="w-9 h-9 rounded-full object-cover ring-2 ring-purple-500/40"
                            />
                        ) : (
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center
                                text-base font-bold text-white ring-2
                                ${theme === 'light' ? 'bg-blue-600 ring-blue-500/40' : 'bg-purple-600 ring-purple-500/40'}`}>
                                {getUserInitials()}
                            </div>
                        )}
                    </button>

                    {showProfileTooltip && (
                        <div className={`absolute right-0 mt-2 w-60 rounded-xl shadow-xl p-4 z-50
                            backdrop-blur-sm border
                            ${theme === 'light' ? 'bg-white/95 border-gray-200' : 'bg-gray-900/95 border-gray-700'}`}>
                            <div className="text-center space-y-1">
                                <div className="flex justify-center mb-2">
                                    {user?.avatar ? (
                                        <img src={user.avatar} alt="Avatar"
                                             className="w-12 h-12 rounded-full object-cover ring-2 ring-purple-500/30" />
                                    ) : (
                                        <div className={`w-12 h-12 rounded-full flex items-center justify-center
                                            text-xl font-bold text-white ring-2
                                            ${theme === 'light' ? 'bg-blue-600 ring-blue-500/30' : 'bg-purple-600 ring-purple-500/30'}`}>
                                            {getUserInitials()}
                                        </div>
                                    )}
                                </div>
                                <p className={`font-bold text-base ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                    {getUserDisplayName()}
                                </p>
                                <p className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                                    {user?.email}
                                </p>
                                {isSuperAdmin() && (
                                    <span className="inline-block mt-1 px-3 py-1 text-xs font-semibold rounded-full
                                        bg-gradient-to-r from-green-400 to-emerald-500 text-white">
                                        Super Admin
                                    </span>
                                )}
                            </div>
                        </div>
                    )}
                </div>

            </div>
        </nav>
    );
}