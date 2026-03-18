import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb, MessageSquarePlus, Send, Sparkles, ThumbsUp, ThumbsDown } from 'lucide-react';
import { getUserInfo } from '../api/user';
import { createSuggestion, getSuggestions, voteSuggestion } from '../api/suggestions';
import { useTheme } from '../contexts/ThemeContext';
import AppLayout from '../components/AppLayout';
import Footer from '../components/Footer';
import { PaginationSimple } from '../components/Pagination';

function formatDate(value) {
    if (!value) return 'Unknown date';
    try {
        return new Date(value).toLocaleString();
    } catch {
        return value;
    }
}

export default function SuggestionsPage() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [suggestions, setSuggestions] = useState([]);
    const [currentPage, setCurrentPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [hasNext, setHasNext] = useState(false);
    const [hasPrevious, setHasPrevious] = useState(false);
    const [form, setForm] = useState({ title: '', content: '' });
    const [votingId, setVotingId] = useState(null);

    const { theme, setTheme } = useTheme();
    const didFetchRef = useRef(false);

    const loadSuggestions = useCallback(async (page = 0) => {
        const data = await getSuggestions(page, 10);
        setSuggestions(data.content || []);
        setCurrentPage(data.currentPage || 0);
        setTotalPages(data.totalPages || 0);
        setHasNext(Boolean(data.hasNext));
        setHasPrevious(Boolean(data.hasPrevious));
    }, []);

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function load() {
            try {
                const userData = await getUserInfo();
                setUser(userData);
                await loadSuggestions(0);
            } catch (err) {
                console.error('Error loading suggestions page:', err);
                setError(err.message || 'Failed to load suggestions.');
            } finally {
                setLoading(false);
            }
        }

        load();
    }, [loadSuggestions]);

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

    const handleInputChange = (event) => {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        setError(null);
        setSuccessMessage(null);

        try {
            await createSuggestion({ title: form.title, content: form.content });
            setForm({ title: '', content: '' });
            setSuccessMessage('Your suggestion was posted successfully.');
            await loadSuggestions(0);
        } catch (err) {
            console.error('Failed to create suggestion:', err);
            setError(err.message || 'Failed to post suggestion.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleVote = async (suggestionId, voteType) => {
        if (votingId === suggestionId) return;
        setVotingId(suggestionId);
        try {
            const updated = await voteSuggestion(suggestionId, voteType);
            setSuggestions((prev) =>
                prev.map((s) => (s.id === suggestionId ? updated : s))
            );
        } catch (err) {
            console.error('Failed to vote:', err);
        } finally {
            setVotingId(null);
        }
    };

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                <span className="ml-2">Loading suggestions...</span>
            </div>
        );
    }

    if (error && !user) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`${theme === 'light' ? 'bg-white/80 border-black/10' : 'bg-black/70 border-white/10'} border rounded-2xl p-6 text-center max-w-md mx-4`}>
                    <h3 className="text-lg font-semibold mb-4">Error</h3>
                    <p>{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            <AppLayout user={user} theme={theme} onThemeChange={setTheme} onError={setError}>
                <main className="relative z-40 px-4 sm:px-6 py-8 flex-grow max-w-7xl mx-auto w-full space-y-8">
                    <section className={`rounded-3xl border p-6 sm:p-8 shadow-xl ${theme === 'light' ? 'bg-white/80 border-black/10' : 'bg-black/40 border-purple-500/20 backdrop-blur-xl'}`}>
                        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                            <div className="max-w-3xl">
                                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4 ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/40 text-purple-300'}`}>
                                    <Sparkles size={14} />
                                    Community ideas
                                </div>
                                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Suggestions</h1>
                                <p className={`mt-3 text-base sm:text-lg ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>
                                    Share feature requests, improvements, workflow ideas, or anything that could make PRmate better. Everyone can see who posted each suggestion.
                                </p>
                            </div>
                            <div className={`rounded-2xl px-4 py-3 border self-start ${theme === 'light' ? 'bg-blue-50 border-blue-100 text-blue-900' : 'bg-purple-500/10 border-purple-500/20 text-purple-100'}`}>
                                <div className="text-sm font-semibold">Signed in as</div>
                                <div className="text-base">{user?.name || user?.username}</div>
                                <div className="text-xs opacity-80">@{user?.username}</div>
                            </div>
                        </div>
                    </section>

                    <section className="grid grid-cols-1 xl:grid-cols-[420px,1fr] gap-6 items-start">
                        <div className={`rounded-3xl border p-6 shadow-xl ${theme === 'light' ? 'bg-white/80 border-black/10' : 'bg-black/40 border-purple-500/20 backdrop-blur-xl'}`}>
                            <div className="flex items-center gap-3 mb-5">
                                <div className={`p-3 rounded-2xl ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-500/15 text-purple-300'}`}>
                                    <MessageSquarePlus size={22} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold">Post a suggestion</h2>
                                    <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
                                        Keep it clear, helpful, and actionable.
                                    </p>
                                </div>
                            </div>

                            <form className="space-y-4" onSubmit={handleSubmit}>
                                <div>
                                    <label htmlFor="suggestion-title" className="block text-sm font-semibold mb-2">Title</label>
                                    <input
                                        id="suggestion-title"
                                        name="title"
                                        type="text"
                                        maxLength={255}
                                        value={form.title}
                                        onChange={handleInputChange}
                                        placeholder="Short title for your idea"
                                        className={`w-full rounded-2xl px-4 py-3 border outline-none transition-all ${theme === 'light' ? 'bg-white border-black/10 text-black placeholder:text-gray-400 focus:border-blue-400' : 'bg-white/5 border-white/10 text-white placeholder:text-white/40 focus:border-purple-400'}`}
                                        required
                                    />
                                </div>

                                <div>
                                    <label htmlFor="suggestion-content" className="block text-sm font-semibold mb-2">Details</label>
                                    <textarea
                                        id="suggestion-content"
                                        name="content"
                                        rows={8}
                                        maxLength={5000}
                                        value={form.content}
                                        onChange={handleInputChange}
                                        placeholder="Describe the feature, problem, or improvement you want to suggest."
                                        className={`w-full rounded-2xl px-4 py-3 border outline-none resize-y transition-all ${theme === 'light' ? 'bg-white border-black/10 text-black placeholder:text-gray-400 focus:border-blue-400' : 'bg-white/5 border-white/10 text-white placeholder:text-white/40 focus:border-purple-400'}`}
                                        required
                                    />
                                </div>

                                {successMessage && (
                                    <div className={`rounded-2xl px-4 py-3 text-sm border ${theme === 'light' ? 'border-green-200 bg-green-50 text-green-700' : 'border-green-500/20 bg-green-500/10 text-green-300'}`}>
                                        {successMessage}
                                    </div>
                                )}

                                {error && (
                                    <div className={`rounded-2xl px-4 py-3 text-sm border ${theme === 'light' ? 'border-red-200 bg-red-50 text-red-700' : 'border-red-500/20 bg-red-500/10 text-red-300'}`}>
                                        {error}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-semibold transition-all ${theme === 'light' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-purple-600 text-white hover:bg-purple-500'} ${submitting ? 'opacity-70 cursor-not-allowed' : ''}`}
                                >
                                    <Send size={18} />
                                    {submitting ? 'Posting...' : 'Create suggestion'}
                                </button>
                            </form>
                        </div>

                        <div className={`rounded-3xl border p-6 shadow-xl ${theme === 'light' ? 'bg-white/80 border-black/10' : 'bg-black/40 border-purple-500/20 backdrop-blur-xl'}`}>
                            <div className="flex items-center gap-3 mb-6">
                                <div className={`p-3 rounded-2xl ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-500/15 text-purple-300'}`}>
                                    <Lightbulb size={22} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold">Latest suggestions</h2>
                                    <p className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
                                        Ideas posted by the community.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {suggestions.length === 0 ? (
                                    <div className={`rounded-2xl border border-dashed p-8 text-center ${theme === 'light' ? 'border-black/10 text-black/60 bg-gray-50' : 'border-white/10 text-white/60 bg-white/5'}`}>
                                        No suggestions yet. Be the first to post one.
                                    </div>
                                ) : suggestions.map((suggestion) => (
                                    <article
                                        key={suggestion.id}
                                        className={`rounded-2xl border p-5 ${theme === 'light' ? 'border-black/10 bg-white' : 'border-white/10 bg-black/20'}`}
                                    >
                                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
                                            <div>
                                                <h3 className="text-lg font-bold leading-tight">{suggestion.title}</h3>
                                                <div className={`mt-2 text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
                                                    Posted by <span className="font-semibold">{suggestion.authorName || suggestion.authorUsername}</span>
                                                    <span className="opacity-80"> (@{suggestion.authorUsername})</span>
                                                    {suggestion.ownSuggestion && (
                                                        <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-semibold ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-500/20 text-purple-300'}`}>
                                                            You
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className={`text-xs whitespace-nowrap ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                                                {formatDate(suggestion.createdAt)}
                                            </div>
                                        </div>

                                        <p className={`whitespace-pre-wrap text-sm sm:text-base leading-7 ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                                            {suggestion.content}
                                        </p>

                                        {/* ── Vote bar ── */}
                                        <div className={`mt-3 pt-3 border-t flex items-center justify-end gap-1.5 ${theme === 'light' ? 'border-black/8' : 'border-white/8'}`}>
                                            <button
                                                onClick={() => handleVote(suggestion.id, 'LIKE')}
                                                disabled={votingId === suggestion.id}
                                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold border transition-all
            ${suggestion.hasLiked
                                                    ? theme === 'light'
                                                        ? 'bg-green-100 border-green-300 text-green-700'
                                                        : 'bg-green-500/20 border-green-500/40 text-green-400'
                                                    : theme === 'light'
                                                        ? 'bg-white border-black/10 text-black/40 hover:border-green-300 hover:text-green-600 hover:bg-green-50'
                                                        : 'bg-white/5 border-white/10 text-white/30 hover:border-green-500/40 hover:text-green-400 hover:bg-green-500/10'
                                                }
            ${votingId === suggestion.id ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                            >
                                                <ThumbsUp size={12} className={suggestion.hasLiked ? 'fill-current' : ''} />
                                                <span>{suggestion.likeCount}</span>
                                            </button>

                                            <button
                                                onClick={() => handleVote(suggestion.id, 'DISLIKE')}
                                                disabled={votingId === suggestion.id}
                                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold border transition-all
            ${suggestion.hasDisliked
                                                    ? theme === 'light'
                                                        ? 'bg-red-100 border-red-300 text-red-600'
                                                        : 'bg-red-500/20 border-red-500/40 text-red-400'
                                                    : theme === 'light'
                                                        ? 'bg-white border-black/10 text-black/40 hover:border-red-300 hover:text-red-500 hover:bg-red-50'
                                                        : 'bg-white/5 border-white/10 text-white/30 hover:border-red-500/40 hover:text-red-400 hover:bg-red-500/10'
                                                }
            ${votingId === suggestion.id ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                            >
                                                <ThumbsDown size={12} className={suggestion.hasDisliked ? 'fill-current' : ''} />
                                                <span>{suggestion.dislikeCount}</span>
                                            </button>
                                        </div>
                                    </article>
                                ))}
                            </div>

                            <div className="mt-6">
                                <PaginationSimple
                                    theme={theme}
                                    currentPage={currentPage}
                                    totalPages={totalPages}
                                    hasNext={hasNext}
                                    hasPrevious={hasPrevious}
                                    onNextPage={() => loadSuggestions(currentPage + 1)}
                                    onPreviousPage={() => loadSuggestions(currentPage - 1)}
                                />
                            </div>
                        </div>
                    </section>
                </main>

                <Footer theme={theme} user={user} />
            </AppLayout>
        </div>
    );
}