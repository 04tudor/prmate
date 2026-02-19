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
    GitPullRequest,
    Star,
    Clock,
    MessageSquare,
    BookOpen,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import AppLayout from '../components/AppLayout';
import { AI_MODELS } from '../constants/StringConstants';
import Footer from "../components/Footer";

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

    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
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
                if (u && u.username) setUser(u);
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
        } catch {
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
        } catch {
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
                startDate: currentFilters.startDate || undefined,
                endDate: currentFilters.endDate || undefined,
                model: currentFilters.model || undefined,
                status: currentFilters.status || undefined,
                feedbackType: currentFilters.feedbackType || undefined,
                repoFullName: currentFilters.repoFullName || undefined,
            });
            setCostStats(cost);
        } catch {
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
        const cleared = { startDate: '', endDate: '', model: '', status: '', feedbackType: '', repoFullName: '' };
        setFilters(cleared);
        setFilterOpen(false);
        if (searchedUsername) await fetchCostStats(searchedUsername, cleared);
    };

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    const formatCost = (val) => {
        if (val == null || isNaN(val)) return '$0.000000';
        return `$${Number(val).toFixed(6)}`;
    };

    const formatDate = (val) => {
        if (!val || val === '0001-01-01T00:00:00') return 'Never';
        return new Date(val).toLocaleString();
    };

    const activeFiltersCount = Object.values(filters).filter(Boolean).length;

    const inputClass = `w-full px-4 py-2.5 rounded-lg border focus:outline-none focus:ring-2 ${
        theme === 'light'
            ? 'bg-white border-gray-300 text-black focus:ring-blue-500'
            : 'bg-gray-800 border-gray-600 text-white focus:ring-purple-500'
    }`;
    const cardClass = `${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl shadow-xl`;
    const accentColor = theme === 'light' ? 'text-blue-600' : 'text-purple-400';
    const btnPrimary = `px-6 py-2.5 rounded-lg flex items-center space-x-2 font-semibold shadow-lg transition-all ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'}`;
    const tagClass = `px-3 py-1 rounded-full text-xs font-semibold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`;

    if (loading && !user) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                <span className="ml-2">Loading Statistics...</span>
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
                        <div className={`mb-4 p-4 rounded-xl border ${theme === 'light' ? 'bg-red-100 text-red-800 border-red-300' : 'bg-red-900/30 text-red-400 border-red-700'}`}>
                            {error}
                        </div>
                    )}

                    {/*  SEARCH BAR  */}
                    <div className={`${cardClass} p-4 mb-4`}>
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
                            <button onClick={handleSearch} className={btnPrimary}>
                                <Search size={18} />
                                <span>Search</span>
                            </button>
                        </div>
                    </div>

                    {/* FILTERS + COST STATS  */}
                    {searchedUsername && (
                        <>
                            {/* Filter toggle bar */}
                            <div className={`${cardClass} p-4 mb-4 flex flex-wrap gap-3 items-center justify-between`}>
                                <div className="flex items-center gap-3 flex-wrap">
                                    <Filter className={accentColor} size={20} />
                                    <span className="font-bold uppercase tracking-wider">Filters</span>
                                    {activeFiltersCount > 0 && (
                                        <>
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'}`}>
                                                {activeFiltersCount} active
                                            </span>
                                            <div className="flex flex-wrap gap-2">
                                                {filters.startDate && <span className={tagClass}>From: {filters.startDate}</span>}
                                                {filters.endDate && <span className={tagClass}>To: {filters.endDate}</span>}
                                                {filters.model && <span className={tagClass}>Model: {filters.model}</span>}
                                                {filters.status && <span className={tagClass}>Status: {filters.status}</span>}
                                                {filters.feedbackType && <span className={tagClass}>Type: {filters.feedbackType}</span>}
                                                {filters.repoFullName && <span className={tagClass}>Repo: {filters.repoFullName}</span>}
                                            </div>
                                        </>
                                    )}
                                </div>
                                <button onClick={() => setFilterOpen(!filterOpen)} className={btnPrimary}>
                                    <Filter size={18} />
                                    <span>{filterOpen ? 'Hide Filters' : 'Show Filters'}</span>
                                </button>
                            </div>

                            {/* Filter Panel */}
                            {filterOpen && (
                                <div className={`${cardClass} p-6 mb-4`}>
                                    <h3 className={`text-xl font-bold mb-4 ${theme === 'light' ? 'text-black' : 'text-white'}`}>Filter Cost Stats</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Start Date</label>
                                            <input type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange} className={inputClass} />
                                        </div>
                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>End Date</label>
                                            <input type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange} className={inputClass} />
                                        </div>
                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Model</label>
                                            <select name="model" value={filters.model} onChange={handleFilterChange} className={inputClass}>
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
                                            <select name="status" value={filters.status} onChange={handleFilterChange} className={inputClass}>
                                                <option value="">All Statuses</option>
                                                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Feedback Type</label>
                                            <select name="feedbackType" value={filters.feedbackType} onChange={handleFilterChange} className={inputClass}>
                                                <option value="">All Types</option>
                                                {FEEDBACK_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={`block text-sm mb-2 font-semibold ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Repository</label>
                                            <select name="repoFullName" value={filters.repoFullName} onChange={handleFilterChange} className={inputClass}>
                                                <option value="">All Repositories</option>
                                                {repositories.map(repoName => (
                                                    <option key={repoName} value={repoName}>{repoName}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <button onClick={handleApplyFilters} className={btnPrimary}>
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

                            {/* Cost Stats */}
                            {costLoading ? (
                                <div className={`${cardClass} p-6 mb-6 flex items-center justify-center gap-3`}>
                                    <div className={`animate-spin rounded-full h-6 w-6 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                                    <span className={theme === 'light' ? 'text-black/60' : 'text-white/60'}>Loading cost stats...</span>
                                </div>
                            ) : costStats && (
                                <div className={`${cardClass} p-6 mb-6`}>
                                    <div className="flex items-center gap-2 mb-5">
                                        <DollarSign className={accentColor} size={20} />
                                        <span className="font-bold text-lg uppercase tracking-wider">Cost Statistics</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        {/* Total Cost */}
                                        <div className={`rounded-xl p-4 flex flex-col gap-1 ${theme === 'light' ? 'bg-blue-50 border border-blue-100' : 'bg-green-400/10 border border-green-400/20'}`}>
                                            <p className={`text-xs font-semibold uppercase tracking-wider ${theme === 'light' ? 'text-blue-400' : 'text-green-400/70'}`}>Total Cost</p>
                                            <p className={`text-2xl font-bold mt-1 ${theme === 'light' ? 'text-blue-600' : 'text-green-400'}`}>{formatCost(costStats.totalCost)}</p>
                                        </div>
                                        {/* Average Cost */}
                                        <div className={`rounded-xl p-4 flex flex-col gap-1 ${theme === 'light' ? 'bg-indigo-50 border border-indigo-100' : 'bg-purple-400/10 border border-purple-400/20'}`}>
                                            <p className={`text-xs font-semibold uppercase tracking-wider ${theme === 'light' ? 'text-indigo-400' : 'text-purple-400/70'}`}>Avg per Feedback</p>
                                            <p className={`text-2xl font-bold mt-1 ${theme === 'light' ? 'text-indigo-600' : 'text-purple-300'}`}>
                                                {costStats.feedbackCount > 0
                                                    ? formatCost(costStats.totalCost / costStats.feedbackCount)
                                                    : '$0.000000'}
                                            </p>
                                        </div>
                                        {/* Feedback Count */}
                                        <div className={`rounded-xl p-4 flex flex-col gap-1 ${theme === 'light' ? 'bg-violet-50 border border-violet-100' : 'bg-blue-400/10 border border-blue-400/20'}`}>
                                            <p className={`text-xs font-semibold uppercase tracking-wider ${theme === 'light' ? 'text-violet-400' : 'text-blue-400/70'}`}>Feedback Count</p>
                                            <p className={`text-2xl font-bold mt-1 ${theme === 'light' ? 'text-violet-600' : 'text-blue-300'}`}>{costStats.feedbackCount ?? 0}</p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* USER STATS CARDS*/}
                    {loading ? (
                        /* Skeleton while fetching */
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                            {[...Array(5)].map((_, i) => (
                                <div key={i} className={`${cardClass} p-6 h-28 animate-pulse ${i === 4 ? 'sm:col-span-2' : ''}`}>
                                    <div className={`h-3 rounded w-1/3 mb-3 ${theme === 'light' ? 'bg-black/10' : 'bg-white/10'}`}></div>
                                    <div className={`h-8 rounded w-1/2 ${theme === 'light' ? 'bg-black/10' : 'bg-white/10'}`}></div>
                                </div>
                            ))}
                        </div>
                    ) : userStats ? (
                        <>
                            <div className="mb-2">
                                <p className={`text-sm font-semibold ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                                    User overview — <span className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'}>{searchedUsername}</span>
                                </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                                <div className={`${cardClass} p-6`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>Total Reviews</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`}>{userStats.totalReviews ?? 0}</p>
                                        </div>
                                        <GitPullRequest className={theme === 'light' ? 'text-blue-600' : 'text-purple-400'} size={40} />
                                    </div>
                                </div>

                                <div className={`${cardClass} p-6`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>Avg Rating</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-yellow-400'}`}>{userStats.avgRate ?? 0}</p>
                                        </div>
                                        <Star className={theme === 'light' ? 'text-blue-600' : 'text-yellow-400'} size={40} />
                                    </div>
                                </div>

                                <div className={`${cardClass} p-6`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>Avg Comment Length</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-blue-400'}`}>
                                                {userStats.avgCommentLength ?? 0}
                                                <span className="text-base font-normal ml-1">chars</span>
                                            </p>
                                        </div>
                                        <MessageSquare className={theme === 'light' ? 'text-blue-600' : 'text-blue-400'} size={40} />
                                    </div>
                                </div>

                                <div className={`${cardClass} p-6`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>Repos Reviewed</p>
                                            <p className={`text-3xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-green-400'}`}>{userStats.distinctRepos ?? 0}</p>
                                        </div>
                                        <BookOpen className={theme === 'light' ? 'text-blue-600' : 'text-green-400'} size={40} />
                                    </div>
                                </div>

                                <div className={`${cardClass} p-6 sm:col-span-2`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>Last Feedback At</p>
                                            <p className={`text-xl font-bold ${theme === 'light' ? 'text-blue-600' : 'text-indigo-400'}`}>{formatDate(userStats.lastFeedbackAt)}</p>
                                        </div>
                                        <Clock className={theme === 'light' ? 'text-blue-600' : 'text-indigo-400'} size={40} />
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        !searchedUsername && (
                            <div className={`${cardClass} p-12 flex flex-col items-center justify-center text-center`}>
                                <BarChart3 size={56} className={`mb-4 ${theme === 'light' ? 'text-blue-600/40' : 'text-purple-400/40'}`} />
                                <p className={`text-lg font-semibold ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>Search a username to view statistics</p>
                                <p className={`text-sm mt-1 ${theme === 'light' ? 'text-black/30' : 'text-white/30'}`}>Enter a reviewer username above and press Search</p>
                            </div>
                        )
                    )}

                </main>

                <Footer theme={theme} user={user} />

            </AppLayout>
        </div>
    );
}