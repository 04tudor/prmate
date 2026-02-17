import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Link, useNavigate } from 'react-router-dom';
import { FaCheckCircle, FaSearch, FaCodeBranch, FaChartLine, FaClipboardCheck } from 'react-icons/fa';
import { Spinner } from 'react-bootstrap';
import { getUserInfo } from '../api/user';
import { getMyRepositories, getRepositoryByFullName, analyzeProject, getRepositoryBranches, auditProject } from '../api/repository';
import { useFeedbacks } from '../hooks/UseFeedbacks';
import { FeedbackCard } from '../components/FeedbackCard';
import { FeedbackFilters } from '../components/FeedbackFilters';
import { Pagination, PaginationSimple } from '../components/Pagination';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import AppLayout from '../components/AppLayout';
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

    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();
    const didFetchRef = useRef(false);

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
        setError: setFeedbackError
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
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function load() {
            try {
                const userDto = await getUserInfo();
                setUser(userDto);

                if (!userDto) {
                    navigate('/login', { replace: true });
                    return;
                }

                const repos = await getMyRepositories();
                setRepositories(repos);
                setFilteredRepositories(repos);

                if (repos.length > 0) {
                    const firstRepo = repos[0];
                    await loadRepositoryConfig(firstRepo.fullName);
                }

                // Initialize with PROJECT type to show all project feedbacks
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

        setIsAnalyzing(true);
        setError(null);

        try {
            await analyzeProject(selectedRepo.id, selectedBranch);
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

        setIsAuditing(true);
        setError(null);

        try {
            await auditProject(selectedRepo.id, selectedBranch);
            setSuccessMessage(`Project audit started for branch "${selectedBranch}"!`);
            setTimeout(() => setSuccessMessage(null), 5000);
        } catch (e) {
            setError('Error starting project audit: ' + (e.message || 'Unknown error'));
            setTimeout(() => setError(null), 5000);
        } finally {
            setIsAuditing(false);
        }
    };


    const toggleCollapse = (feedbackId) => {
        setCollapsedFeedbacks((prev) => ({
            ...prev,
            [feedbackId]: !(prev[feedbackId] ?? true),
        }));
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

            {/*
             * AppLayout gestionează sidebar + header + margin-left.
             */}
            <AppLayout
                user={user}
                theme={theme}
                onThemeChange={setTheme}
                onError={setError}
            >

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

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Results Section */}
                    <div className="lg:col-span-2 order-2 lg:order-1">
                        <div className={`relative rounded-2xl border ${
                            theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                        } backdrop-blur-md shadow-xl p-6`}>
                            <h3 className="text-2xl font-bold mb-6">Analysis & Audit Results</h3>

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
                                                        feedback={fb}
                                                        theme={theme}
                                                        isCollapsed={collapsedFeedbacks[fb.id] ?? true}
                                                        onToggleCollapse={toggleCollapse}
                                                        isRetrying={false}
                                                        onRetry={() => {}}
                                                        hideRetry={true}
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

                    {/* Configuration Sidebar */}
                    <div className="lg:col-span-1 order-1 lg:order-2">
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

                            {/* Selected Info */}
                            {selectedRepo && (
                                <>
                                    <div className={`mb-5 p-4 rounded-lg ${
                                        theme === 'light'
                                            ? 'bg-blue-50 border border-blue-200'
                                            : 'bg-gray-800/50 border border-gray-700'
                                    }`}>
                                        <h4 className="text-sm font-semibold mb-2">Selected</h4>
                                        <p className={`text-xs ${
                                            theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                                        } mb-1 break-words`}>
                                            <span className="font-medium">Repo:</span> {selectedRepo.fullName}
                                        </p>
                                        {selectedBranch && (
                                            <p className={`text-xs ${
                                                theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                                            } mb-1`}>
                                                <span className="font-medium">Branch:</span> {selectedBranch}
                                            </p>
                                        )}
                                        {selectedRepo.aiModel && (
                                            <p className={`text-xs ${
                                                theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                                            }`}>
                                                <span className="font-medium">AI:</span> {selectedRepo.aiModel.ai} - {selectedRepo.aiModel.model}
                                            </p>
                                        )}
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="space-y-3">
                                        <button
                                            onClick={handleAnalyzeProject}
                                            disabled={isAnalyzing || !selectedRepo || !selectedBranch}
                                            className={`w-full px-4 py-3 rounded-lg font-bold text-sm transition flex items-center gap-2 shadow-lg hover:shadow-xl justify-center ${
                                                theme === 'light'
                                                    ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white'
                                                    : 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white'
                                            } disabled:cursor-not-allowed`}
                                        >
                                            {isAnalyzing ? (
                                                <>
                                                    <Spinner animation="border" size="sm" />
                                                    Analyzing...
                                                </>
                                            ) : (
                                                <>
                                                    <FaChartLine />
                                                    Analyze Project
                                                </>
                                            )}
                                        </button>

                                        <button
                                            onClick={handleAuditProject}
                                            disabled={isAuditing || !selectedRepo || !selectedBranch}
                                            className={`w-full px-4 py-3 rounded-lg font-bold text-sm transition flex items-center gap-2 shadow-lg hover:shadow-xl justify-center ${
                                                theme === 'light'
                                                    ? 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white'
                                                    : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-700 text-white'
                                            } disabled:cursor-not-allowed`}
                                        >
                                            {isAuditing ? (
                                                <>
                                                    <Spinner animation="border" size="sm" />
                                                    Auditing...
                                                </>
                                            ) : (
                                                <>
                                                    <FaClipboardCheck />
                                                    Audit Project
                                                </>
                                            )}
                                        </button>
                                    </div>

                                    {/* Configuration Links */}
                                    <div className={`mt-5 pt-4 border-t ${
                                        theme === 'light' ? 'border-gray-200' : 'border-gray-700'
                                    }`}>
                                        <p className={`text-xs ${
                                            theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                        } mb-2`}>
                                            Configure:
                                        </p>
                                        <div className="flex flex-col gap-2">
                                            <Link
                                                to="/admin/prompt"
                                                className={`text-xs font-semibold transition-colors duration-200 underline underline-offset-4 ${
                                                    theme === 'light'
                                                        ? 'text-green-600 hover:text-green-500'
                                                        : 'text-green-400 hover:text-green-300'
                                                }`}
                                            >
                                                Edit Prompts
                                            </Link>
                                            <Link
                                                to="/settings"
                                                className={`text-xs font-semibold transition-colors duration-200 underline underline-offset-4 ${
                                                    theme === 'light'
                                                        ? 'text-green-600 hover:text-green-500'
                                                        : 'text-green-400 hover:text-green-300'
                                                }`}
                                            >
                                                Edit AI Models
                                            </Link>
                                        </div>
                                    </div>
                                </>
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
            `}</style>
        </div>
    );
}