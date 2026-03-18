import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { FaChartLine, FaSun, FaMoon } from 'react-icons/fa';
import {
    BarChart3, FileText, Logs, Settings, Settings2,
    ChevronLeft, LogOut, SunMoon, HelpCircle, LayoutDashboard, Mail, Lightbulb
} from 'lucide-react';
import { logoutUser } from '../api/user';


export default function SideBarMenu({ user, theme, isOpen, onToggle, onThemeChange }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [themeOpen, setThemeOpen] = useState(false);

    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape' && isOpen) onToggle(false);
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isOpen, onToggle]);

    const handleLogout = async () => {
        try {
            await logoutUser();
            navigate('/');
        } catch (err) {
            console.error('Logout error:', err);
        }
    };

    const isSuperAdmin = () => {
        if (!user) return false;
        if (typeof user.isSuperAdmin === 'function') return user.isSuperAdmin();
        if (user.roles && Array.isArray(user.roles)) {
            return user.roles.includes('ROLE_SUPER_ADMIN') || user.roles.includes('SUPER_ADMIN');
        }
        return false;
    };

    const isActive = (path) => location.pathname === path;

    const navBtn = (path, isAdmin = false) => {
        const active = isActive(path);
        if (active) {
            return isAdmin
                ? theme === 'light' ? 'bg-purple-100 text-purple-600 font-semibold' : 'bg-purple-900/50 text-purple-400 font-semibold'
                : theme === 'light' ? 'bg-blue-100 text-blue-600 font-semibold'     : 'bg-purple-900/50 text-purple-400 font-semibold';
        }
        return isAdmin
            ? theme === 'light' ? 'text-purple-600 hover:bg-purple-50'  : 'text-purple-400 hover:bg-purple-900/30'
            : theme === 'light' ? 'text-gray-700 hover:bg-gray-100'     : 'text-gray-300 hover:bg-gray-800/50';
    };

    const Divider = () => (
        <div className={`my-3 mx-4 border-t ${theme === 'light' ? 'border-gray-200' : 'border-gray-700'}`} />
    );

    const SectionLabel = ({ label }) => (
        <p className={`px-4 mb-2 text-xs font-semibold uppercase ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
            {label}
        </p>
    );

    const adminItems = [
        { label: 'Administration', icon: <Settings size={20} />, path: '/administration', show: isSuperAdmin() },
        { label: 'AI Prompts',     icon: <FileText size={20} />, path: '/admin/prompt',   show: isSuperAdmin() },
        { label: 'Audit Logs',     icon: <Logs size={20} />,    path: '/admin/audit',    show: isSuperAdmin() },
    ];

    return (
        <aside className={`fixed top-0 left-0 h-full w-72 z-[60] flex flex-col
            transition-transform duration-300 ease-in-out
            ${isOpen ? 'translate-x-0' : '-translate-x-full'}
            ${theme === 'light'
            ? 'bg-white/95 border-r border-gray-200'
            : 'bg-black/95 border-r border-gray-800'}
            backdrop-blur-lg shadow-2xl`}
        >
            {/* Header  */}
            <div className={`px-6 py-5 border-b flex items-center shrink-0
                ${theme === 'light' ? 'border-gray-200' : 'border-gray-800'}`}>
                <Link to="/dashboard"
                      style={{ textDecoration: 'none' }}
                      className="hover:opacity-80 flex items-center gap-3 transition-all duration-300">
                    <img
                        src={theme === 'light' ? '/favicon-white.svg' : '/favicon.svg'}
                        alt=""
                        className="h-10 w-10 rounded-xl"
                    />
                    <span className="flex flex-col leading-tight">
        <span className="text-xl font-black tracking-tight">
            <span className={theme === 'light' ? 'text-black' : 'text-white'}>PR</span>
            <span style={{ color: '#6b6cf5' }}>mate</span>
        </span>
        <span className="text-xs font-medium tracking-widest uppercase bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            Code Reviewer
        </span>
    </span>
                </Link>
            </div>

            {/*  Nav  */}
            <nav className="flex flex-col flex-1 overflow-y-auto overflow-x-hidden">
                <div className="flex-1 py-4">
                    <button onClick={() => onToggle(false)}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200
                            ${theme === 'light'
                                ? 'text-gray-400 hover:bg-gray-100 hover:text-gray-700'
                                : 'text-gray-600 hover:bg-gray-800/50 hover:text-gray-300'}`}>
                        <ChevronLeft size={20} />
                        <span>Collapse</span>
                    </button>
                    {/*  Menu  */}
                    <SectionLabel label="Menu" />
                    <div className="space-y-1 px-3">

                        {/* Dashboard */}
                        <button onClick={() => navigate('/dashboard')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                transition-all duration-200 ${navBtn('/dashboard')}`}>
                            <LayoutDashboard size={20} />
                            <span>Dashboard</span>
                        </button>

                        {/* Project Analysis */}
                        <button onClick={() => navigate('/project-analysis')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                transition-all duration-200 ${navBtn('/project-analysis')}`}>
                            <FaChartLine size={20} />
                            <span>Project Analysis</span>
                        </button>

                        {/* Statistics */}
                        <button onClick={() => navigate('/statistics')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                transition-all duration-200 ${navBtn('/statistics')}`}>
                            <BarChart3 size={20} />
                            <span>Statistics</span>
                        </button>

                        {/* How to use */}
                        <button onClick={() => navigate('/instructions')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                transition-all duration-200 ${navBtn('/instructions')}`}>
                            <HelpCircle size={20} />
                            <span>How to use</span>
                        </button>

                        {/* Support */}
                        <button onClick={() => navigate('/support')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                transition-all duration-200 ${navBtn('/support')}`}>
                            <Mail size={20} />
                            <span>Support</span>
                        </button>

                        {/* Suggestions */}
                        <button onClick={() => navigate('/suggestions')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                transition-all duration-200 ${navBtn('/suggestions')}`}>
                            <Lightbulb size={20} />
                            <span>Suggestions</span>
                        </button>

                        {/* Theme */}
                        <div>
                            <button onClick={() => setThemeOpen(!themeOpen)}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                    transition-all duration-200
                                    ${theme === 'light' ? 'text-gray-700 hover:bg-gray-100' : 'text-gray-300 hover:bg-gray-800/50'}`}>
                                <SunMoon size={20} />
                                <span className="flex-1 text-left">Theme</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                                    ${theme === 'light' ? 'bg-yellow-100 text-yellow-700' : 'bg-indigo-900/50 text-indigo-400'}`}>
                                    {theme === 'light' ? 'Light' : 'Dark'}
                                </span>
                            </button>
                            {themeOpen && (
                                <div className={`mx-3 mb-1 rounded-lg overflow-hidden border
                                    ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-gray-700 bg-gray-900/50'}`}>
                                    <button onClick={() => { onThemeChange?.('light'); setThemeOpen(false); }}
                                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors
                                            ${theme === 'light'
                                                ? 'bg-yellow-50 text-yellow-700 font-medium'
                                                : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'}`}>
                                        <FaSun size={14} className="text-yellow-400 shrink-0" />
                                        <span>Light</span>
                                        {theme === 'light' && <span className="ml-auto">✓</span>}
                                    </button>
                                    <button onClick={() => { onThemeChange?.('dark'); setThemeOpen(false); }}
                                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors
                                            ${theme === 'dark'
                                                ? 'bg-indigo-900/30 text-indigo-400 font-medium'
                                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-800'}`}>
                                        <FaMoon size={14} className="text-indigo-400 shrink-0" />
                                        <span>Dark</span>
                                        {theme === 'dark' && <span className="ml-auto">✓</span>}
                                    </button>
                                </div>
                            )}
                        </div>

                    </div>

                    {/*  Admin  */}
                    {isSuperAdmin() && adminItems.some(i => i.show) && (
                        <>
                            <Divider />
                            <SectionLabel label="Admin" />
                            <div className="space-y-1 px-3">
                                {adminItems.map((item) => item.show && (
                                    <button key={item.path} onClick={() => navigate(item.path)}
                                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                            transition-all duration-200 ${navBtn(item.path, true)}`}>
                                        {item.icon}
                                        <span>{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* Bottom: Settings + Logout + Collapse  */}
                <div className={`border-t p-3 shrink-0 space-y-1
                    ${theme === 'light' ? 'border-gray-200' : 'border-gray-700'}`}>

                    <button onClick={() => navigate('/settings')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg
                            transition-all duration-200 ${navBtn('/settings')}`}>
                        <Settings2 size={20} />
                        <span>Settings</span>
                    </button>

                    <button onClick={handleLogout}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200
                            ${theme === 'light' ? 'text-red-500 hover:bg-red-50' : 'text-red-400 hover:bg-red-900/20'}`}>
                        <LogOut size={20} />
                        <span>Logout</span>
                    </button>


                </div>
            </nav>
        </aside>
    );
}