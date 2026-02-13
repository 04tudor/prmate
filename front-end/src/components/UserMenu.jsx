import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {FaCaretDown, FaSun, FaMoon, FaChartLine} from 'react-icons/fa';
import { SunMoon, LogOut, Settings, BarChart3, FileText } from 'lucide-react';
import { logoutUser } from '../api/user';


export default function UserMenu({ user, theme, onThemeChange, onError }) {
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [themeOptionsOpen, setThemeOptionsOpen] = useState(false);
    const [showProfileTooltip, setShowProfileTooltip] = useState(false);

    const dropdownRef = useRef(null);
    const profileRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
                setThemeOptionsOpen(false);
            }
            if (profileRef.current && !profileRef.current.contains(event.target)) {
                setShowProfileTooltip(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLogout = async () => {
        try {
            await logoutUser();
            navigate('/');
        } catch (err) {
            console.error('Logout error:', err);
            if (onError) {
                onError('Failed to log out. Please try again.');
            }
        }
    };

    const handleThemeToggle = () => setThemeOptionsOpen(!themeOptionsOpen);

    const handleThemeSelect = (selectedTheme) => {
        if (onThemeChange) {
            onThemeChange(selectedTheme);
        }
        setThemeOptionsOpen(false);
    };

    const handleNavigate = (path) => {
        navigate(path);
        setDropdownOpen(false);
    };

    const isSuperAdmin = () => {
        if (!user) return false;

        if (typeof user.isSuperAdmin === 'function') {
            return user.isSuperAdmin();
        }

        if (user.roles && Array.isArray(user.roles)) {
            return user.roles.includes('ROLE_SUPER_ADMIN') || user.roles.includes('SUPER_ADMIN');
        }

        return false;
    };

    const getUserInitials = () => {
        if (user?.getInitials && typeof user.getInitials === 'function') {
            return user.getInitials();
        }
        if (user?.name) {
            const names = user.name.trim().split(' ');
            if (names.length >= 2) {
                return (names[0][0] + names[names.length - 1][0]).toUpperCase();
            }
            return user.name[0].toUpperCase();
        }
        if (user?.username) {
            return user.username[0].toUpperCase();
        }
        return '?';
    };

    const getUserDisplayName = () => {
        if (user?.getDisplayName && typeof user.getDisplayName === 'function') {
            return user.getDisplayName();
        }
        return user?.name || user?.username || 'User';
    };

    return (
        <div className="flex items-center gap-2 sm:gap-4">
            {/* Profile with Tooltip */}
            <div className="relative" ref={profileRef}>
                <div
                    className="cursor-pointer"
                    onMouseEnter={() => setShowProfileTooltip(true)}
                    onMouseLeave={() => setShowProfileTooltip(false)}
                    onClick={() => setShowProfileTooltip(!showProfileTooltip)}
                >
                    {user?.avatar ? (
                        <img
                            src={user.avatar}
                            alt="Avatar"
                            className="w-10 h-10 rounded-full object-cover ring-2 ring-purple-500/40"
                        />
                    ) : (
                        <div
                            className={`w-10 h-10 ${
                                theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'
                            } text-white rounded-full flex items-center justify-center text-lg font-bold ring-2 ${
                                theme === 'light' ? 'ring-blue-500/40' : 'ring-purple-500/40'
                            }`}
                        >
                            {getUserInitials()}
                        </div>
                    )}
                </div>

                {/* Profile Tooltip */}
                {showProfileTooltip && (
                    <div
                        className={`absolute right-0 mt-2 w-64 ${
                            theme === 'light' ? 'bg-white/95' : 'bg-gray-900/95'
                        } border ${
                            theme === 'light' ? 'border-gray-200' : 'border-gray-700'
                        } rounded-lg shadow-xl p-4 z-50 backdrop-blur-sm`}
                    >
                        <div className="text-center">
                            <p
                                className={`font-bold text-lg ${
                                    theme === 'light' ? 'text-black' : 'text-white'
                                }`}
                            >
                                {getUserDisplayName()}
                            </p>
                            <p
                                className={`text-sm ${
                                    theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                } mt-1`}
                            >
                                {user?.email}
                            </p>
                            {isSuperAdmin() && (
                                <span className="inline-block mt-2 px-3 py-1 text-xs font-semibold rounded-full bg-gradient-to-r from-green-300 to-green-500 text-white">
                                    Super Admin
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Dropdown Menu */}
            <div className="relative" ref={dropdownRef}>
                <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1"
                    aria-label="User menu"
                >
                    <FaCaretDown className={theme === 'light' ? 'text-black' : 'text-white'} />
                </button>

                {dropdownOpen && (
                    <div
                        className={`absolute right-0 mt-2 w-48 ${
                            theme === 'light' ? 'bg-white/90' : 'bg-black/80'
                        } border ${
                            theme === 'light' ? 'border-black/10' : 'border-white/10'
                        } rounded-lg shadow-lg z-50 backdrop-blur-sm`}
                    >
                        {/* Theme */}
                        <button
                            onClick={handleThemeToggle}
                            className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                theme === 'light'
                                    ? 'text-black hover:bg-blue-100'
                                    : 'text-white hover:bg-purple-600'
                            } transition-colors`}
                        >
                            <SunMoon size={16} />
                            Theme
                        </button>

                        {themeOptionsOpen && (
                            <div className="pl-4 py-2">
                                <label className="flex items-center cursor-pointer">
                                    <input
                                        type="radio"
                                        name="theme"
                                        checked={theme === 'light'}
                                        onChange={() => handleThemeSelect('light')}
                                        className="mr-2"
                                    />
                                    <FaSun className="mr-2 text-yellow-400" />
                                    Light
                                </label>
                                <label className="flex items-center mt-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        name="theme"
                                        checked={theme === 'dark'}
                                        onChange={() => handleThemeSelect('dark')}
                                        className="mr-2"
                                    />
                                    <FaMoon className="mr-2 text-gray-300" />
                                    Dark
                                </label>
                            </div>
                        )}

                        {/* Dashboard */}
                        <button
                            onClick={() => handleNavigate('/dashboard')}
                            className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                theme === 'light'
                                    ? 'text-black hover:bg-blue-100'
                                    : 'text-white hover:bg-purple-600'
                            } transition-colors`}
                        >
                            <BarChart3 size={16} />
                            Dashboard
                        </button>

                        {/* Project Analysis */}
                        <button
                            onClick={() => handleNavigate('/project-analysis')}
                            className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                theme === 'light'
                                    ? 'text-black hover:bg-blue-100'
                                    : 'text-white hover:bg-purple-600'
                            } transition-colors`}
                        >
                            <FaChartLine size={16} />
                            Project Analysis
                        </button>

                        {/* Admin Section - Only for Super Admins */}
                        {isSuperAdmin() && (
                            <>
                                <div
                                    className={`border-t my-2 ${
                                        theme === 'light' ? 'border-gray-200' : 'border-gray-700'
                                    }`}
                                />

                                <div className="px-2 py-1">
                                    <span
                                        className={`text-xs font-semibold uppercase ${
                                            theme === 'light' ? 'text-gray-500' : 'text-gray-400'
                                        }`}
                                    >
                                        Admin
                                    </span>
                                </div>

                                <button
                                    onClick={() => handleNavigate('/administration')}
                                    className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                        theme === 'light'
                                            ? 'text-purple-600 hover:bg-purple-50'
                                            : 'text-purple-400 hover:bg-purple-900/30'
                                    } transition-colors`}
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
                                        <circle cx="12" cy="12" r="3"/>
                                    </svg>
                                    Administration
                                </button>

                                {/* AI Prompts */}
                                <button
                                    onClick={() => handleNavigate('/admin/prompt')}
                                    className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                        theme === 'light'
                                            ? 'text-purple-600 hover:bg-purple-50'
                                            : 'text-purple-400 hover:bg-purple-900/30'
                                    } transition-colors`}
                                >
                                    <FileText size={16} />
                                    AI Prompts
                                </button>

                                {/* Audit Logs */}
                                <button
                                    onClick={() => handleNavigate('/admin/audit')}
                                    className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                        theme === 'light'
                                            ? 'text-purple-600 hover:bg-purple-50'
                                            : 'text-purple-400 hover:bg-purple-900/30'
                                    } transition-colors`}
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                        <polyline points="14 2 14 8 20 8"></polyline>
                                        <line x1="16" y1="13" x2="8" y2="13"></line>
                                        <line x1="16" y1="17" x2="8" y2="17"></line>
                                        <polyline points="10 9 9 9 8 9"></polyline>
                                    </svg>
                                    Audit Logs
                                </button>

                                <div
                                    className={`border-t my-2 ${
                                        theme === 'light' ? 'border-gray-200' : 'border-gray-700'
                                    }`}
                                />
                            </>
                        )}

                        {/* Settings */}
                        <button
                            onClick={() => handleNavigate('/settings')}
                            className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                theme === 'light'
                                    ? 'text-black hover:bg-blue-100'
                                    : 'text-white hover:bg-purple-600'
                            } transition-colors`}
                        >
                            <Settings size={16} />
                            Settings
                        </button>

                        {/* Logout */}
                        <button
                            onClick={handleLogout}
                            className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                theme === 'light'
                                    ? 'text-black hover:bg-blue-100'
                                    : 'text-white hover:bg-purple-600'
                            } border-t ${
                                theme === 'light' ? 'border-gray-200' : 'border-gray-700'
                            } transition-colors`}
                        >
                            <LogOut size={16} />
                            Logout
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}