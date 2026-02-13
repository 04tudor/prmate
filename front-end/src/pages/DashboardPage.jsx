import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useFeedbacks } from '../hooks/UseFeedbacks';
import { FeedbackCard } from '../components/FeedbackCard';
import { FeedbackFilters } from '../components/FeedbackFilters';
import { Pagination, PaginationSimple } from '../components/Pagination';
import {getUserInfo} from '../api/user';
import { retryFailedFeedback } from '../api/feedback';
import { Link, useNavigate } from 'react-router-dom';
import {FaCheckCircle} from 'react-icons/fa';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

import UserMenu from "../components/UserMenu";
import ChatWindow from "../components/ChatWindow";

export default function DashboardPage() {
    const [user, setUser] = useState(null);
    const [popup, setPopup] = useState({ visible: false, stage: null, prId: null });
    const [collapsedFeedbacks, setCollapsedFeedbacks] = useState({});
    const [retryingFeedbacks, setRetryingFeedbacks] = useState(new Set());

    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();
    const didFetchRef = useRef(false);

    const {
        feedbacks,
        allFeedbacks,
        allRepositories,
        allAuthors,
        loading,
        error,
        currentPage,
        totalPages,
        totalElements,
        pageSize,
        hasNext,
        hasPrevious,
        selectedRepo,
        selectedAuthor,
        selectedType,
        searchId,
        initialize,
        refresh,
        nextPage,
        previousPage,
        changePageSize,
        updateFilters,
        getCurrentRepoAuthors,
        getGroupedFeedbacks,
        setError
    } = useFeedbacks();

    const availableRepos = useMemo(() => {
        return ['all', ...allRepositories];
    }, [allRepositories]);

    const currentRepoAuthors = useMemo(() => {
        const authors = getCurrentRepoAuthors();
        // Filter out 'Unknown' and empty values
        return authors.filter(author => author && author !== 'Unknown' && author.trim() !== '');
    }, [getCurrentRepoAuthors]);

    const prAndPushFeedbacks = useMemo(() => {
        return feedbacks.filter(fb => !fb.isProjectAnalysis() && !fb.isProjectAudit());
    }, [feedbacks]);

    const grouped = useMemo(() => {
        const allGrouped = getGroupedFeedbacks();
        const filteredGrouped = {};

        Object.entries(allGrouped).forEach(([repo, items]) => {
            const nonProjectItems = items.filter(fb => !fb.isProjectAnalysis() && !fb.isProjectAudit());
            if (nonProjectItems.length > 0) {
                filteredGrouped[repo] = nonProjectItems;
            }
        });

        return filteredGrouped;
    }, [getGroupedFeedbacks]);

    useEffect(() => {
        const newCollapsed = prAndPushFeedbacks.reduce((acc, fb) => {
            if (!(fb.id in collapsedFeedbacks)) {
                acc[fb.id] = true;
            } else {
                acc[fb.id] = collapsedFeedbacks[fb.id];
            }
            return acc;
        }, {});
        setCollapsedFeedbacks(newCollapsed);
    }, [prAndPushFeedbacks]);

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function load() {
            try {
                const u = await getUserInfo();
                setUser(u);
                if (!u) {
                    navigate('/login', { replace: true });
                    return;
                }
                if (!u?.username) {
                    setError('Could not identify your username.');
                    return;
                }

                await initialize({ selectedType: 'PR_AND_PUSH' });

            } catch (e) {
                console.error('Error loading page:', e);
                navigate('/login', { replace: true });
            }
        }
        load();
    }, [navigate, initialize, setError]);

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


    useEffect(() => {
        if (!user || error || loading) return;

        const client = new Client({
            webSocketFactory: () =>
                new SockJS(`${process.env.REACT_APP_BACKEND_URL}/ws-feedback`, null, {
                    transports: ['websocket', 'xhr-streaming', 'xhr-polling'],
                }),
            reconnectDelay: 5000,
            heartbeatIncoming: 4000,
            heartbeatOutgoing: 4000,
            debug: (str) => {
                if (str.includes('ERROR') || str.includes('Exception')) {
                    console.error('[STOMP error]', str);
                }
            },
        });

        client.onConnect = () => {
            console.log('WebSocket CONNECTED – subscribed to /topic/feedback/' + user.username);

            client.subscribe(`/topic/feedback/${user.username}`, async (msg) => {
                try {
                    const body = JSON.parse(msg.body);

                    if (body.stage && body.status !== 'Done') {
                        setPopup({ visible: true, stage: body.stage, prId: null });
                    } else if (body.status === 'Done') {
                        await refresh();

                        if (body.feedbackId) {
                            setRetryingFeedbacks((prev) => {
                                const newSet = new Set(prev);
                                newSet.delete(body.feedbackId);
                                return newSet;
                            });
                        }

                        setPopup({ visible: true, stage: 'Done', prId: body.prId || null });

                        setTimeout(() => {
                            setPopup({ visible: false, stage: null, prId: null });
                        }, 3000);
                    }
                } catch (err) {
                    console.error('WebSocket message error:', err);
                }
            });
        };

        client.onStompError = (frame) => {
            console.error('STOMP Error:', frame.headers?.message || 'Unknown error');
            setError('WebSocket connection error. Please refresh the page.');
        };

        client.activate();

        return () => {
            client.deactivate();
            console.log('WebSocket disconnected');
        };
    }, [user, error, loading, refresh, setError]);

    const toggleCollapse = (feedbackId) => {
        setCollapsedFeedbacks((prev) => ({
            ...prev,
            [feedbackId]: !(prev[feedbackId] ?? true),
        }));
    };

    const handleRetryFeedback = async (feedbackId) => {
        try {
            setRetryingFeedbacks((prev) => new Set([...prev, feedbackId]));

            const result = await retryFailedFeedback(feedbackId);
            console.log('Retry initiated:', result);

            setPopup({
                visible: true,
                stage: 'Retry started - processing...',
                prId: null,
            });

            setTimeout(() => {
                setPopup({ visible: false, stage: null, prId: null });
            }, 3000);
        } catch (err) {
            console.error('Failed to retry feedback:', err);
            setError(err.message || 'Failed to retry feedback');
            setRetryingFeedbacks((prev) => {
                const newSet = new Set(prev);
                newSet.delete(feedbackId);
                return newSet;
            });

            setPopup({
                visible: true,
                stage: `Retry failed: ${err.message}`,
                prId: null,
            });

            setTimeout(() => {
                setPopup({ visible: false, stage: null, prId: null });
                setError(null);
            }, 3000);
        }
    };

    if (loading) {
        return (
            <div
                className={`min-h-screen flex items-center justify-center ${
                    theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
                }`}
            >
                <div
                    className={`animate-spin rounded-full h-8 w-8 ${
                        theme === 'light'
                            ? 'border-t-2 border-b-2 border-blue-600'
                            : 'border-t-2 border-b-2 border-purple-600'
                    }`}
                ></div>
                <span className="ml-2">Loading Dashboard...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div
                className={`min-h-screen flex items-center justify-center ${
                    theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
                }`}
            >
                <div
                    className={`${
                        theme === 'light' ? 'bg-white/70' : 'bg-black/70'
                    } border ${
                        theme === 'light' ? 'border-black/10' : 'border-white/10'
                    } rounded-2xl p-6 text-center`}
                >
                    <h3 className="text-lg font-semibold mb-4">Error</h3>
                    <p>{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div
            className={`relative min-h-screen ${
                theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
            } overflow-hidden font-['Gabarito'] flex flex-col`}
        >
            {/* Background */}
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            {/* Popups */}
            {popup.visible && (
                <div
                    className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${
                        theme === 'light' ? 'bg-white/90' : 'bg-black/90'
                    } border ${
                        theme === 'light' ? 'border-black/10' : 'border-white/10'
                    } rounded-lg shadow-xl p-4 z-[9999] animate-fade-in`}
                >
                    <div className="flex items-center justify-center gap-3">
                        {popup.stage !== 'Done' ? (
                            <>
                                <div className="relative h-8 w-8">
                                    <div
                                        className={`
                                      absolute inset-0 
                                      rounded-full 
                                      border-4 
                                      border-transparent 
                                      border-t-current 
                                      border-r-current 
                                      animate-spin
                                      ${theme === 'light' ? 'text-blue-500' : 'text-purple-400'}
                                    `}
                                    />
                                </div>
                                <span>{popup.stage}</span>
                            </>
                        ) : (
                            <>
                                <FaCheckCircle
                                    size={20}
                                    className={`mr-2 ${
                                        theme === 'light' ? 'text-blue-400' : 'text-purple-400'
                                    }`}
                                />
                                <span>Done</span>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* Navbar */}
            <nav
                className={`relative z-50 px-4 sm:px-6 py-4 flex justify-between items-center backdrop-blur-lg border-b ${
                    theme === 'light'
                        ? 'bg-white/90 border-gray-200'
                        : 'bg-black/90 border-gray-800'
                }`}
            >
                <Link
                    to="/"
                    className={`text-xl sm:text-2xl font-bold ${
                        theme === 'light' ? 'text-black' : 'text-white'
                    } tracking-wider hover:scale-105 transition no-underline`}
                >
                    Code Review Hub
                </Link>

                {/*  UserMenu */}
                <UserMenu
                    user={user}
                    theme={theme}
                    onThemeChange={setTheme}
                    onError={setError}
                />
            </nav>

            <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                    <h2 className="text-2xl font-bold">Your AI Feedbacks</h2>

                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center w-full sm:w-auto">
                        <Link
                            to="/instructions"
                            className={`text-sm font-medium ${
                                theme === 'light'
                                    ? 'text-blue-600 hover:text-blue-500'
                                    : 'text-purple-600 hover:text-purple-500'
                            } underline-offset-2 hover:underline`}
                        >
                            How to use?
                        </Link>

                    </div>
                </div>

                {/* Filters */}
                <FeedbackFilters
                    theme={theme}
                    selectedRepo={selectedRepo}
                    selectedAuthor={selectedAuthor}
                    selectedType={selectedType}
                    searchId={searchId}
                    availableRepos={availableRepos}
                    availableAuthors={currentRepoAuthors}
                    onFilterChange={updateFilters}
                />

                {/* Pagination info & controls */}
                <div className="mb-6">
                    <Pagination
                        theme={theme}
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalElements={totalElements}
                        pageSize={pageSize}
                        itemsOnPage={prAndPushFeedbacks.length}
                        hasNext={hasNext}
                        hasPrevious={hasPrevious}
                        onNextPage={nextPage}
                        onPreviousPage={previousPage}
                        onPageSizeChange={changePageSize}
                    />
                </div>

                {/* Feedback list */}
                <div className="mt-6 space-y-6">
                    {Object.entries(grouped).length === 0 ? (
                        <div
                            className={`text-center ${
                                theme === 'light' ? 'text-black/60' : 'text-white/60'
                            } py-12`}
                        >
                            No feedback found.
                        </div>
                    ) : (
                        Object.entries(grouped).map(([repo, items]) => (
                            <div key={repo} className="mb-8">
                                <h3 className="text-xl font-bold mb-4 text-indigo-400">{repo}</h3>
                                <div className="space-y-4">
                                    {items.map((fb) => (
                                        <FeedbackCard
                                            key={fb.id}
                                            feedback={fb}
                                            theme={theme}
                                            isCollapsed={collapsedFeedbacks[fb.id] ?? true}
                                            onToggleCollapse={toggleCollapse}
                                            isRetrying={retryingFeedbacks.has(fb.id)}
                                            onRetry={handleRetryFeedback}
                                        />
                                    ))}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Bottom pagination controls */}
                <PaginationSimple
                    theme={theme}
                    currentPage={currentPage}
                    totalPages={totalPages}
                    hasNext={hasNext}
                    hasPrevious={hasPrevious}
                    onNextPage={nextPage}
                    onPreviousPage={previousPage}
                />
            </main>

            <ChatWindow
                theme={theme}
                user={user}
                onUserUpdate={setUser}
                onError={setError} />

            {/* Global Styles */}
            <style jsx global>{`
                @keyframes gradient-x {
                    0%, 100% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                }
                .animate-gradient-x {
                    background-size: 200% 200%;
                    animation: gradient-x 15s ease infinite;
                }

                @keyframes fade-in {
                    0% { opacity: 0; margin-top: -10px; }
                    100% { opacity: 1; margin-top: 0; }
                }
                .animate-fade-in {
                    animation: fade-in 0.3s ease-out;
                }

                @keyframes bounce {
                    0%, 80%, 100% { transform: translateY(0); }
                    40% { transform: translateY(-8px); }
                }
                .animate-bounce {
                    animation: bounce 1.4s infinite;
                }

                .overflow-y-auto {
                    scroll-behavior: smooth;
                }

                .overflow-y-auto::-webkit-scrollbar {
                    width: 6px;
                }
                .overflow-y-auto::-webkit-scrollbar-track {
                    background: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
                    border-radius: 3px;
                }
                .overflow-y-auto::-webkit-scrollbar-thumb {
                    background: ${theme === 'light' ? '#d1d5db' : '#4b5563'};
                    border-radius: 3px;
                }
                .overflow-y-auto::-webkit-scrollbar-thumb:hover {
                    background: ${theme === 'light' ? '#9ca3af' : '#6b7280'};
                }

                .prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 {
                    color: ${theme === 'light' ? '#1f2937' : '#ffffff'};
                }
                .prose p, .prose li {
                    color: ${theme === 'light' ? '#4b5563' : '#d1d5db'};
                }
                .prose code {
                    background-color: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
                    color: ${theme === 'light' ? '#1f2937' : '#f3f4f6'};
                    padding: 0.2em 0.4em;
                    border-radius: 0.25rem;
                }
                .prose pre {
                    background-color: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
                    color: ${theme === 'light' ? '#1f2937' : '#f3f4f6'};
                }
            `}</style>
        </div>
    );
}
