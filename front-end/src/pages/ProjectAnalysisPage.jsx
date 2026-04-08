import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Link, useNavigate } from 'react-router-dom';
import { FaCheckCircle, FaSearch, FaCodeBranch, FaChartLine, FaClipboardCheck } from 'react-icons/fa';
import { Spinner } from 'react-bootstrap';
import { getUserInfo } from '../api/user';
import { getMyRepositories, getRepositoryByFullName, analyzeProject, getRepositoryBranches, auditProject } from '../api/repository';
import { retryFailedFeedback } from '../api/feedback';
import { useFeedbacks } from '../hooks/UseFeedbacks';
import { getAllAiModels } from '../api/chat';
import { FeedbackCard } from '../components/FeedbackCard';
import { FeedbackFilters } from '../components/FeedbackFilters';
import { Pagination, PaginationSimple } from '../components/Pagination';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import AppLayout from '../components/AppLayout';
import Footer from "../components/Footer";

export default function ProjectAnalysisPage() {
    const [user, setUser] = useState(null);
    const [repositories, setRepositories] = useState([]);
    const [filteredRepositories, setFilteredRepositories] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedRepo, setSelectedRepo] = useState(null);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [loadingBranches, setLoadingBranches] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isAuditing, setIsAuditing] = useState(false);
    const [popup, setPopup] = useState({ visible: false, stage: null, prId: null });
    const [collapsedFeedbacks, setCollapsedFeedbacks] = useState({});
    const [retryingFeedbacks, setRetryingFeedbacks] = useState(new Set());
    const [feedbackDetails, setFeedbackDetails] = useState({});
    const [confirmModal, setConfirmModal] = useState({ visible: false, type: null });
    const [allModels, setAllModels] = useState([]);
    const [selectedModel, setSelectedModel] = useState(null);

    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();
    const didFetchRef = useRef(false);
    const fetchedIdsRef = useRef(new Set());

    const {
        feedbacks,
        allRepositories,
        currentPage,
        totalPages,
        totalElements,
        pageSize,
        hasNext,
        hasPrevious,
        selectedRepo: selectedRepoFilter,
        selectedAuthor,
        selectedType,
        searchId,
        initialize,
        refresh,
        nextPage,
        previousPage,
        changePageSize,
        updateFilters,
        getGroupedFeedbacks,
        setError: setFeedbackError,
        fetchFeedbackDetails
    } = useFeedbacks();

    const availableRepos = useMemo(() => {
        return ['all', ...allRepositories];
    }, [allRepositories]);

    const projectFeedbacks = useMemo(() => {
        return feedbacks.filter(fb => fb.isProjectAnalysis() || fb.isProjectAudit());
    }, [feedbacks]);

    const grouped = useMemo(() => {
        const allGrouped = getGroupedFeedbacks();
        const filteredGrouped = {};

        Object.entries(allGrouped).forEach(([repo, items]) => {
            const projectItems = items.filter(fb => fb.isProjectAnalysis() || fb.isProjectAudit());
            if (projectItems.length > 0) {
                filteredGrouped[repo] = projectItems;
            }
        });

        return filteredGrouped;
    }, [getGroupedFeedbacks]);

    useEffect(() => {
        const newCollapsed = projectFeedbacks.reduce((acc, fb) => {
            if (!(fb.id in collapsedFeedbacks)) {
                acc[fb.id] = true;
            } else {
                acc[fb.id] = collapsedFeedbacks[fb.id];
            }
            return acc;
        }, {});
        setCollapsedFeedbacks(newCollapsed);
    }, [projectFeedbacks]);


    useEffect(() => {
        async function loadModels() {
            try {
                const models = await getAllAiModels();
                setAllModels(models);
            } catch (e) {
                console.error('Error loading AI models:', e);
                setError('Failed to load AI models: ' + e.message);
            }
        }
        loadModels();
    }, []);

    useEffect(() => {
        if (allModels.length > 0 && selectedRepo) {
            setSelectedModel(selectedRepo.aiModelDto || allModels[0]);
        }
    }, [allModels, selectedRepo]);

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function load() {
            try {
                const userDto = await getUserInfo();
                setUser(userDto);

                if (!userDto) {
                    return;
                }

                const repos = await getMyRepositories();
                setRepositories(repos);
                setFilteredRepositories(repos);

                if (repos.length > 0) {
                    await loadRepositoryConfig(repos[0].fullName);
                }

                await initialize({ selectedType: 'PROJECT' });

            } catch (e) {
                setError(e.message || 'Error loading data.');
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [navigate, initialize, updateFilters]);

    useEffect(() => {
        if (searchQuery.trim() === '') {
            setFilteredRepositories(repositories);
        } else {
            const filtered = repositories.filter(repo =>
                repo.fullName.toLowerCase().includes(searchQuery.toLowerCase())
            );
            setFilteredRepositories(filtered);
        }
    }, [searchQuery, repositories]);

    const loadRepositoryConfig = async (repoFullName) => {
        try {
            setLoadingBranches(true);
            const config = await getRepositoryByFullName(repoFullName);
            setSelectedRepo(config);

            setSelectedModel(config.aiModelDto || (allModels.length > 0 ? allModels[0] : null));

            const branchList = await getRepositoryBranches(config.id);
            setBranches(branchList);

            if (branchList.length > 0) {
                const defaultBranch = branchList.find(b => b === 'main' || b === 'master') || branchList[0];
                setSelectedBranch(defaultBranch);
            } else {
                setSelectedBranch('');
            }
        } catch (e) {
            console.error('Error loading repository:', e);
            setError('Error loading repository: ' + (e.message || 'Unknown error'));
            setBranches([]);
            setSelectedBranch('');
        } finally {
            setLoadingBranches(false);
        }
    };

    const handleRepositoryChange = async (repoFullName) => {
        if (repoFullName === selectedRepo?.fullName) return;
        await loadRepositoryConfig(repoFullName);
    };

    const handleAnalyzeProject = async () => {
        if (!selectedRepo) {
            setError('No repository selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        if (!selectedBranch) {
            setError('No branch selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        if (!selectedModel || !selectedModel.ai || !selectedModel.model) {
            setError('No AI model selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        setIsAnalyzing(true);
        setError(null);

        try {
            await analyzeProject(selectedRepo.id, selectedBranch, selectedModel.ai, selectedModel.model);
            setSuccessMessage(`Project analysis started for branch "${selectedBranch}"!`);
            setTimeout(() => setSuccessMessage(null), 5000);
        } catch (e) {
            setError('Error starting project analysis: ' + (e.message || 'Unknown error'));
            setTimeout(() => setError(null), 5000);
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleAuditProject = async () => {
        if (!selectedRepo) {
            setError('No repository selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        if (!selectedBranch) {
            setError('No branch selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        if (!selectedModel || !selectedModel.ai || !selectedModel.model) {
            setError('No AI model selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        setIsAuditing(true);
        setError(null);

        try {
            await auditProject(selectedRepo.id, selectedBranch, selectedModel.ai, selectedModel.model);
            setSuccessMessage(`Project audit started for branch "${selectedBranch}"!`);
            setTimeout(() => setSuccessMessage(null), 5000);
        } catch (e) {
            setError('Error starting project audit: ' + (e.message || 'Unknown error'));
            setTimeout(() => setError(null), 5000);
        } finally {
            setIsAuditing(false);
        }
    };

    const handleExpand = useCallback((feedbackId) => {
        setCollapsedFeedbacks((prev) => {
            const isCurrentlyCollapsed = prev[feedbackId] ?? true;

            if (isCurrentlyCollapsed && !feedbackDetails[feedbackId] && !fetchedIdsRef.current.has(feedbackId)) {
                fetchedIdsRef.current.add(feedbackId);
                fetchFeedbackDetails(feedbackId).then((details) => {
                    if (details) {
                        setFeedbackDetails((prevDetails) => ({
                            ...prevDetails,
                            [feedbackId]: details,
                        }));
                    }
                });
            }

            return {
                ...prev,
                [feedbackId]: !isCurrentlyCollapsed,
            };
        });
    }, [feedbackDetails, fetchFeedbackDetails]);

    const handleAnalyzeClick = () => setConfirmModal({ visible: true, type: 'analyze' });
    const handleAuditClick = () => setConfirmModal({ visible: true, type: 'audit' });

    const handleConfirm = async () => {
        setConfirmModal({ visible: false, type: null });
        if (confirmModal.type === 'analyze') {
            await handleAnalyzeProject();
        } else {
            await handleAuditProject();
        }
    };

    const handleRetryFeedback = async (feedbackId) => {
        try {
            setRetryingFeedbacks(prev => new Set([...prev, feedbackId]));
            await retryFailedFeedback(feedbackId);
            setPopup({ visible: true, stage: 'Retry started - processing...', prId: null });
            setTimeout(() => setPopup({ visible: false, stage: null, prId: null }), 3000);
        } catch (err) {
            console.error('Failed to retry feedback:', err);
            setError(err.message || 'Failed to retry feedback');
            setRetryingFeedbacks(prev => { const s = new Set(prev); s.delete(feedbackId); return s; });
            setPopup({ visible: true, stage: `Retry failed: ${err.message}`, prId: null });
            setTimeout(() => { setPopup({ visible: false, stage: null, prId: null }); setError(null); }, 3000);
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
                            setRetryingFeedbacks(prev => { const s = new Set(prev); s.delete(body.feedbackId); return s; });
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
    }, [user, error, loading, refresh]);

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${
                theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
            }`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${
                    theme === 'light'
                        ? 'border-t-2 border-b-2 border-blue-600'
                        : 'border-t-2 border-b-2 border-purple-600'
                }`}></div>
                <span className="ml-2">Loading Project Analysis...</span>
            </div>
        );
    }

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

            <AppLayout user={user}
                       theme={theme}
                       onThemeChange={setTheme}
                       onError={setError}>

            {/* Success Popup */}
            {successMessage && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${
                    theme === 'light' ? 'bg-white/90' : 'bg-black/90'
                } border ${
                    theme === 'light' ? 'border-black/10' : 'border-white/10'
                } rounded-lg shadow-xl p-4 z-[9999] animate-fade-in`}>
                    <div className="flex items-center justify-center gap-3">
                        <FaCheckCircle size={20} className={theme === 'light' ? 'text-blue-400' : 'text-purple-400'} />
                        <span>{successMessage}</span>
                    </div>
                </div>
            )}

            {/* Error Popup */}
            {error && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${
                    theme === 'light' ? 'bg-white/90' : 'bg-black/90'
                } border border-red-500 rounded-lg shadow-xl p-4 z-[9999] animate-fade-in text-center`}>
                    <span className="text-red-500">{error}</span>
                </div>
            )}

            {/* Processing Popup */}
            {popup.visible && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${
                    theme === 'light' ? 'bg-white/90' : 'bg-black/90'
                } border ${
                    theme === 'light' ? 'border-black/10' : 'border-white/10'
                } rounded-lg shadow-xl p-4 z-[9999] animate-fade-in`}>
                    <div className="flex items-center justify-center gap-3">
                        {popup.stage !== 'Done' ? (
                            <>
                                <div className="relative h-8 w-8">
                                    <div className={`absolute inset-0 rounded-full border-4 border-transparent border-t-current border-r-current animate-spin ${
                                        theme === 'light' ? 'text-blue-500' : 'text-purple-400'
                                    }`} />
                                </div>
                                <span>{popup.stage}</span>
                            </>
                        ) : (
                            <>
                                <FaCheckCircle size={20} className={theme === 'light' ? 'text-blue-400' : 'text-purple-400'} />
                                <span>Complete!</span>
                            </>
                        )}
                    </div>
                </div>
            )}

                {/* Main Content */}
                <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">

                    {/* Page Header */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                        <h2 className="text-2xl font-bold">Project Analysis & Audit</h2>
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

                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

                        <div className="lg:col-span-1 order-1">
                            <div className={`sticky top-6 relative rounded-2xl border ${
                                theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                            } backdrop-blur-md shadow-xl p-6`}>
                                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                                    <FaChartLine className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'} />
                                    Project Setup
                                </h3>

                            {/* Repository Selection */}
                            <div className="mb-5">
                                <label className="block text-sm font-semibold mb-2">Repository</label>
                                <div className="space-y-2">
                                    <div className="relative">
                                        <FaSearch className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                                            theme === 'light' ? 'text-gray-400' : 'text-gray-500'
                                        }`} />
                                        <input
                                            type="text"
                                            placeholder="Search repositories..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className={`w-full pl-10 pr-4 py-2.5 rounded-lg border ${
                                                theme === 'light'
                                                    ? 'bg-white border-gray-300 text-black focus:border-blue-500'
                                                    : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500'
                                            } focus:outline-none focus:ring-2 ${
                                                theme === 'light' ? 'focus:ring-blue-500/30' : 'focus:ring-purple-500/30'
                                            } text-sm`}
                                        />
                                    </div>

                                    <select
                                        value={selectedRepo?.fullName || ''}
                                        onChange={(e) => handleRepositoryChange(e.target.value)}
                                        className={`w-full px-4 py-2.5 rounded-lg border ${
                                            theme === 'light'
                                                ? 'bg-white border-gray-300 text-black'
                                                : 'bg-gray-800 border-gray-600 text-white'
                                        } focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm`}
                                    >
                                        <option value="" disabled>Select repository</option>
                                        {filteredRepositories.map((repo) => (
                                            <option key={repo.id} value={repo.fullName}>
                                                {repo.fullName}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {searchQuery && filteredRepositories.length === 0 && (
                                    <p className={`mt-2 text-xs ${
                                        theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                    }`}>
                                        No repositories found
                                    </p>
                                )}
                            </div>

                            {/* Branch Selection */}
                            {selectedRepo && (
                                <div className="mb-5">
                                    <label className="block text-sm font-semibold mb-2">Branch</label>
                                    <div className="relative">
                                        <FaCodeBranch className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                                            theme === 'light' ? 'text-gray-400' : 'text-gray-500'
                                        }`} />
                                        <select
                                            value={selectedBranch}
                                            onChange={(e) => setSelectedBranch(e.target.value)}
                                            disabled={loadingBranches || branches.length === 0}
                                            className={`w-full pl-10 pr-4 py-2.5 rounded-lg border ${
                                                theme === 'light'
                                                    ? 'bg-white border-gray-300 text-black'
                                                    : 'bg-gray-800 border-gray-600 text-white'
                                            } focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm disabled:opacity-50 disabled:cursor-not-allowed`}
                                        >
                                            {loadingBranches ? (
                                                <option>Loading branches...</option>
                                            ) : branches.length === 0 ? (
                                                <option>No branches available</option>
                                            ) : (
                                                <>
                                                    <option value="" disabled>Select branch</option>
                                                    {branches.map((branch) => (
                                                        <option key={branch} value={branch}>
                                                            {branch}
                                                        </option>
                                                    ))}
                                                </>
                                            )}
                                        </select>
                                    </div>
                                    {loadingBranches && (
                                        <p className={`mt-2 text-xs ${
                                            theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                        } flex items-center gap-2`}>
                                            <Spinner animation="border" size="sm" />
                                            Loading branches...
                                        </p>
                                    )}
                                </div>
                            )}
                                {/* AI Model Selection */}
                                {selectedRepo && allModels.length > 0 && (
                                    <div className="mb-5">
                                        <label className="block text-sm font-semibold mb-2">AI Model</label>
                                        <select
                                            value={selectedModel ? String(selectedModel.id) : ''}
                                            onChange={(e) => {
                                                const model = allModels.find(m => String(m.id) === e.target.value);
                                                setSelectedModel(model);
                                            }}
                                            className={`w-full px-4 py-2.5 rounded-lg border ${
                                                theme === 'light'
                                                    ? 'bg-white border-gray-300 text-black'
                                                    : 'bg-gray-800 border-gray-600 text-white'
                                            } focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm`}
                                        >
                                            {allModels.map((m) => (
                                                <option key={m.id} value={String(m.id)}>
                                                    {m.ai}/{m.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                )}


                                {/* Action Buttons */}
                                {selectedRepo && (
                                    <div className="space-y-3">
                                        <button
                                            onClick={handleAnalyzeClick}
                                            disabled={isAnalyzing || !selectedRepo || !selectedBranch}
                                            className={`w-full px-4 py-3 rounded-lg font-bold text-sm transition flex items-center gap-2 shadow-lg hover:shadow-xl justify-center ${
                                                theme === 'light'
                                                    ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white'
                                                    : 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white'
                                            } disabled:cursor-not-allowed`}
                                        >
                                            {isAnalyzing ? (
                                                <><Spinner animation="border" size="sm" /> Analyzing...</>
                                            ) : (
                                                <><FaChartLine /> Analyze Project</>
                                            )}
                                        </button>

                                        <button
                                            onClick={handleAuditClick}
                                            disabled={isAuditing || !selectedRepo || !selectedBranch}
                                            className={`w-full px-4 py-3 rounded-lg font-bold text-sm transition flex items-center gap-2 shadow-lg hover:shadow-xl justify-center ${
                                                theme === 'light'
                                                    ? 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white'
                                                    : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-700 text-white'
                                            } disabled:cursor-not-allowed`}
                                        >
                                            {isAuditing ? (
                                                <><Spinner animation="border" size="sm" /> Auditing...</>
                                            ) : (
                                                <><FaClipboardCheck /> Audit Project</>
                                            )}
                                        </button>
                                    </div>
                                )}

                                {!selectedRepo && (
                                    <div className={`text-center py-8 ${
                                        theme === 'light' ? 'text-gray-500' : 'text-gray-400'
                                    }`}>
                                        <p className="text-sm">Select a repository to start</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-3 order-2 flex flex-col gap-6">

                            {/* Filters */}
                            <FeedbackFilters
                                theme={theme}
                                selectedRepo={selectedRepoFilter}
                                selectedAuthor={selectedAuthor}
                                selectedType={selectedType}
                                searchId={searchId}
                                availableRepos={availableRepos}
                                availableAuthors={[]}
                                onFilterChange={updateFilters}
                                showProjectFilters={true}
                            />

                            {/* Results */}
                            <div className={`relative rounded-2xl border ${
                                theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                            } backdrop-blur-md shadow-xl p-6`}>
                                <h3 className="text-2xl font-bold mb-6">Results</h3>

                                {projectFeedbacks.length > 0 && (
                                    <div className="mb-6">
                                        <Pagination
                                            theme={theme}
                                            currentPage={currentPage}
                                            totalPages={totalPages}
                                            totalElements={totalElements}
                                            pageSize={pageSize}
                                            itemsOnPage={projectFeedbacks.length}
                                            hasNext={hasNext}
                                            hasPrevious={hasPrevious}
                                            onNextPage={nextPage}
                                            onPreviousPage={previousPage}
                                            onPageSizeChange={changePageSize}
                                        />
                                    </div>
                                )}

                                <div className="mt-6 space-y-6">
                                    {Object.entries(grouped).length === 0 ? (
                                        <div className={`text-center ${
                                            theme === 'light' ? 'text-black/60' : 'text-white/60'
                                        } py-12`}>
                                            <p className="text-lg mb-2">No results found.</p>
                                            <p className="text-sm">Select a repository and click "Analyze" or "Audit" to get started.</p>
                                        </div>
                                    ) : (
                                        Object.entries(grouped).map(([repo, items]) => (
                                            <div key={repo} className="mb-8">
                                                <h3 className="text-xl font-bold mb-4 text-indigo-400">{repo}</h3>
                                                <div className="space-y-4">
                                                    {items.map((fb) => (
                                                        <FeedbackCard
                                                            key={fb.id}
                                                            feedback={feedbackDetails[fb.id] ? feedbackDetails[fb.id] : fb}
                                                            theme={theme}
                                                            isCollapsed={collapsedFeedbacks[fb.id] ?? true}
                                                            onToggleCollapse={() => handleExpand(fb.id)}
                                                            isRetrying={retryingFeedbacks.has(fb.id)}
                                                            onRetry={handleRetryFeedback}
                                                            hideRetry={false}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>

                                {projectFeedbacks.length > 0 && (
                                    <PaginationSimple
                                        theme={theme}
                                        currentPage={currentPage}
                                        totalPages={totalPages}
                                        hasNext={hasNext}
                                        hasPrevious={hasPrevious}
                                        onNextPage={nextPage}
                                        onPreviousPage={previousPage}
                                    />
                                )}
                            </div>

                        </div>
                    </div>
                </main>

                <Footer theme={theme} user={user} />

                {/* Confirmation Modal */}
                {confirmModal.visible && (
                    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
                        <div className={`relative rounded-2xl border shadow-2xl p-6 w-full max-w-md mx-4 ${
                            theme === 'light' ? 'bg-white border-black/10 text-black' : 'bg-gray-900 border-white/10 text-white'
                        }`}>
                            <div className="flex justify-center mb-4">
                                <div className={`p-3 rounded-full ${
                                    theme === 'light' ? 'bg-amber-100' : 'bg-amber-900/30'
                                }`}>
                                    <svg className="w-8 h-8 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                                    </svg>
                                </div>
                            </div>

                            <h3 className="text-xl font-bold text-center mb-2">
                                {confirmModal.type === 'analyze' ? 'Start Project Analysis?' : 'Start Project Audit?'}
                            </h3>

                            <div className={`rounded-lg p-4 mb-4 ${
                                theme === 'light' ? 'bg-amber-50 border border-amber-200' : 'bg-amber-900/20 border border-amber-700/40'
                            }`}>
                                <p className="text-sm text-amber-600 dark:text-amber-400 font-medium mb-2">
                                     This operation can be expensive
                                </p>
                                <p className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-300'}`}>
                                    {confirmModal.type === 'analyze'
                                        ? 'Project analysis reads all files in your repository and sends them to the AI model. Depending on the repository size, this can consume a significant number of tokens and may incur higher costs.'
                                        : 'Project audit collects your full project structure, dependencies, and configuration files. For large projects, this operation may be costly in terms of API token usage.'
                                    }
                                </p>
                                <p className={`text-sm mt-2 font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-200'}`}>
                                    Repository: <span className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'}>{selectedRepo?.fullName}</span>
                                </p>
                                <p className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-200'}`}>
                                    Branch: <span className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'}>{selectedBranch}</span>
                                </p>
                                <p className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-200'}`}>
                                    Model: <span className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'}>{selectedModel?.ai}/{selectedModel?.model}</span>
                                </p>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setConfirmModal({ visible: false, type: null })}
                                    className={`flex-1 px-4 py-2.5 rounded-lg font-semibold text-sm border transition ${
                                        theme === 'light'
                                            ? 'border-gray-300 text-gray-700 hover:bg-gray-100'
                                            : 'border-gray-600 text-gray-300 hover:bg-gray-800'
                                    }`}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleConfirm}
                                    className={`flex-1 px-4 py-2.5 rounded-lg font-semibold text-sm text-white transition ${
                                        confirmModal.type === 'analyze'
                                            ? 'bg-blue-600 hover:bg-blue-700'
                                            : 'bg-emerald-600 hover:bg-emerald-700'
                                    }`}
                                >
                                    {confirmModal.type === 'analyze' ? 'Yes, Analyze' : 'Yes, Audit'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AppLayout>
        </div>
    );
}