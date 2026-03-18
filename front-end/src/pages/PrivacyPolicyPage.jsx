import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { FaSun, FaMoon } from 'react-icons/fa';
import { useTheme } from '../contexts/ThemeContext';
import { getPrivacyPolicyHtml } from '../api/terms';
import Footer from '../components/Footer';

export default function PrivacyPolicyPage() {
    const { theme, setTheme } = useTheme();
    const [privacyHtml, setPrivacyHtml] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
    }, [theme]);

    useEffect(() => {
        let isMounted = true;

        async function loadPrivacyPolicy() {
            setLoading(true);
            setError('');

            try {
                const html = await getPrivacyPolicyHtml();
                if (isMounted) {
                    setPrivacyHtml(html);
                }
            } catch (err) {
                if (isMounted) {
                    setError(err.message || 'Unable to load Privacy Policy right now.');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        }

        loadPrivacyPolicy();
        return () => {
            isMounted = false;
        };
    }, []);

    const toggleTheme = (selectedTheme) => {
        setTheme(selectedTheme);
    };

    return (
        <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            <nav className={`relative z-50 px-4 sm:px-6 py-4 flex justify-between items-center backdrop-blur-lg border-b ${theme === 'light' ? 'bg-white/90 border-gray-200' : 'bg-black/90 border-gray-800'}`}>
                <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity no-underline">
                    <img
                        src={theme === 'light' ? '/favicon-white.svg' : '/favicon.svg'}
                        alt="PRmate logo"
                        className="h-10 w-10 rounded-xl"
                    />
                    <span className="flex flex-col leading-tight">
                        <span className="text-2xl font-black tracking-tight">
                            <span className={theme === 'light' ? 'text-black' : 'text-white'}>PR</span>
                            <span style={{ color: '#6b6cf5' }}>mate</span>
                        </span>
                        <span className="text-xs font-medium tracking-widest uppercase bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                            Code Reviewer
                        </span>
                    </span>
                </Link>

                <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex space-x-2">
                        <button
                            onClick={() => toggleTheme('light')}
                            className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'} transition-colors`}
                            title="Light Theme"
                            aria-label="Switch to light theme"
                        >
                            <FaSun size={18} />
                        </button>
                        <button
                            onClick={() => toggleTheme('dark')}
                            className={`p-2 rounded-full ${theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'} transition-colors`}
                            title="Dark Theme"
                            aria-label="Switch to dark theme"
                        >
                            <FaMoon size={18} />
                        </button>
                    </div>

                    <Link
                        to="/login"
                        className={`px-5 py-2.5 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition-all font-medium no-underline text-sm sm:text-base`}
                    >
                        Login
                    </Link>
                </div>
            </nav>

            <main className="relative z-40 flex-grow container mx-auto px-4 sm:px-6 py-10 sm:py-14 w-full">
                <section className={`mb-8 sm:mb-10 border ${theme === 'light' ? 'border-blue-100 bg-blue-50/70' : 'border-white/10 bg-white/5'} backdrop-blur-lg rounded-3xl p-6 sm:p-8`}>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4 ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/40 text-purple-300'}`}>
                                <ShieldCheck size={14} />
                                Legal
                            </div>
                            <h1 className={`text-3xl sm:text-4xl md:text-5xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-400 to-blue-600' : 'from-purple-400 to-blue-500'}`}>
                                Privacy Policy
                            </h1>
                            <p className={`text-base sm:text-lg max-w-3xl ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>
                                Learn what account, repository, and operational data PRmate processes and how that information is used to provide reviews, audits, and analysis.
                            </p>
                        </div>
                    </div>
                </section>

                <section className={`${theme === 'light' ? 'bg-white/80 border-black/10' : 'bg-black/70 border-white/10'} backdrop-blur-lg border rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl`}>
                    {loading ? (
                        <div className="flex items-center justify-center py-16">
                            <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                            <span className={`ml-3 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>Loading privacy policy...</span>
                        </div>
                    ) : error ? (
                        <div className={`rounded-2xl border px-5 py-4 flex items-start gap-3 ${theme === 'light' ? 'border-red-200 bg-red-50 text-red-700' : 'border-red-500/30 bg-red-900/20 text-red-300'}`}>
                            <AlertCircle className="mt-0.5 flex-shrink-0" size={20} />
                            <div>
                                <div className="font-semibold">Couldn&apos;t load the Privacy Policy</div>
                                <p className="text-sm mt-1 opacity-90">{error}</p>
                            </div>
                        </div>
                    ) : (
                        <article
                            className={`terms-content prose prose-sm sm:prose lg:prose-lg max-w-none ${theme === 'light' ? 'prose-headings:text-black prose-p:text-black/80 prose-strong:text-black prose-li:text-black/80 prose-a:text-blue-600' : 'prose-invert prose-headings:text-white prose-p:text-white/80 prose-strong:text-white prose-li:text-white/80 prose-a:text-purple-300'}`}
                            dangerouslySetInnerHTML={{ __html: privacyHtml }}
                        />
                    )}
                </section>
            </main>

            <Footer theme={theme} />
        </div>
    );
}

