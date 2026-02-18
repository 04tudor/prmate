import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getUserInfo } from '../api/user';
import { getUserStats, getCostStats, getDistinctReposByUsername } from '../api/statistics';
import {
    BarChart3,
    DollarSign,
    Filter,
    Search,
    X,
    TrendingUp,
    GitPullRequest,
    Star,
    Clock,
    MessageSquare,
    BookOpen,
    Layers
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import AppLayout from '../components/AppLayout';
import { AI_MODELS } from '../constants/StringConstants';

const FEEDBACK_TYPES = ['PR_REVIEW', 'PUSH_REVIEW', 'PROJECT_ANALYSIS', 'PROJECT_AUDIT'];
const STATUSES = ['PROCESSING', 'COMPLETED', 'FAILED'];

export default function StatisticsPage() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [costLoading, setCostLoading] = useState(false);
    const [error, setError] = useState(null);

    const [userStats, setUserStats] = useState(null);
    const [costStats, setCostStats] = useState(null);

    const [filterOpen, setFilterOpen] = useState(false);
    const [usernameInput, setUsernameInput] = useState('');
    const [searchedUsername, setSearchedUsername] = useState('');
    const [initialLoadDone, setInitialLoadDone] = useState(false);
    const [repositories, setRepositories] = useState([]);
    const [repoSearch, setRepoSearch] = useState('');
    const [repoDropdownOpen, setRepoDropdownOpen] = useState(false);

    const [filters, setFilters] = useState({
        date: '',
        model: '',
        status: '',
        feedbackType: '',
        repoFullName: ''
    });

    const navigate = useNavigate();
    const { theme, setTheme } = useTheme();

    useEffect(() => {
        async function fetchUser() {
            try {
                const u = await getUserInfo();
                if (u && u.username) {
                    setUser(u);
                }
            } catch {
                console.log('Not logged in');
            }
        }
        fetchUser();
    }, [navigate]);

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

    useEffect(() => {
        if (user && !initialLoadDone) {
            setUsernameInput(user.username);
            setSearchedUsername(user.username);
            setInitialLoadDone(true);
            setLoading(false);
            loadStatsForUser(user.username);
        }
    }, [user]);

    const loadStatsForUser = async (username) => {
        setLoading(true);
        setError(null);
        try {
            const stats = await getUserStats(username);
            setUserStats(stats);
        } catch (err) {
            setError('Failed to fetch user statistics');
            setUserStats(null);
        } finally {
            setLoading(false);
        }
        await Promise.all([
            fetchCostStats(username, filters),
            fetchDistinctRepos(username)
        ]);
    };

    const fetchDistinctRepos = async (username) => {
        try {
            const repos = await getDistinctReposByUsername(username);
            setRepositories(Array.isArray(repos) ? repos : []);
        } catch (err) {
            console.error('Failed to load repos for user', err);
            setRepositories([]);
        }
    };

    const handleSearch = async () => {
        if (!usernameInput.trim()) return;
        setSearchedUsername(usernameInput.trim());
        await loadStatsForUser(usernameInput.trim());
    };

    const fetchCostStats = async (username, currentFilters) => {
        setCostLoading(true);
        try {
            const cost = await getCostStats({
                username,
                date: currentFilters.date || undefined,
                model: currentFilters.model || undefined,
                status: currentFilters.status || undefined,
                feedbackType: currentFilters.feedbackType || undefined,
                repoFullName: currentFilters.repoFullName || undefined,
            });
            setCostStats(cost);
        } catch (err) {
            setError('Failed to fetch cost statistics');
            setCostStats(null);
        } finally {
            setCostLoading(false);
        }
    };

    const handleApplyFilters = async () => {
        if (!searchedUsername) return;
        setFilterOpen(false);
        await fetchCostStats(searchedUsername, filters);
    };

    const handleClearFilters = async () => {
        const cleared = { date: '', model: '', status: '', feedbackType: '', repoFullName: '' };
        setFilters(cleared);
        setRepoSearch('');
        setFilterOpen(false);
        if (searchedUsername) {
            await fetchCostStats(searchedUsername, cleared);
        }
    };

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    const formatCost = (val) => {
        if (val == null) return '$0.000000';
        return `$${Number(val).toFixed(6)}`;
    };

    const formatDate = (val) => {
        if (!val || val === '0001-01-01T00:00:00') return 'Never';
        return new Date(val).toLocaleString();
    };

    const activeFiltersCount = Object.values(filters).filter(Boolean).length;

    if (loading && !user) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                <span className="ml-2">Loading...</span>
            </div>
        );
    }

    return (
        <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            <AppLayout user={user} theme={theme} onThemeChange={setTheme} onError={setError}>

                <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">

                    {/* Header */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                        <h2 className="text-2xl font-bold">Statistics</h2>
                        <Link
                            to="/dashboard"
                            className={`text-sm font-medium ${theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-600 hover:text-purple-500'} underline-offset-2 hover:underline`}
                        >
                            Back to Dashboard
                        </Link>
                    </div>

                    {/* Error */}
                    {error && (
                        <div className={`mb-6 p-4 rounded-xl ${theme === 'light' ? 'bg-red-100 text-red-800 border-red-300' : 'bg-red-900/30 text-red-400 border-red-700'} border`}>
                            {error}
                        </div>
                    )}

                    {/* Search Bar */}
                    <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-4 mb-6 shadow-xl`}>
                        <p className={`text-sm font-semibold mb-3 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>Search by reviewer username</p>
                        <div className="flex gap-3 flex-wrap">
                            <input
                                type="text"
                                value={usernameInput}
                                onChange={(e) => setUsernameInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                placeholder="Enter username..."
                                className={`flex-1 min-w-0 px-4 py-2.5 rounded-lg border focus:outline-none focus:ring-2 ${
                                    theme === 'light'
                                        ? 'bg-white border-gray-300 text-black focus:ring-blue-500'
                                        : 'bg-gray-800 border-gray-600 text-white focus:ring-purple-500'
                                }`}
                            />
                            <button
                                onClick={handleSearch}
                                className={`px-6 py-2.5 rounded-lg flex items-center space-x-2 font-semibold shadow-lg transition-all ${
                                    theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                                }`}
                            >
                                <Search size={18} />
                                <span>Search</span>
                            </button>
                        </div>
                    </div>

                    {/* User Stats Cards */}
                    {userStats && (
                        <>
                            <div className="mb-2">
                                <p className={`text-sm font-semibold ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                                    User overview — <span className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'}>{searchedUsername}</span>
                                </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">

                                {/* Total Reviews */}
                                <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Total Reviews</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`}>{userStats.totalReviews ?? 0}</p>
                                        </div>
                                        <GitPullRequest className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'} size={40} />
                                    </div>
                                </div>

                                {/* Avg Rate */}
                                <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Avg Rating</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-yellow-400'}`}>{userStats.avgRate ?? 0}</p>
                                        </div>
                                        <Star className={theme === 'light' ? 'text-blue-600' : 'text-yellow-400'} size={40} />
                                    </div>
                                </div>

                                {/* Avg Comment Length */}
                                <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Avg Comment Length</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-blue-400'}`}>{userStats.avgCommentLength ?? 0}<span className="text-base font-normal ml-1">chars</span></p>
                                        </div>
                                        <MessageSquare className={theme === 'light' ? 'text-blue-600' : 'text-blue-400'} size={40} />
                                    </div>
                                </div>

                                {/* Distinct Repos */}
                                <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Repos Reviewed</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-green-400'}`}>{userStats.distinctRepos ?? 0}</p>
                                        </div>
                                        <BookOpen className={theme === 'light' ? 'text-blue-600' : 'text-green-400'} size={40} />
                                    </div>
                                </div>

                                {/* Last Feedback */}
                                <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl sm:col-span-2`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Last Feedback At</p>
                                            <p className={`text-xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-indigo-400'}`}>{formatDate(userStats.lastFeedbackAt)}</p>
                                        </div>
                                        <Clock className={theme === 'light' ? 'text-blue-600' : 'text-indigo-400'} size={40} />
                                    </div>
                                </div>
                            </div>

                            {/* Cost Section Header + Filter Button */}
                            <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-4 mb-6 flex flex-wrap gap-4 items-center justify-between shadow-xl`}>
                                <div className="flex items-center gap-3">
                                    <DollarSign className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'} size={22} />
                                    <span className="font-bold text-lg">Cost Statistics</span>
                                    {activeFiltersCount > 0 && (
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`}>
                                            {activeFiltersCount} filter{activeFiltersCount > 1 ? 's' : ''} active
                                        </span>
                                    )}
                                </div>
                                <button
                                    onClick={() => setFilterOpen(!filterOpen)}
                                    className={`px-4 py-2 rounded-lg flex items-center space-x-2 transition-all shadow-lg ${
                                        theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                                    }`}
                                >
                                    <Filter size={18} />
                                    <span>Filter</span>
                                </button>
                            </div>

                            {/* Filter Panel */}
                            {filterOpen && (
                                <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 mb-6 shadow-xl`}>
                                    <h3 className={`text-xl font-bold mb-4 ${theme === 'light' ? 'text-black' : 'text-white'}`}>Filter Cost Stats</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">

                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Date</label>
                                            <input
                                                type="date"
                                                name="date"
                                                value={filters.date}
                                                onChange={handleFilterChange}
                                                className={`w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:ring-2 ${theme === 'light' ? 'bg-white border-gray-300 text-black focus:ring-blue-500' : 'bg-gray-800 border-gray-600 text-white focus:ring-purple-500'}`}
                                            />
                                        </div>

                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Model</label>
                                            <select
                                                name="model"
                                                value={filters.model}
                                                onChange={handleFilterChange}
                                                className={`w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:ring-2 ${theme === 'light' ? 'bg-white border-gray-300 text-black focus:ring-blue-500' : 'bg-gray-800 border-gray-600 text-white focus:ring-purple-500'}`}
                                            >
                                                <option value="">All Models</option>
                                                {['ChatGPT', 'Anthropic', 'Gemini'].map(ai => (
                                                    <optgroup key={ai} label={ai}>
                                                        {AI_MODELS.filter(m => m.ai === ai).map(m => (
                                                            <option key={m.id} value={m.model}>{m.label}</option>
                                                        ))}
                                                    </optgroup>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Status</label>
                                            <select
                                                name="status"
                                                value={filters.status}
                                                onChange={handleFilterChange}
                                                className={`w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:ring-2 ${theme === 'light' ? 'bg-white border-gray-300 text-black focus:ring-blue-500' : 'bg-gray-800 border-gray-600 text-white focus:ring-purple-500'}`}
                                            >
                                                <option value="">All Statuses</option>
                                                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Feedback Type</label>
                                            <select
                                                name="feedbackType"
                                                value={filters.feedbackType}
                                                onChange={handleFilterChange}
                                                className={`w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:ring-2 ${theme === 'light' ? 'bg-white border-gray-300 text-black focus:ring-blue-500' : 'bg-gray-800 border-gray-600 text-white focus:ring-purple-500'}`}
                                            >
                                                <option value="">All Types</option>
                                                {FEEDBACK_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Repository</label>
                                            <select
                                                name="repoFullName"
                                                value={filters.repoFullName}
                                                onChange={handleFilterChange}
                                                className={`w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:ring-2 ${theme === 'light' ? 'bg-white border-gray-300 text-black focus:ring-blue-500' : 'bg-gray-800 border-gray-600 text-white focus:ring-purple-500'}`}
                                            >
                                                <option value="">All Repositories</option>
                                                {repositories.map(repoName => (
                                                    <option key={repoName} value={repoName}>{repoName}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex gap-3">
                                        <button
                                            onClick={handleApplyFilters}
                                            className={`px-6 py-2.5 rounded-lg flex items-center space-x-2 font-semibold shadow-lg transition-all ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'}`}
                                        >
                                            <Search size={18} />
                                            <span>Apply Filters</span>
                                        </button>
                                        <button
                                            onClick={handleClearFilters}
                                            className={`px-6 py-2.5 rounded-lg border flex items-center space-x-2 font-semibold transition-all ${theme === 'light' ? 'border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white' : 'border-purple-600 text-purple-400 hover:bg-purple-600 hover:text-white'}`}
                                        >
                                            <X size={18} />
                                            <span>Clear Filters</span>
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Cost Stats Cards */}
                            {costLoading ? (
                                <div className="flex items-center justify-center py-12">
                                    <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                                    <span className="ml-2">Loading cost stats...</span>
                                </div>
                            ) : costStats && (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">

                                        {/* Total Cost */}
                                        <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Total Cost</p>
                                                    <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-green-400'}`}>{formatCost(costStats.totalCost)}</p>
                                                </div>
                                                <DollarSign className={theme === 'light' ? 'text-blue-600' : 'text-green-400'} size={40} />
                                            </div>
                                        </div>

                                        {/* Feedback Count */}
                                        <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'} mb-1`}>Feedback Count</p>
                                                    <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`}>{costStats.feedbackCount ?? 0}</p>
                                                </div>
                                                <Layers className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'} size={40} />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Active Filters Summary */}
                                    {activeFiltersCount > 0 && (
                                        <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-4 shadow-xl`}>
                                            <p className={`text-sm font-semibold mb-2 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>Active Filters</p>
                                            <div className="flex flex-wrap gap-2">
                                                {costStats.date && (
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`}>
                                                        Date: {costStats.date}
                                                    </span>
                                                )}
                                                {costStats.model && (
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`}>
                                                        Model: {costStats.model}
                                                    </span>
                                                )}
                                                {costStats.status && (
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`}>
                                                        Status: {costStats.status}
                                                    </span>
                                                )}
                                                {costStats.feedbackType && (
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`}>
                                                        Type: {costStats.feedbackType}
                                                    </span>
                                                )}
                                                {costStats.repoFullName && (
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`}>
                                                        Repo: {costStats.repoFullName}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    )}

                    {/* Empty state */}
                    {!userStats && !loading && (
                        <div className={`${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-12 shadow-xl flex flex-col items-center justify-center text-center`}>
                            <BarChart3 size={56} className={`mb-4 ${theme === 'light' ? 'text-blue-600/40' : 'text-purple-400/40'}`} />
                            <p className={`text-lg font-semibold ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>Search a username to view statistics</p>
                            <p className={`text-sm mt-1 ${theme === 'light' ? 'text-black/30' : 'text-white/30'}`}>Enter a reviewer username above and press Search</p>
                        </div>
                    )}

                </main>

                <footer className={`relative z-10 backdrop-blur-lg border-t py-8 mt-16 ${theme === 'light' ? 'bg-white/70 border-black/10' : 'bg-black/70 border-white/10'}`}>
                    <div className="container mx-auto px-6 sm:px-10 text-center">
                        <div className={`text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                            © {new Date().getFullYear()} Code Review Hub. All rights reserved.
                        </div>
                    </div>
                </footer>

            </AppLayout>

            <style>{`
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