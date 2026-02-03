import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {getUserInfo, logoutUser} from '../api/user';
import { getAllAuditLogs, filterAuditLogs, cleanupAuditLogs, getAuditStats, getAuditLogById } from '../api/audit';
import {Menu, X, Filter, Trash2, BarChart3, ChevronLeft, ChevronRight, Search, ArrowLeft, Eye} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { FaSun, FaMoon } from 'react-icons/fa';

export default function AuditLogs() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [logs, setLogs] = useState([]);
    const [stats, setStats] = useState(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [selectedLog, setSelectedLog] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const navigate = useNavigate();
    const { theme, setTheme } = useTheme();

    const [currentPage, setCurrentPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [pageSize, setPageSize] = useState(50);

    const [filters, setFilters] = useState({
        username: '',
        status: '',
        method: '',
        path: '',
        from: '',
        to: ''
    });

    useEffect(() => {
        async function fetchUser() {
            try {
                const u = await getUserInfo();
                if (u && u.username) {
                    setUser(u);
                } else {
                    navigate('/login');
                }
            } catch (err) {
                console.log('Not logged in');
                navigate('/login');
            }
        }
        fetchUser();
    }, [navigate]);

    useEffect(() => {
        async function fetchLogs() {
            if (!user) return;

            setLoading(true);
            try {
                const data = await getAllAuditLogs(currentPage, pageSize);
                setLogs(data.content || []);
                setTotalPages(data.totalPages || 0);
                setLoading(false);
            } catch (err) {
                console.error('Failed to fetch audit logs:', err);
                setError('Failed to load audit logs');
                setLoading(false);
            }
        }
        fetchLogs();
    }, [user, currentPage, pageSize]);

    useEffect(() => {
        async function fetchStats() {
            if (!user) return;

            try {
                const statsData = await getAuditStats();
                setStats(statsData);
            } catch (err) {
                console.error('Failed to fetch stats:', err);
            }
        }
        fetchStats();
    }, [user]);

    useEffect(() => {
        document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
    }, [theme]);

    const handleLogout = async () => {
        try {
            await logoutUser();
            navigate('/');
        } catch (err) {
            console.error('Logout error:', err);
            setError('Failed to log out. Please try again.');
        }
    };

    const handleThemeToggle = (selectedTheme) => {
        setTheme(selectedTheme);
    };

    const toggleMenu = () => {
        setMenuOpen(prev => !prev);
    };

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    const handleApplyFilter = async () => {
        setLoading(true);
        setCurrentPage(0);
        try {
            const data = await filterAuditLogs(filters, 0, pageSize);
            setLogs(data.content || []);
            setTotalPages(data.totalPages || 0);
            setFilterOpen(false);
        } catch (err) {
            console.error('Failed to filter logs:', err);
            setError('Failed to apply filters');
        } finally {
            setLoading(false);
        }
    };

    const handleClearFilters = async () => {
        setFilters({
            username: '',
            status: '',
            method: '',
            path: '',
            from: '',
            to: ''
        });
        setLoading(true);
        setCurrentPage(0);
        try {
            const data = await getAllAuditLogs(0, pageSize);
            setLogs(data.content || []);
            setTotalPages(data.totalPages || 0);
            setFilterOpen(false);
        } catch (err) {
            console.error('Failed to reset logs:', err);
            setError('Failed to reset filters');
        } finally {
            setLoading(false);
        }
    };

    const handleCleanup = async (days) => {
        if (!window.confirm(`Are you sure you want to delete logs older than ${days} days?`)) {
            return;
        }

        try {
            const result = await cleanupAuditLogs(days);
            setSuccessMsg(result);
            setTimeout(() => setSuccessMsg(null), 5000);

            const data = await getAllAuditLogs(currentPage, pageSize);
            setLogs(data.content || []);
            setTotalPages(data.totalPages || 0);

            const statsData = await getAuditStats();
            setStats(statsData);
        } catch (err) {
            console.error('Failed to cleanup logs:', err);
            setError('Failed to cleanup logs');
            setTimeout(() => setError(null), 5000);
        }
    };

    const handleViewDetails = async (logId) => {
        setLoadingDetail(true);
        setModalOpen(true);
        try {
            const detailData = await getAuditLogById(logId);
            setSelectedLog(detailData);
        } catch (err) {
            console.error('Failed to fetch log details:', err);
            setError('Failed to load log details');
            setModalOpen(false);
        } finally {
            setLoadingDetail(false);
        }
    };

    const closeModal = () => {
        setModalOpen(false);
        setSelectedLog(null);
    };

    const getStatusColor = (status) => {
        const statusNum = typeof status === 'string' ? parseInt(status) : status;
        if (statusNum >= 200 && statusNum < 300) return theme === 'light' ? 'text-green-600' : 'text-green-400';
        if (statusNum >= 400 && statusNum < 500) return theme === 'light' ? 'text-orange-600' : 'text-orange-400';
        if (statusNum >= 500) return theme === 'light' ? 'text-red-600' : 'text-red-400';
        return theme === 'light' ? 'text-gray-600' : 'text-gray-400';
    };

    const getMethodColor = (method) => {
        switch (method) {
            case 'GET': return theme === 'light' ? 'text-blue-600' : 'text-blue-400';
            case 'POST': return theme === 'light' ? 'text-green-600' : 'text-green-400';
            case 'PUT': return theme === 'light' ? 'text-yellow-600' : 'text-yellow-400';
            case 'DELETE': return theme === 'light' ? 'text-red-600' : 'text-red-400';
            default: return theme === 'light' ? 'text-gray-600' : 'text-gray-400';
        }
    };

    if (loading && !logs.length) {
        return (
            <div className={`fixed inset-0 ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} flex items-center justify-center`}>
                <div className="animate-pulse text-3xl sm:text-4xl md:text-5xl font-bold">
                    Loading Audit Logs...
                </div>
            </div>
        );
    }

    return (
        <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito']`}>
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            {/* Navigation */}
            <nav className={`relative z-50 px-4 sm:px-8 py-4 sm:py-6 flex justify-between items-center`}>
                <div className="flex items-center space-x-4">
                    <button
                        onClick={() => navigate('/user')}
                        className={`p-2 rounded-full ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-gray-800'} transition-colors`}
                    >
                        <ArrowLeft size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />
                    </button>
                    <h1 className={`text-2xl sm:text-3xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'} tracking-wider`}>
                        Log Page
                    </h1>
                </div>
                <div className="hidden sm:flex items-center space-x-6">
                    <div className="flex space-x-2">
                        <button
                            onClick={() => handleThemeToggle('light')}
                            className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'} transition-colors`}
                            title="Light Theme"
                        >
                            <FaSun size={20} />
                        </button>
                        <button
                            onClick={() => handleThemeToggle('dark')}
                            className={`p-2 rounded-full ${theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'} transition-colors`}
                            title="Dark Theme"
                        >
                            <FaMoon size={20} />
                        </button>
                    </div>
                    {user && (
                        <div className="flex items-center space-x-4">
                            <Link to="/user" className="flex-shrink-0">
                                {user.avatar ? (
                                    <img
                                        src={user.avatar}
                                        alt="User avatar"
                                        className={`w-10 h-10 rounded-full object-cover border-2 ${theme === 'light' ? 'border-blue-600 hover:border-blue-400' : 'border-purple-600 hover:border-purple-400'} transition-colors`}
                                    />
                                ) : (
                                    <div className={`w-10 h-10 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-purple-600 hover:bg-purple-500'} text-white rounded-full flex items-center justify-center text-lg font-bold transition-all`}>
                                        {user.name?.[0]?.toUpperCase() || user.username[0].toUpperCase()}
                                    </div>
                                )}
                            </Link>
                            <button onClick={handleLogout} className={`px-4 py-2 border ${theme === 'light' ? 'border-blue-600 hover:bg-blue-600 text-black hover:text-white' : 'border-purple-600 hover:bg-purple-600 text-white'} rounded-full transition-colors`}>
                                Logout
                            </button>
                        </div>
                    )}
                </div>
                <button className="sm:hidden p-2" onClick={toggleMenu}>
                    {menuOpen ? <X size={24} className={theme === 'light' ? 'text-black' : 'text-white'} /> : <Menu size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />}
                </button>
            </nav>

            {/* Mobile Menu */}
            <div
                className={`sm:hidden fixed top-0 right-0 h-full w-64 z-50 ${theme === 'light' ? 'bg-white/95' : 'bg-black/95'} backdrop-blur-lg transform transition-all duration-300 ease-in-out ${
                    menuOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
                }`}
            >
                <div className="flex flex-col h-full px-4 py-6 space-y-6">
                    <button className="self-end p-2" onClick={toggleMenu}>
                        <X size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />
                    </button>
                    <div className="flex flex-col space-y-4 flex-grow items-center">
                        <div className="flex space-x-2">
                            <button
                                onClick={() => handleThemeToggle('light')}
                                className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'} transition-colors`}
                            >
                                <FaSun size={20} />
                            </button>
                            <button
                                onClick={() => handleThemeToggle('dark')}
                                className={`p-2 rounded-full ${theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'} transition-colors`}
                            >
                                <FaMoon size={20} />
                            </button>
                        </div>
                        {user && (
                            <div className="flex flex-col items-center space-y-4">
                                <Link to="/user" onClick={toggleMenu}>
                                    {user.avatar ? (
                                        <img src={user.avatar} alt="Avatar" className={`w-12 h-12 rounded-full border-2 ${theme === 'light' ? 'border-blue-600' : 'border-purple-600'}`} />
                                    ) : (
                                        <div className={`w-12 h-12 ${theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-xl font-bold`}>
                                            {user.name?.[0]?.toUpperCase() || user.username[0].toUpperCase()}
                                        </div>
                                    )}
                                </Link>
                                <button onClick={() => { handleLogout(); toggleMenu(); }} className={`w-full px-4 py-2 border ${theme === 'light' ? 'border-blue-600 hover:bg-blue-600 text-black hover:text-white' : 'border-purple-600 hover:bg-purple-600 text-white'} rounded-full transition-colors`}>
                                    Logout
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {menuOpen && (
                <div className="sm:hidden fixed inset-0 bg-black/50 z-40" onClick={toggleMenu}></div>
            )}

            {/* Detail Modal */}
            {modalOpen && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={closeModal}>
                    <div
                        className={`${theme === 'light' ? 'bg-white' : 'bg-gray-900'} rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl`}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className={`sticky top-0 ${theme === 'light' ? 'bg-blue-100' : 'bg-gray-800'} px-6 py-4 border-b ${theme === 'light' ? 'border-gray-200' : 'border-gray-700'} flex justify-between items-center`}>
                            <h2 className={`text-2xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                Request Details
                            </h2>
                            <button
                                onClick={closeModal}
                                className={`p-2 rounded-full ${theme === 'light' ? 'hover:bg-gray-200' : 'hover:bg-gray-700'} transition-colors`}
                            >
                                <X size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
                            {loadingDetail ? (
                                <div className="flex items-center justify-center py-12">
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
                                </div>
                            ) : selectedLog ? (
                                <div className="space-y-6">
                                    {/* Basic Info */}
                                    <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${theme === 'light' ? 'bg-gray-50' : 'bg-gray-800'} p-4 rounded-lg`}>
                                        <div>
                                            <span className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>Timestamp:</span>
                                            <p className={`font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                                {selectedLog.createdAt ? new Date(selectedLog.createdAt).toLocaleString() : 'N/A'}
                                            </p>
                                        </div>
                                        <div>
                                            <span className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>Username:</span>
                                            <p className={`font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                                {selectedLog.username || 'Anonymous'}
                                            </p>
                                        </div>
                                        <div>
                                            <span className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>Method:</span>
                                            <p className={`font-bold ${getMethodColor(selectedLog.method)}`}>
                                                {selectedLog.method}
                                            </p>
                                        </div>
                                        <div>
                                            <span className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>Status:</span>
                                            <p className={`font-bold ${getStatusColor(selectedLog.status)}`}>
                                                {selectedLog.status}
                                            </p>
                                        </div>
                                        <div className="md:col-span-2">
                                            <span className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>Path:</span>
                                            <p className={`font-medium ${theme === 'light' ? 'text-black' : 'text-white'} break-all`}>
                                                {selectedLog.path}{selectedLog.queryString && `?${selectedLog.queryString}`}
                                            </p>
                                        </div>
                                        <div>
                                            <span className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>Duration:</span>
                                            <p className={`font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                                {selectedLog.durationMs}ms
                                            </p>
                                        </div>
                                        <div>
                                            <span className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>IP Address:</span>
                                            <p className={`font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                                {selectedLog.remoteAddr}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Request Body */}
                                    <div>
                                        <h3 className={`text-lg font-semibold mb-2 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                            Request Body
                                        </h3>
                                        <div className={`${theme === 'light' ? 'bg-gray-50' : 'bg-gray-800'} p-4 rounded-lg overflow-x-auto`}>
                                            {selectedLog.requestBody ? (
                                                <pre className={`text-sm ${theme === 'light' ? 'text-black' : 'text-white'} whitespace-pre-wrap break-words`}>
                                                    {JSON.stringify(selectedLog.requestBody, null, 2)}
                                                </pre>
                                            ) : (
                                                <p className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'} italic`}>
                                                    No request body
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Response Body */}
                                    <div>
                                        <h3 className={`text-lg font-semibold mb-2 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                            Response Body
                                        </h3>
                                        <div className={`${theme === 'light' ? 'bg-gray-50' : 'bg-gray-800'} p-4 rounded-lg overflow-x-auto`}>
                                            {selectedLog.responseBody ? (
                                                <pre className={`text-sm ${theme === 'light' ? 'text-black' : 'text-white'} whitespace-pre-wrap break-words`}>
                                                    {JSON.stringify(selectedLog.responseBody, null, 2)}
                                                </pre>
                                            ) : (
                                                <p className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'} italic`}>
                                                    No response body
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>
            )}

            {/* Main Content */}
            <main className={`relative z-40 container mx-auto px-4 sm:px-8 py-8`}>
                {/* Header */}
                <div className="mb-8">
                    <h1 className={`text-3xl sm:text-4xl md:text-5xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-400 to-blue-600' : 'from-purple-400 to-blue-500'}`}>
                        Audit Logs
                    </h1>
                    <p className={`text-base sm:text-lg ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                        Monitor and analyze system access and activities
                    </p>
                </div>

                {/* Error/Success Messages */}
                {error && (
                    <div className={`mb-6 p-4 rounded-xl ${theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-400'} border ${theme === 'light' ? 'border-red-300' : 'border-red-700'}`}>
                        {error}
                    </div>
                )}
                {successMsg && (
                    <div className={`mb-6 p-4 rounded-xl ${theme === 'light' ? 'bg-green-100 text-green-800' : 'bg-green-900/30 text-green-400'} border ${theme === 'light' ? 'border-green-300' : 'border-green-700'}`}>
                        {successMsg}
                    </div>
                )}

                {/* Stats Cards */}
                {stats && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
                        <div className={`${theme === 'light' ? 'bg-blue-100/30' : 'bg-purple-900/30'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6`}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Total Logs</p>
                                    <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`}>{stats.total.toLocaleString()}</p>
                                </div>
                                <BarChart3 className={`${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`} size={40} />
                            </div>
                        </div>
                        <div className={`${theme === 'light' ? 'bg-blue-100/30' : 'bg-blue-900/30'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6`}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Last 7 Days</p>
                                    <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-blue-400'}`}>{stats.last7Days.toLocaleString()}</p>
                                </div>
                                <BarChart3 className={`${theme === 'light' ? 'text-blue-600' : 'text-blue-400'}`} size={40} />
                            </div>
                        </div>
                        <div className={`${theme === 'light' ? 'bg-blue-100/30' : 'bg-indigo-900/30'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6`}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Last 24 Hours</p>
                                    <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-indigo-400'}`}>{stats.last24Hours.toLocaleString()}</p>
                                </div>
                                <BarChart3 className={`${theme === 'light' ? 'text-blue-600' : 'text-indigo-400'}`} size={40} />
                            </div>
                        </div>
                    </div>
                )}

                {/* Action Bar */}
                <div className={`${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-4 mb-6 flex flex-wrap gap-4 items-center justify-between`}>
                    <div className="flex flex-wrap gap-3">
                        <button
                            onClick={() => setFilterOpen(!filterOpen)}
                            className={`px-4 py-2 rounded-full flex items-center space-x-2 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'} transition-all`}
                        >
                            <Filter size={18} />
                            <span>Filter</span>
                        </button>
                        <button
                            onClick={() => handleCleanup(10)}
                            className={`px-4 py-2 rounded-full flex items-center space-x-2 border ${theme === 'light' ? 'border-red-600 text-red-600 hover:bg-red-600 hover:text-white' : 'border-red-500 text-red-500 hover:bg-red-500 hover:text-white'} transition-all`}
                        >
                            <Trash2 size={18} />
                            <span>Cleanup (10d)</span>
                        </button>
                    </div>
                    <div className="flex items-center space-x-2">
                        <label className={`text-sm ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Page size:</label>
                        <select
                            value={pageSize}
                            onChange={(e) => {
                                setPageSize(Number(e.target.value));
                                setCurrentPage(0);
                            }}
                            className={`px-3 py-1 rounded-lg ${theme === 'light' ? 'bg-white border-black/20 text-black' : 'bg-gray-800 border-white/20 text-white'} border focus:outline-none`}
                        >
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </select>
                    </div>
                </div>

                {/* Filter Panel */}
                {filterOpen && (
                    <div className={`${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6 mb-6`}>
                        <h3 className={`text-xl font-bold mb-4 ${theme === 'light' ? 'text-black' : 'text-white'}`}>Filter Logs</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                            <div>
                                <label className={`block text-sm mb-2 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Username</label>
                                <input
                                    type="text"
                                    name="username"
                                    value={filters.username}
                                    onChange={handleFilterChange}
                                    placeholder="Enter username"
                                    className={`w-full px-4 py-2 rounded-lg ${theme === 'light' ? 'bg-white border-black/20 text-black' : 'bg-gray-800 border-white/20 text-white'} border focus:outline-none`}
                                />
                            </div>
                            <div>
                                <label className={`block text-sm mb-2 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Path</label>
                                <input
                                    type="text"
                                    name="path"
                                    value={filters.path}
                                    onChange={handleFilterChange}
                                    placeholder="e.g., /api/users"
                                    className={`w-full px-4 py-2 rounded-lg ${theme === 'light' ? 'bg-white border-black/20 text-black' : 'bg-gray-800 border-white/20 text-white'} border focus:outline-none`}
                                />
                            </div>
                            <div>
                                <label className={`block text-sm mb-2 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Status Code</label>
                                <input
                                    type="number"
                                    name="status"
                                    value={filters.status}
                                    onChange={handleFilterChange}
                                    placeholder="e.g., 200"
                                    className={`w-full px-4 py-2 rounded-lg ${theme === 'light' ? 'bg-white border-black/20 text-black' : 'bg-gray-800 border-white/20 text-white'} border focus:outline-none`}
                                />
                            </div>
                            <div>
                                <label className={`block text-sm mb-2 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Method</label>
                                <select
                                    name="method"
                                    value={filters.method}
                                    onChange={handleFilterChange}
                                    className={`w-full px-4 py-2 rounded-lg ${theme === 'light' ? 'bg-white border-black/20 text-black' : 'bg-gray-800 border-white/20 text-white'} border focus:outline-none`}
                                >
                                    <option value="">All Methods</option>
                                    <option value="GET">GET</option>
                                    <option value="POST">POST</option>
                                    <option value="PUT">PUT</option>
                                    <option value="DELETE">DELETE</option>
                                </select>
                            </div>
                            <div>
                                <label className={`block text-sm mb-2 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>From Date</label>
                                <input
                                    type="datetime-local"
                                    name="from"
                                    value={filters.from}
                                    onChange={handleFilterChange}
                                    className={`w-full px-4 py-2 rounded-lg ${theme === 'light' ? 'bg-white border-black/20 text-black' : 'bg-gray-800 border-white/20 text-white'} border focus:outline-none`}
                                />
                            </div>
                            <div>
                                <label className={`block text-sm mb-2 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>To Date</label>
                                <input
                                    type="datetime-local"
                                    name="to"
                                    value={filters.to}
                                    onChange={handleFilterChange}
                                    className={`w-full px-4 py-2 rounded-lg ${theme === 'light' ? 'bg-white border-black/20 text-black' : 'bg-gray-800 border-white/20 text-white'} border focus:outline-none`}
                                />
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={handleApplyFilter}
                                className={`px-6 py-2 rounded-full flex items-center space-x-2 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'} transition-all`}
                            >
                                <Search size={18} />
                                <span>Apply Filters</span>
                            </button>
                            <button
                                onClick={handleClearFilters}
                                className={`px-6 py-2 rounded-full border ${theme === 'light' ? 'border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white' : 'border-purple-600 text-purple-400 hover:bg-purple-600 hover:text-white'} transition-all`}
                            >
                                Clear Filters
                            </button>
                        </div>
                    </div>
                )}

                {/* Logs Table */}
                <div className={`${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl overflow-hidden`}>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className={`${theme === 'light' ? 'bg-blue-100/50' : 'bg-purple-900/30'}`}>
                            <tr>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>Timestamp</th>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>Username</th>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>Method</th>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>Path</th>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>Status</th>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>Duration</th>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>IP</th>
                                <th className={`px-4 py-3 text-left text-sm font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>Actions</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-white/10">
                            {logs.map((log, index) => (
                                <tr key={log.id || index} className={`${theme === 'light' ? 'hover:bg-blue-50/50' : 'hover:bg-white/5'} transition-colors`}>
                                    <td className={`px-4 py-3 text-sm ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                                        {log.createdAt ? new Date(log.createdAt).toLocaleString() : 'N/A'}
                                    </td>
                                    <td className={`px-4 py-3 text-sm font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                        {log.username || 'Anonymous'}
                                    </td>
                                    <td className={`px-4 py-3 text-sm font-bold ${getMethodColor(log.method)}`}>
                                        {log.method || 'N/A'}
                                    </td>
                                    <td className={`px-4 py-3 text-sm ${theme === 'light' ? 'text-black/80' : 'text-white/80'} truncate max-w-xs`} title={log.path + (log.queryString ? '?' + log.queryString : '')}>
                                        {log.path || 'N/A'}{log.queryString && <span className="text-xs opacity-60">?{log.queryString.substring(0, 20)}{log.queryString.length > 20 ? '...' : ''}</span>}
                                    </td>
                                    <td className={`px-4 py-3 text-sm font-bold ${getStatusColor(log.status)}`}>
                                        {log.status || 'N/A'}
                                    </td>
                                    <td className={`px-4 py-3 text-sm ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                                        {log.durationMs ? `${log.durationMs}ms` : 'N/A'}
                                    </td>
                                    <td className={`px-4 py-3 text-sm ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                                        {log.remoteAddr || 'N/A'}
                                    </td>
                                    <td className={`px-4 py-3 text-sm`}>
                                        <button
                                            onClick={() => handleViewDetails(log.id)}
                                            className={`p-2 rounded-lg ${theme === 'light' ? 'hover:bg-blue-100 text-blue-600' : 'hover:bg-purple-900/30 text-purple-400'} transition-colors`}
                                            title="View Details"
                                        >
                                            <Eye size={18} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className={`flex items-center justify-between px-4 py-4 border-t ${theme === 'light' ? 'border-black/10' : 'border-white/10'}`}>
                            <button
                                onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                                disabled={currentPage === 0}
                                className={`px-4 py-2 rounded-lg flex items-center space-x-2 ${
                                    currentPage === 0
                                        ? theme === 'light' ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                        : theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                                } transition-all`}
                            >
                                <ChevronLeft size={18} />
                                <span>Previous</span>
                            </button>
                            <span className={`text-sm ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>
                Page {currentPage + 1} of {totalPages}
              </span>
                            <button
                                onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))}
                                disabled={currentPage >= totalPages - 1}
                                className={`px-4 py-2 rounded-lg flex items-center space-x-2 ${
                                    currentPage >= totalPages - 1
                                        ? theme === 'light' ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                        : theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                                } transition-all`}
                            >
                                <span>Next</span>
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    )}
                </div>
            </main>

            <footer className={`relative z-10 ${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border-t border-${theme === 'light' ? 'black/10' : 'white/10'} py-8 mt-16`}>
                <div className="container mx-auto px-6 sm:px-10 text-center">
                    <div className={`text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                        © {new Date().getFullYear()} Code Review Hub. All rights reserved.
                    </div>
                </div>
            </footer>

            {/* Custom Animations */}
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