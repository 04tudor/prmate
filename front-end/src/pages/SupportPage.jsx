import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MessageSquareText, Send, UserRound, ShieldCheck } from 'lucide-react';
import { getUserInfo } from '../api/user';
import { useTheme } from '../contexts/ThemeContext';
import AppLayout from '../components/AppLayout';
import Footer from '../components/Footer';
import { SUPPORT_EMAIL } from '../constants/StringConstants';

const EMAIL = SUPPORT_EMAIL;
export default function SupportPage() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [subject, setSubject] = useState('Support request');
    const [message, setMessage] = useState('');
    const didFetchRef = useRef(false);
    const { theme, setTheme } = useTheme();

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function loadUser() {
            try {
                const userData = await getUserInfo();
                if (!userData || !userData.username) {
                    setError('You need to be logged in to use support.');
                    return;
                }
                setUser(userData);
            } catch (err) {
                console.error('Error loading support page:', err);
                setError('Could not load support details. Please try again.');
            } finally {
                setLoading(false);
            }
        }

        loadUser();
    }, []);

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

    const emailBody = useMemo(() => {
        const lines = [
            `Username: ${user?.username || ''}`,
            `Email: ${user?.email || ''}`,
            '',
            'Describe your issue:',
            message || '',
        ];

        return lines.join('\n');
    }, [message, user]);

    const handleSendSupportEmail = () => {
        const params = new URLSearchParams({
            subject: subject.trim() || 'Support request',
            body: emailBody,
        });

        window.location.href = `mailto:${EMAIL}?${params.toString()}`;
    };

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                <span className="ml-2">Loading support...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`${theme === 'light' ? 'bg-white/80 border-black/10' : 'bg-black/70 border-white/10'} border rounded-2xl p-6 text-center max-w-md mx-4`}>
                    <h3 className="text-lg font-semibold mb-4">Support unavailable</h3>
                    <p className="mb-4">{error}</p>
                    <div className="space-x-4">
                        <Link to="/dashboard" className={`px-4 py-2 rounded-full transition no-underline ${theme === 'light' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-purple-600 text-white hover:bg-purple-500'}`}>
                            Return to Dashboard
                        </Link>
                    </div>
                </div>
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
                <main className="relative z-40 px-4 sm:px-6 py-8 flex-grow max-w-5xl mx-auto w-full">
                    <div className={`rounded-3xl border shadow-xl overflow-hidden ${theme === 'light' ? 'bg-white/80 border-black/10' : 'bg-black/40 border-purple-500/20 backdrop-blur-xl'}`}>
                        <div className={`px-6 sm:px-8 py-6 border-b ${theme === 'light' ? 'border-black/10' : 'border-white/10'}`}>
                            <div className="flex items-start gap-4">
                                <div className={`p-3 rounded-2xl ${theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-500/15 text-purple-300'}`}>
                                    <MessageSquareText size={26} />
                                </div>
                                <div>
                                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Support</h1>
                                    <p className={`mt-2 text-sm sm:text-base ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>
                                        Send a support email.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-[320px,1fr] gap-0">
                            <div className={`p-6 sm:p-8 border-b lg:border-b-0 lg:border-r ${theme === 'light' ? 'border-black/10 bg-gray-50/80' : 'border-white/10 bg-white/5'}`}>
                                <div className="space-y-4">
                                    <div className={`rounded-2xl p-4 border ${theme === 'light' ? 'bg-white border-black/10' : 'bg-black/20 border-white/10'}`}>
                                        <div className="flex items-center gap-3 mb-3">
                                            <UserRound size={18} className={theme === 'light' ? 'text-blue-600' : 'text-purple-300'} />
                                            <span className="font-semibold">Account details</span>
                                        </div>
                                        <div className="space-y-2 text-sm">
                                            <p><span className="font-medium">Username:</span> {user?.username}</p>
                                            <p><span className="font-medium">Email:</span> {user?.email || 'N/A'}</p>
                                        </div>
                                    </div>

                                    <div className={`rounded-2xl p-4 border ${theme === 'light' ? 'bg-white border-black/10' : 'bg-black/20 border-white/10'}`}>
                                        <div className="flex items-center gap-3 mb-3">
                                            <Mail size={18} className={theme === 'light' ? 'text-blue-600' : 'text-purple-300'} />
                                            <span className="font-semibold">Support email</span>
                                        </div>
                                        <p className="text-sm break-all">{EMAIL}</p>
                                    </div>

                                    <div className={`rounded-2xl p-4 border ${theme === 'light' ? 'bg-blue-50 border-blue-100 text-blue-900' : 'bg-purple-500/10 border-purple-500/20 text-purple-100'}`}>
                                        <div className="flex items-center gap-3 mb-2">
                                            <ShieldCheck size={18} />
                                            <span className="font-semibold">Quick note</span>
                                        </div>
                                        <p className="text-sm mb-0">
                                            Clicking the support button will open your default email client with the support email already filled in, making it quick and easy to send your request.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 sm:p-8">
                                <div className="space-y-5">
                                    <div>
                                        <label className={`block text-sm font-semibold mb-2 ${theme === 'light' ? 'text-black' : 'text-white'}`} htmlFor="support-subject">
                                            Subject
                                        </label>
                                        <input
                                            id="support-subject"
                                            type="text"
                                            value={subject}
                                            onChange={(e) => setSubject(e.target.value)}
                                            placeholder="Short summary of your issue"
                                            className={`w-full rounded-2xl px-4 py-3 border outline-none transition-all ${theme === 'light' ? 'bg-white border-black/10 text-black placeholder:text-gray-400 focus:border-blue-400' : 'bg-white/5 border-white/10 text-white placeholder:text-white/40 focus:border-purple-400'}`}
                                        />
                                    </div>

                                    <div>
                                        <label className={`block text-sm font-semibold mb-2 ${theme === 'light' ? 'text-black' : 'text-white'}`} htmlFor="support-message">
                                            Message
                                        </label>
                                        <textarea
                                            id="support-message"
                                            rows={10}
                                            value={message}
                                            onChange={(e) => setMessage(e.target.value)}
                                            placeholder="Tell us what happened, what you expected, and how we can reproduce the issue."
                                            className={`w-full rounded-2xl px-4 py-3 border outline-none resize-y transition-all ${theme === 'light' ? 'bg-white border-black/10 text-black placeholder:text-gray-400 focus:border-blue-400' : 'bg-white/5 border-white/10 text-white placeholder:text-white/40 focus:border-purple-400'}`}
                                        />
                                    </div>

                                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={handleSendSupportEmail}
                                            className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-semibold transition-all ${theme === 'light' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-purple-600 text-white hover:bg-purple-500'}`}
                                        >
                                            <Send size={18} />
                                            Send support email
                                        </button>
                                        <p className={`text-sm mb-0 ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
                                            Opens your default mail app.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </main>

                <Footer theme={theme} user={user} />
            </AppLayout>
        </div>
    );
}

