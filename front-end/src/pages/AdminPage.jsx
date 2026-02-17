import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { getUserInfo } from '../api/user';
import { useTheme } from '../contexts/ThemeContext';
import { FaUserShield, FaTrash, FaShieldAlt } from 'react-icons/fa';
import { getAllUsers, grantSuperAdminRole, revokeSuperAdminRole, deleteUser } from '../api/admin';
import AppLayout from '../components/AppLayout';

export default function AdminPage() {
    const [user, setUser] = useState(null);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const didFetchRef = useRef(false);
    const navigate = useNavigate();
    const { theme, setTheme } = useTheme();

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function fetchData() {
            try {
                const userData = await getUserInfo();
                if (!userData || !userData.username) {
                    throw new Error('401');
                }

                // Check if user is super admin
                if (!userData.isSuperAdmin) {
                    setError('Access denied. Super admin privileges required.');
                    setTimeout(() => navigate('/dashboard'), 2000);
                    return;
                }

                setUser(userData);
                await loadUsers();
            } catch (err) {
                console.error('Error fetching data:', err);
                setError('Please log in to access this page.');
                setTimeout(() => navigate('/login'), 2000);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, [navigate]);

    const loadUsers = async () => {
        try {
            const data = await getAllUsers();
            setUsers(data.users || []);
        } catch (err) {
            console.error('Error loading users:', err);
            setError('Failed to load users');
        }
    };

    // Check if user has SUPER_ADMIN role
    const isSuperAdmin = (userRoles) => {
        return userRoles && userRoles.includes('ROLE_SUPER_ADMIN');
    };

    const handleToggleSuperAdmin = async (userId, currentlyIsSuperAdmin) => {
        const action = currentlyIsSuperAdmin ? 'revoke' : 'grant';
        const message = currentlyIsSuperAdmin
            ? 'Are you sure you want to REVOKE SUPER_ADMIN role from this user?'
            : 'Are you sure you want to GRANT SUPER_ADMIN role to this user?';

        if (!window.confirm(message)) {
            return;
        }

        setActionLoading(userId);
        try {
            if (currentlyIsSuperAdmin) {
                await revokeSuperAdminRole(userId);
            } else {
                await grantSuperAdminRole(userId);
            }
            await loadUsers();
            setError(null);
        } catch (err) {
            console.error(`Error ${action}ing super admin:`, err);
            setError(err.message);
        } finally {
            setActionLoading(null);
        }
    };

    const handleDeleteUser = async (userId) => {
        if (!window.confirm('Are you sure you want to DELETE this user? This action cannot be undone!')) {
            return;
        }

        setActionLoading(userId);
        try {
            await deleteUser(userId);
            await loadUsers();
            setError(null);
        } catch (err) {
            console.error('Error deleting user:', err);
            setError(err.message);
        } finally {
            setActionLoading(null);
        }
    };

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme && ['light', 'dark'].includes(savedTheme)) {
            setTheme(savedTheme);
        } else {
            setTheme('dark');
        }
    }, [setTheme]);

    useEffect(() => {
        localStorage.setItem('theme', theme);
        document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
    }, [theme]);

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                <span className="ml-2">Loading Admin Panel...</span>
            </div>
        );
    }

    if (error && !user) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6 text-center`}>
                    <h3 className="text-lg font-semibold mb-4">Error</h3>
                    <p className="mb-4">{error}</p>
                    <Link to="/dashboard" className={`px-4 py-2 ${theme === 'light' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition no-underline`}>
                        Return to Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
            {/* Background */}
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}


            {/*
          * AppLayout gestionează sidebar + header + margin-left.
          */}
            <AppLayout
                user={user}
                theme={theme}
                onThemeChange={setTheme}
                onError={setError}
            >

            <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                        <FaUserShield className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'} />
                        Admin Panel - User Management
                    </h2>
                    <Link
                        to="/dashboard"
                        className={`text-sm font-medium ${
                            theme === 'light'
                                ? 'text-blue-600 hover:text-blue-500'
                                : 'text-purple-600 hover:text-purple-500'
                        } underline-offset-2 hover:underline`}
                    >
                        Back to Dashboard
                    </Link>
                </div>

                {error && (
                    <div className={`mb-4 p-4 rounded-lg ${theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-300'} border ${theme === 'light' ? 'border-red-300' : 'border-red-700'}`}>
                        {error}
                    </div>
                )}

                <div className={`${theme === 'light' ? 'bg-white/80' : 'bg-black/80'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6 shadow-2xl`}>
                    <div className="mb-4">
                        <p className={theme === 'light' ? 'text-black/80' : 'text-white/80'}>
                            Total Users: <strong>{users.length}</strong>
                        </p>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                            <tr className={`border-b ${theme === 'light' ? 'border-gray-200' : 'border-gray-700'}`}>
                                <th className="text-left py-3 px-2">User</th>
                                <th className="text-left py-3 px-2">Email</th>
                                <th className="text-left py-3 px-2">Roles</th>
                                <th className="text-left py-3 px-2">Status</th>
                                <th className="text-right py-3 px-2">Actions</th>
                            </tr>
                            </thead>
                            <tbody>
                            {users.map((u) => {
                                const userIsSuperAdmin = isSuperAdmin(u.roles);
                                const isCurrentUser = u.username === user?.username;

                                return (
                                    <tr key={u.id} className={`border-b ${theme === 'light' ? 'border-gray-100' : 'border-gray-800'}`}>
                                        <td className="py-4 px-2">
                                            <div className="flex items-center gap-3">
                                                {u.avatar ? (
                                                    <img src={u.avatar} alt={u.username} className="w-10 h-10 rounded-full" />
                                                ) : (
                                                    <div className={`w-10 h-10 ${theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center font-bold`}>
                                                        {u.username[0].toUpperCase()}
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="font-semibold">{u.name || u.username}</div>
                                                    <div className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>@{u.username}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4 px-2">
                                            <span className={theme === 'light' ? 'text-black/80' : 'text-white/80'}>
                                                {u.email || 'N/A'}
                                            </span>
                                        </td>
                                        <td className="py-4 px-2">
                                            <div className="flex flex-wrap gap-1">
                                                {u.roles?.map((role) => (
                                                    <span
                                                        key={role}
                                                        className={`text-xs px-2 py-1 rounded-full ${
                                                            role === 'ROLE_SUPER_ADMIN'
                                                                ? theme === 'light'
                                                                    ? 'bg-purple-200 text-purple-800'
                                                                    : 'bg-purple-900/50 text-purple-300'
                                                                : theme === 'light'
                                                                    ? 'bg-blue-200 text-blue-800'
                                                                    : 'bg-blue-900/50 text-blue-300'
                                                        }`}
                                                    >
                                                        {role.replace('ROLE_', '')}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="py-4 px-2">
                                            <span className={`text-xs px-2 py-1 rounded-full ${
                                                u.enabled
                                                    ? theme === 'light'
                                                        ? 'bg-green-200 text-green-800'
                                                        : 'bg-green-900/50 text-green-300'
                                                    : theme === 'light'
                                                        ? 'bg-red-200 text-red-800'
                                                        : 'bg-red-900/50 text-red-300'
                                            }`}>
                                                {u.enabled ? 'Active' : 'Disabled'}
                                            </span>
                                        </td>
                                        <td className="py-4 px-2">
                                            <div className="flex justify-end gap-2">
                                                {/* Toggle Super Admin Button */}
                                                <button
                                                    onClick={() => handleToggleSuperAdmin(u.id, userIsSuperAdmin)}
                                                    disabled={actionLoading === u.id || isCurrentUser}
                                                    className={`p-2 rounded transition disabled:opacity-50 ${
                                                        isCurrentUser
                                                            ? 'opacity-50 cursor-not-allowed bg-gray-400'
                                                            : userIsSuperAdmin
                                                                ? theme === 'light'
                                                                    ? 'bg-orange-600 hover:bg-orange-700 text-white'
                                                                    : 'bg-orange-600 hover:bg-orange-500 text-white'
                                                                : theme === 'light'
                                                                    ? 'bg-purple-600 hover:bg-purple-700 text-white'
                                                                    : 'bg-purple-600 hover:bg-purple-500 text-white'
                                                    }`}
                                                    title={
                                                        isCurrentUser
                                                            ? 'Cannot modify your own role'
                                                            : userIsSuperAdmin
                                                                ? 'Revoke Super Admin'
                                                                : 'Grant Super Admin'
                                                    }
                                                >
                                                    <FaShieldAlt />
                                                </button>

                                                {/* Delete Button */}
                                                <button
                                                    onClick={() => handleDeleteUser(u.id)}
                                                    disabled={actionLoading === u.id || isCurrentUser}
                                                    className={`p-2 rounded ${
                                                        isCurrentUser
                                                            ? 'opacity-50 cursor-not-allowed bg-gray-400'
                                                            : theme === 'light'
                                                                ? 'bg-red-600 hover:bg-red-700 text-white'
                                                                : 'bg-red-600 hover:bg-red-500 text-white'
                                                    } transition disabled:opacity-50`}
                                                    title={isCurrentUser ? 'Cannot delete yourself' : 'Delete User'}
                                                >
                                                    <FaTrash />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>

                {/* Footer */}
                <footer className={`relative z-10 backdrop-blur-lg border-t py-8 mt-16
                    ${theme === 'light' ? 'bg-white/70 border-black/10' : 'bg-black/70 border-white/10'}`}>
                    <div className="container mx-auto px-6 sm:px-10 text-center">
                        <div className={`text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                            © {new Date().getFullYear()} Code Review Hub. All rights reserved.
                        </div>
                    </div>
                </footer>


            </AppLayout>

            <style jsx global>{`
                @keyframes gradient-x {
                    0%, 100% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                }
                .animate-gradient-x {
                    background-size: 200% 200%;
                    animation: gradient-x 15s ease infinite;
                }
            `}</style>
        </div>
    );
}