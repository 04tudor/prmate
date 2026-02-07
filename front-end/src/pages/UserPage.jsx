import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useFeedbacks } from '../hooks/UseFeedbacks';
import { FeedbackCard } from '../components/FeedbackCard';
import { FeedbackFilters } from '../components/FeedbackFilters';
import { Pagination, PaginationSimple } from '../components/Pagination';
import {
    getUserInfo,
    updateAiPreference,
    logoutUser,
} from '../api/user';
import { retryFailedFeedback } from '../api/feedback';
import { sendChat } from '../api/chat';
import { Link, useNavigate } from 'react-router-dom';
import {
    FaRobot,
    FaCaretDown,
    FaSun,
    FaMoon,
    FaCheckCircle,
    FaCog,
} from 'react-icons/fa';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Settings, LogOut, SunMoon } from 'lucide-react';
import { AI_MODELS } from '../constants/StringConstants';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function UserPage() {
    const [user, setUser] = useState(null);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [themeOptionsOpen, setThemeOptionsOpen] = useState(false);
    const [popup, setPopup] = useState({ visible: false, stage: null, prId: null });
    const [collapsedFeedbacks, setCollapsedFeedbacks] = useState({});
    const [retryingFeedbacks, setRetryingFeedbacks] = useState(new Set());

    const [chatOpen, setChatOpen] = useState(false);
    const [chatMessages, setChatMessages] = useState(() => {
        try {
            const saved = localStorage.getItem('chatMessages');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            console.error('Failed to load chat messages:', e);
            return [];
        }
    });
    const [chatInput, setChatInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [chatSettingsOpen, setChatSettingsOpen] = useState(false);

    const dropdownRef = useRef(null);
    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();
    const didFetchRef = useRef(false);
    const aiModels = AI_MODELS;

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
        return getCurrentRepoAuthors();
    }, [getCurrentRepoAuthors]);

    const grouped = useMemo(() => {
        return getGroupedFeedbacks();
    }, [getGroupedFeedbacks]);

    useEffect(() => {
        const newCollapsed = feedbacks.reduce((acc, fb) => {
            if (!(fb.id in collapsedFeedbacks)) {
                acc[fb.id] = true;
            } else {
                acc[fb.id] = collapsedFeedbacks[fb.id];
            }
            return acc;
        }, {});
        setCollapsedFeedbacks(newCollapsed);
    }, [feedbacks]);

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

                await initialize();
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
        if (chatMessages.length > 0) {
            localStorage.setItem('chatMessages', JSON.stringify(chatMessages));
        }
    }, [chatMessages]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
                setThemeOptionsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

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

    const handleAiModelChange = async (e) => {
        const selectedModel = e.target.value;
        if (!selectedModel) return;

        const selected = aiModels.find((m) => m.model === selectedModel);
        if (!selected) return;

        try {
            await updateAiPreference(selected.ai, selected.model);
            const updatedUser = await getUserInfo();
            setUser(updatedUser);
        } catch (err) {
            console.error('Update AI failed:', err);
            setError(
                err.message?.includes('JSON')
                    ? 'Backend returned unexpected format (text instead of JSON)'
                    : 'Could not update AI model'
            );
        }
    };

    const handleSend = async () => {
        const text = chatInput.trim();

        if (!text) {
            return;
        }

        if (!user?.preferredAiModel) {
            console.warn('No preferred AI model selected');
            setChatMessages((prev) => [
                ...prev,
                { sender: 'ai', text: 'Please select an AI model in settings.' },
            ]);
            return;
        }

        setChatMessages((prev) => [...prev, { sender: 'user', text }]);
        setChatInput('');
        setIsTyping(true);

        const cleanHistory = chatMessages
            .filter((m) => m?.text && typeof m.text === 'string' && m.text.trim().length > 0)
            .map((m) => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                content: m.text.trim(),
            }));

        cleanHistory.push({ role: 'user', content: text });

        try {
            const aiReply = await sendChat(
                user.preferredAiModel.ai,
                user.preferredAiModel.model,
                cleanHistory
            );
            setChatMessages((prev) => [...prev, { sender: 'ai', text: aiReply }]);
        } catch (err) {
            console.error('Chat error:', err);
            let errorMsg = 'Error communicating with AI. Please try again.';
            if (err.message.includes('400') && err.message.includes('non-empty content')) {
                errorMsg = 'Error: empty message detected in conversation. Please try again.';
            }
            setChatMessages((prev) => [...prev, { sender: 'ai', text: errorMsg }]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleClearChat = () => {
        setChatMessages([]);
        localStorage.removeItem('chatMessages');
    };

    const handleLogout = async () => {
        try {
            await logoutUser();
            navigate('/');
        } catch (err) {
            console.error('Logout error:', err);
            setError('Failed to log out. Please try again.');
        }
    };

    const handleThemeToggle = () => setThemeOptionsOpen(!themeOptionsOpen);

    const handleThemeSelect = (selectedTheme) => {
        setTheme(selectedTheme);
        setThemeOptionsOpen(false);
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
                <span className="ml-2">Loading User Page...</span>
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
                className={`relative z-50 px-6 py-4 flex justify-between items-center backdrop-blur-lg border-b ${
                    theme === 'light'
                        ? 'bg-white/90 border-gray-200'
                        : 'bg-black/90 border-gray-800'
                }`}
            >
                <Link
                    to="/"
                    className={`text-2xl font-bold ${
                        theme === 'light' ? 'text-black' : 'text-white'
                    } tracking-wider hover:scale-105 transition no-underline`}
                >
                    Code Review Hub
                </Link>

                <div className="relative" ref={dropdownRef}>
                    <div
                        className="flex items-center gap-3 cursor-pointer"
                        onClick={() => setDropdownOpen(!dropdownOpen)}
                    >
                        {user?.avatar ? (
                            <img
                                src={user.avatar}
                                alt="Avatar"
                                className="w-10 h-10 rounded-full object-cover"
                            />
                        ) : (
                            <div
                                className={`w-10 h-10 ${
                                    theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'
                                } text-white rounded-full flex items-center justify-center text-lg font-bold`}
                            >
                                {user?.getInitials?.() || user?.name?.[0] || '?'}
                            </div>
                        )}
                        <FaCaretDown className={theme === 'light' ? 'text-black' : 'text-white'} />
                    </div>

                    {dropdownOpen && (
                        <div
                            className={`absolute right-0 mt-2 w-48 ${
                                theme === 'light' ? 'bg-white/90' : 'bg-black/80'
                            } border ${
                                theme === 'light' ? 'border-black/10' : 'border-white/10'
                            } rounded-lg shadow-lg z-50`}
                        >
                            <button
                                onClick={handleThemeToggle}
                                className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                    theme === 'light'
                                        ? 'text-black hover:bg-blue-100'
                                        : 'text-white hover:bg-purple-600'
                                }`}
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
                            <button
                                onClick={() => {
                                    navigate('/settings');
                                    setDropdownOpen(false);
                                }}
                                className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                    theme === 'light'
                                        ? 'text-black hover:bg-blue-100'
                                        : 'text-white hover:bg-purple-600'
                                }`}
                            >
                                <Settings size={16} />
                                Settings
                            </button>

                            <button
                                onClick={() => {
                                    handleLogout();
                                    setDropdownOpen(false);
                                }}
                                className={`w-full flex items-center gap-2 text-left px-4 py-2 ${
                                    theme === 'light'
                                        ? 'text-black hover:bg-blue-100'
                                        : 'text-white hover:bg-purple-600'
                                } border-t ${theme === 'light' ? 'border-gray-200' : 'border-gray-700'}`}
                            >
                                <LogOut size={16} />
                                Logout
                            </button>
                        </div>
                    )}
                </div>
            </nav>

            <main className="relative z-40 px-6 py-6 flex-grow">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* Sidebar */}
                    <div className="lg:col-span-1 flex flex-col gap-6">
                        <div
                            className={`relative rounded-2xl border ${
                                theme === 'light'
                                    ? 'border-black/10 bg-white/80'
                                    : 'border-white/10 bg-transparent from-purple-900/60 via-indigo-900/60 to-blue-900/60'
                            } backdrop-blur-md shadow-xl p-6 text-center`}
                        >
                            {user?.avatar ? (
                                <img
                                    src={user.avatar}
                                    alt="Avatar"
                                    className="w-24 h-24 rounded-full object-cover mx-auto ring-4 ring-blue-500/40"
                                />
                            ) : (
                                <div
                                    className={`w-24 h-24 rounded-full ${
                                        theme === 'light' ? 'bg-blue-600/80' : 'bg-purple-600/80'
                                    } flex items-center justify-center mx-auto text-3xl font-bold shadow-md ring-4 ${
                                        theme === 'light' ? 'ring-blue-500/40' : 'ring-purple-500/40'
                                    }`}
                                >
                                    {user?.getInitials?.() || user?.name?.[0] || '?'}
                                </div>
                            )}
                            <h3 className="mt-4 text-2xl font-bold tracking-wide">
                                Hello, {user?.getDisplayName?.() || user?.name || 'User'}!
                            </h3>
                            <p className={`${theme === 'light' ? 'text-black/70' : 'text-white/70'} text-sm`}>
                                {user?.email}
                            </p>
                        </div>
                    </div>

                    {/* Main content */}
                    <div className="lg:col-span-3">
                        <div className="flex flex-col lg:flex-row justify-between items-center mb-6 gap-4">
                            <div className="flex items-center gap-4">
                                <h2 className="text-2xl font-bold feedback-header">Your AI Feedbacks 🧠</h2>
                            </div>

                            <div className="flex flex-col gap-3 items-center sm:items-end">
                                <div className="flex gap-5 items-center">
                                    <Link
                                        to="/create-pr"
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
                                itemsOnPage={feedbacks.length}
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
                    </div>
                </div>
            </main>

            {/* Floating Chat Button */}
            <button
                className={`fixed bottom-8 right-8 z-50 w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 hover:scale-110 ${
                    theme === 'light'
                        ? 'bg-gradient-to-br from-indigo-600 to-purple-600'
                        : 'bg-gradient-to-br from-indigo-700 to-purple-800'
                } text-white`}
                onClick={() => setChatOpen(!chatOpen)}
                title="Chat with AI Assistant"
            >
                <FaRobot size={28} />
            </button>

            {/* Chat Window */}
            {chatOpen && (
                <div
                    className={`fixed bottom-28 right-8 z-50 w-96 h-[500px] rounded-2xl shadow-2xl flex flex-col overflow-hidden border backdrop-blur-xl ${
                        theme === 'light'
                            ? 'bg-white/95 border-gray-200'
                            : 'bg-gray-950/95 border-gray-800'
                    }`}
                >
                    {/* Header */}
                    <div
                        className={`px-6 py-4 flex justify-between items-center font-bold text-lg ${
                            theme === 'light'
                                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white'
                                : 'bg-gradient-to-r from-indigo-700 to-purple-800 text-white'
                        }`}
                    >
                        <span>AI Assistant</span>

                        <div className="flex items-center gap-3">
                            {chatMessages.length > 0 && (
                                <button
                                    onClick={handleClearChat}
                                    className="text-sm hover:opacity-80 transition px-3 py-1 rounded bg-white/20 hover:bg-white/30"
                                    title="Clear chat history"
                                >
                                    Clear
                                </button>
                            )}

                            <button
                                onClick={() => setChatSettingsOpen(!chatSettingsOpen)}
                                className="hover:bg-white/20 p-2 rounded transition"
                            >
                                <FaCog
                                    className={`text-lg transition-transform ${
                                        chatSettingsOpen ? 'rotate-90' : ''
                                    }`}
                                />
                            </button>

                            <button
                                onClick={() => setChatOpen(false)}
                                className="text-2xl hover:opacity-80 transition"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    {chatSettingsOpen && (
                        <div
                            className={`p-4 border-b ${
                                theme === 'light'
                                    ? 'bg-blue-50 border-blue-200'
                                    : 'bg-gray-800 border-gray-700'
                            }`}
                        >
                            <label
                                className={`block text-sm font-medium mb-2 ${
                                    theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                                }`}
                            >
                                AI Model
                            </label>
                            <select
                                value={user?.preferredAiModel?.model || ''}
                                onChange={handleAiModelChange}
                                className={`w-full px-3 py-2 rounded-lg border ${
                                    theme === 'light'
                                        ? 'bg-white border-gray-300 text-black'
                                        : 'bg-gray-900 border-gray-600 text-white'
                                } focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm`}
                            >
                                <option value="">Select AI Model</option>
                                {aiModels.map((m) => (
                                    <option key={m.id} value={m.model}>
                                        {m.label} ({m.ai})
                                    </option>
                                ))}
                            </select>

                            {user?.preferredAiModel && (
                                <p
                                    className={`text-xs mt-2 ${
                                        theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                    }`}
                                >
                                    Current: {user.preferredAiModel.ai} / {user.preferredAiModel.model}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Messages Area */}
                    <div
                        className={`flex-1 p-5 overflow-y-auto space-y-4 ${
                            theme === 'light' ? 'bg-gray-50/90' : 'bg-gray-900/60'
                        }`}
                    >
                        {chatMessages.length === 0 ? (
                            <div
                                className={`text-center py-8 ${
                                    theme === 'light' ? 'text-gray-500' : 'text-gray-400'
                                }`}
                            >
                                <FaRobot size={40} className="mx-auto mb-3 opacity-50" />
                                <p className="text-sm">Start a conversation with your AI assistant</p>
                            </div>
                        ) : (
                            chatMessages.map((msg, i) => (
                                <div
                                    key={i}
                                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    <div
                                        className={`max-w-[80%] rounded-2xl px-5 py-3 prose prose-sm shadow-sm ${
                                            msg.sender === 'user'
                                                ? theme === 'light'
                                                    ? 'bg-gradient-to-br from-indigo-50 to-indigo-100 text-gray-900'
                                                    : 'bg-gradient-to-br from-indigo-700 to-indigo-800 text-white'
                                                : theme === 'light'
                                                    ? 'bg-gray-200/90 text-gray-900'
                                                    : 'bg-gray-800/80 text-gray-200'
                                        }`}
                                    >
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                                    </div>
                                </div>
                            ))
                        )}

                        {/* Typing Indicator */}
                        {isTyping && (
                            <div className="flex justify-start">
                                <div
                                    className={`max-w-[80%] rounded-2xl px-5 py-3 shadow-sm ${
                                        theme === 'light' ? 'bg-gray-200/90' : 'bg-gray-800/80'
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <div className="flex gap-1">
                      <span
                          className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                          style={{ animationDelay: '0ms' }}
                      ></span>
                                            <span
                                                className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                                                style={{ animationDelay: '150ms' }}
                                            ></span>
                                            <span
                                                className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                                                style={{ animationDelay: '300ms' }}
                                            ></span>
                                        </div>
                                        <span
                                            className={`text-sm italic ${
                                                theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                            }`}
                                        >
                      typing...
                    </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Input Area */}
                    <div
                        className={`border-t p-4 flex gap-3 ${
                            theme === 'light'
                                ? 'bg-white border-gray-200'
                                : 'bg-gray-950 border-gray-800'
                        }`}
                    >
                        <input
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && !isTyping && handleSend()}
                            disabled={isTyping}
                            placeholder={isTyping ? 'AI is typing...' : 'Type your message...'}
                            className={`flex-1 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 transition text-base ${
                                theme === 'light'
                                    ? 'bg-gray-100 border border-gray-300 focus:ring-indigo-500'
                                    : 'bg-gray-900 border border-gray-700 focus:ring-indigo-600'
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                        />
                        <button
                            onClick={handleSend}
                            disabled={!chatInput.trim() || isTyping}
                            className={`px-6 rounded-xl font-medium transition text-base ${
                                theme === 'light'
                                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-gray-400'
                                    : 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-gray-600'
                            } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                            {isTyping ? (
                                <span className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  <span>...</span>
                </span>
                            ) : (
                                'Send'
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* Footer */}
            <footer
                className={`relative z-10 ${
                    theme === 'light' ? 'bg-white/70' : 'bg-black/70'
                } backdrop-blur-lg border-t border-${
                    theme === 'light' ? 'black/10' : 'white/10'
                } py-8 mt-16`}
            >
                <div className="container mx-auto px-6 sm:px-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
                    <div>
                        <h5
                            className={`text-2xl font-bold mb-4 ${
                                theme === 'light'
                                    ? 'text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-blue-700'
                                    : 'text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-blue-500'
                            }`}
                        >
                            Code Review Hub
                        </h5>
                        <p className={`text-base ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                            Empowering developers through collaboration and intelligent code review.
                        </p>
                    </div>

                    <div className="sm:col-start-3">
                        <h5
                            className={`text-xl font-bold mb-5 ${
                                theme === 'light' ? 'text-black' : 'text-white'
                            }`}
                        >
                            Connect
                        </h5>
                        <div className="flex justify-center gap-6">
                            {['Twitter', 'GitHub', 'LinkedIn'].map((platform) => (
                                <a
                                    key={platform}
                                    href="#"
                                    className={`${
                                        theme === 'light'
                                            ? 'text-black/70 hover:text-black'
                                            : 'text-white/70 hover:text-white'
                                    } transition-colors text-base`}
                                >
                                    {platform}
                                </a>
                            ))}
                        </div>
                    </div>
                </div>

                <div
                    className={`text-center mt-6 text-sm ${
                        theme === 'light' ? 'text-black/50' : 'text-white/50'
                    }`}
                >
                    © {new Date().getFullYear()} Code Review Hub. All rights reserved.
                </div>
            </footer>

            {/* Global Styles */}
            <style jsx global>{`
        @keyframes gradient-x {
          0%,
          100% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
        }
        .animate-gradient-x {
          background-size: 200% 200%;
          animation: gradient-x 15s ease infinite;
        }

        @keyframes fade-in {
          0% {
            opacity: 0;
            margin-top: -10px;
          }
          100% {
            opacity: 1;
            margin-top: 0;
          }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }

        @keyframes bounce {
          0%,
          80%,
          100% {
            transform: translateY(0);
          }
          40% {
            transform: translateY(-8px);
          }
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

        .prose h1,
        .prose h2,
        .prose h3,
        .prose h4,
        .prose h5,
        .prose h6 {
          color: ${theme === 'light' ? '#1f2937' : '#ffffff'};
        }
        .prose p,
        .prose li {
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

