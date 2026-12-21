'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {getUserInfo} from '../../api/user';
import { getAllAuditLogs, filterAuditLogs, cleanupAuditLogs, getAuditStats, getAuditLogById } from '../../api/audit';
import {Filter, Trash2, BarChart3, ChevronLeft, ChevronRight, Search, Eye} from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import  AppLayout  from '../../components/AppLayout';
import Footer from "../../components/Footer";

export default function AuditLogs() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [logs, setLogs] = useState([]);
    const [stats, setStats] = useState(null);
    const [filterOpen, setFilterOpen] = useState(false);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [selectedLog, setSelectedLog] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [loadingDetail, setLoadingDetail] = useState(false);

    const router = useRouter();
    const { theme, setTheme } = useTheme();

    const userIsSuperAdmin = (userData) => {
        if (!userData) return false;
        if (typeof userData.isSuperAdmin === 'function') {
            return userData.isSuperAdmin();
        }
        return Array.isArray(userData.roles)
            && (userData.roles.includes('ROLE_SUPER_ADMIN') || userData.roles.includes('SUPER_ADMIN'));
    };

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
                if (!u || !u.username) {
                    router.push('/dashboard');
                    return;
                }

                if (!userIsSuperAdmin(u)) {
                    setError('Access denied. Super admin privileges required.');
                    setTimeout(() => router.push('/dashboard'), 2000);
                    return;
                }

                setUser(u);
            } catch (err) {
                console.log('Not logged in');
                router.push('/dashboard');
            } finally {
                setLoading(false);
            }
        }
        fetchUser();
    }, [router]);

    useEffect(() => {
        async function fetchLogs() {
            if (!user) return;

            setLoading(true);
            try {
                const data = await getAllAuditLogs(currentPage, pageSize);
                setLogs(data.content || []);
                setTotalPages(data.page?.totalPages || 0);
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

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme && ['light', 'dark'].includes(savedTheme)) {
            setTheme(savedTheme);
        } else {
            setTheme('dark');
        }
    }, [setTheme]);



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
            setTotalPages(data.page?.totalPages || 0);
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
            setTotalPages(data.page?.totalPages || 0);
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
            setTotalPages(data.page?.totalPages || 0);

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
            case 'ERROR': return theme === 'light' ? 'text-red-700' : 'text-red-400';
            default: return theme === 'light' ? 'text-gray-600' : 'text-gray-400';
        }
    };

    if (loading && !logs.length) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${
                theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
            }`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${
                    theme === 'light'
                        ? 'border-t-2 border-b-2 border-blue-600'
                        : 'border-t-2 border-b-2 border-purple-600'
                }`}></div>
                <span className="ml-2">Loading Audit Logs...</span>
            </div>
        );
    }

    const renderInlinePagination = () => (
        <div className="flex items-center space-x-1">
            <button
                onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                disabled={currentPage === 0}
                className={`p-1.5 rounded-lg flex items-center ${
                    currentPage === 0
                        ? theme === 'light' ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                        : theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                } transition-all`}
            >
                <ChevronLeft size={16} />
            </button>
            <span className={`text-sm font-semibold px-2 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>
                {currentPage + 1} / {totalPages || 1}
            </span>
            <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))}
                disabled={currentPage >= totalPages - 1}
                className={`p-1.5 rounded-lg flex items-center ${
                    currentPage >= totalPages - 1
                        ? theme === 'light' ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                        : theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                } transition-all`}
            >
                <ChevronRight size={16} />
            </button>
        </div>
    );

    const renderPagination = () => (
        totalPages > 1 && (
            <div className={`flex flex-col items-center justify-between px-4 py-4 border-t ${theme === 'light' ? 'border-gray-200' : 'border-white/10'}`}>
                <div className="flex items-center space-x-2 mb-2">
                    <button
                        onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                        disabled={currentPage === 0}
                        className={`px-4 py-2 rounded-lg flex items-center space-x-2 ${
                            currentPage === 0
                                ? theme === 'light' ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                : theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                        } transition-all font-semibold`}
                    >
                        <ChevronLeft size={18} />
                        <span>Previous</span>
                    </button>
                    {/* Page numbers */}
                    {(() => {
                        const pageButtons = [];
                        const maxPagesToShow = 5;
                        let startPage = Math.max(0, currentPage - Math.floor(maxPagesToShow / 2));
                        let endPage = startPage + maxPagesToShow - 1;
                        if (endPage >= totalPages) {
                            endPage = totalPages - 1;
                            startPage = Math.max(0, endPage - maxPagesToShow + 1);
                        }
                        if (startPage > 0) {
                            pageButtons.push(
                                <button key={0} onClick={() => setCurrentPage(0)} className={`px-2 py-1 rounded ${currentPage === 0 ? 'font-bold underline' : ''}`}>1</button>
                            );
                            if (startPage > 1) pageButtons.push(<span key="start-ellipsis">...</span>);
                        }
                        for (let i = startPage; i <= endPage; i++) {
                            pageButtons.push(
                                <button
                                    key={i}
                                    onClick={() => setCurrentPage(i)}
                                    className={`px-2 py-1 rounded ${currentPage === i ? (theme === 'light' ? 'bg-blue-600 text-white font-bold' : 'bg-purple-600 text-white font-bold') : (theme === 'light' ? 'bg-gray-100 text-black' : 'bg-gray-800 text-white')}`}
                                >
                                    {i + 1}
                                </button>
                            );
                        }
                        if (endPage < totalPages - 1) {
                            if (endPage < totalPages - 2) pageButtons.push(<span key="end-ellipsis">...</span>);
                            pageButtons.push(
                                <button key={totalPages - 1} onClick={() => setCurrentPage(totalPages - 1)} className={`px-2 py-1 rounded ${currentPage === totalPages - 1 ? 'font-bold underline' : ''}`}>{totalPages}</button>
                            );
                        }
                        return pageButtons;
                    })()}
                    <button
                        onClick={() => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1))}
                        disabled={currentPage >= totalPages - 1}
                        className={`px-4 py-2 rounded-lg flex items-center space-x-2 ${
                            currentPage >= totalPages - 1
                                ? theme === 'light' ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                : theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                        } transition-all font-semibold`}
                    >
                        <span>Next</span>
                        <ChevronRight size={18} />
                    </button>
                </div>
                <span className={`text-sm font-medium ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>
                    Page {currentPage + 1} of {totalPages}
                </span>
            </div>
        )
    );

    return (
        <div className={`relative min-h-screen ${
            theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
        } overflow-hidden font-['Gabarito'] flex flex-col`}>
            {/* Background */}
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            <AppLayout
                user={user}
                theme={theme}
                onThemeChange={setTheme}
                onError={setError}
            >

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
                                    className={`p-2 rounded-full ${theme === 'light' ? 'hover:bg-gray-200' : 'hover:bg-gray-700'} transition-colors text-2xl leading-none`}
                                >
                                    ✕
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
                <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                        <h2 className="text-2xl font-bold">Audit Logs</h2>
                        <Link
                            href="/dashboard"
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
                        <div className={`mb-6 p-4 rounded-xl ${theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-400'} border ${theme === 'light' ? 'border-red-300' : 'border-red-700'}`}>
                            {error}
                        </div>
                    )}
                    {successMsg && (
                        <div className={`mb-6 p-4 rounded-xl ${theme === 'light' ? 'bg-green-100 text-green-800' : 'bg-green-900/30 text-green-400'} border ${theme === 'light' ? 'border-green-300' : 'border-green-700'}`}>
                            {successMsg}
                        </div>
                    )}

                    {stats && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
                            <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Total Logs</p>
                                        <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`}>{stats.total.toLocaleString()}</p>
                                    </div>
                                    <BarChart3 className={`${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`} size={40} />
                                </div>
                            </div>
                            <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Last 7 Days</p>
                                        <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-blue-400'}`}>{stats.last7Days.toLocaleString()}</p>
                                    </div>
                                    <BarChart3 className={`${theme === 'light' ? 'text-blue-600' : 'text-blue-400'}`} size={40} />
                                </div>
                            </div>
                            <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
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
                    <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-4 mb-6 flex flex-wrap gap-4 items-center justify-between shadow-xl`}>
                        <div className="flex flex-wrap gap-3">
                            <button
                                onClick={() => setFilterOpen(!filterOpen)}
                                className={`px-4 py-2 rounded-lg flex items-center space-x-2 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'} transition-all shadow-lg`}
                            >
                                <Filter size={18} />
                                <span>Filter</span>
                            </button>
                            <button
                                onClick={() => handleCleanup(5)}
                                className={`px-4 py-2 rounded-lg flex items-center space-x-2 border ${theme === 'light' ? 'border-red-600 text-red-600 hover:bg-red-600 hover:text-white' : 'border-red-500 text-red-500 hover:bg-red-500 hover:text-white'} transition-all`}
                            >
                                <Trash2 size={18} />
                                <span>Cleanup (5)</span>
                            </button>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="flex items-center space-x-2">
                                <label className={`text-sm ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Page size:</label>
                                <select
                                    value={pageSize}
                                    onChange={(e) => {
                                        setPageSize(Number(e.target.value));
                                        setCurrentPage(0);
                                    }}
                                    className={`px-3 py-2 rounded-lg ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} border focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                >
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                </select>
                            </div>
                            {renderInlinePagination()}
                        </div>
                    </div>

                    {/* Filter Panel */}
                    {filterOpen && (
                        <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 mb-6 shadow-xl`}>
                            <h3 className={`text-xl font-bold mb-4 ${theme === 'light' ? 'text-black' : 'text-white'}`}>Filter Logs</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                                <div>
                                    <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Username</label>
                                    <input
                                        type="text"
                                        name="username"
                                        value={filters.username}
                                        onChange={handleFilterChange}
                                        placeholder="Enter username"
                                        className={`w-full px-4 py-2.5 rounded-lg ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} border focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Path</label>
                                    <input
                                        type="text"
                                        name="path"
                                        value={filters.path}
                                        onChange={handleFilterChange}
                                        placeholder="e.g., /api/users"
                                        className={`w-full px-4 py-2.5 rounded-lg ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} border focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Status Code</label>
                                    <input
                                        type="number"
                                        name="status"
                                        value={filters.status}
                                        onChange={handleFilterChange}
                                        placeholder="e.g., 200"
                                        className={`w-full px-4 py-2.5 rounded-lg ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} border focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Method</label>
                                    <select
                                        name="method"
                                        value={filters.method}
                                        onChange={handleFilterChange}
                                        className={`w-full px-4 py-2.5 rounded-lg ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} border focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                    >
                                        <option value="">All Methods</option>
                                        <option value="GET">GET</option>
                                        <option value="POST">POST</option>
                                        <option value="PUT">PUT</option>
                                        <option value="DELETE">DELETE</option>
                                        <option value="ERROR">ERROR</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>From Date</label>
                                    <input
                                        type="datetime-local"
                                        name="from"
                                        value={filters.from}
                                        onChange={handleFilterChange}
                                        className={`w-full px-4 py-2.5 rounded-lg ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} border focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>To Date</label>
                                    <input
                                        type="datetime-local"
                                        name="to"
                                        value={filters.to}
                                        onChange={handleFilterChange}
                                        className={`w-full px-4 py-2.5 rounded-lg ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} border focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                    />
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <button
                                    onClick={handleApplyFilter}
                                    className={`px-6 py-2.5 rounded-lg flex items-center space-x-2 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'} transition-all font-semibold shadow-lg`}
                                >
                                    <Search size={18} />
                                    <span>Apply Filters</span>
                                </button>
                                <button
                                    onClick={handleClearFilters}
                                    className={`px-6 py-2.5 rounded-lg border ${theme === 'light' ? 'border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white' : 'border-purple-600 text-purple-400 hover:bg-purple-600 hover:text-white'} transition-all font-semibold`}
                                >
                                    Clear Filters
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Logs Table */}
                    <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl overflow-hidden shadow-xl`}>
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
                                <tbody className={`divide-y ${theme === 'light' ? 'divide-gray-200' : 'divide-white/10'}`}>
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

                        {renderPagination()}
                    </div>
                </main>

                <Footer theme={theme} user={user} />

            </AppLayout>
        </div>
    );
}
