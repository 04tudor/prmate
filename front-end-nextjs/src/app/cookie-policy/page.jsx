'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
    Cookie,
    ShieldCheck,
    BarChart2,
    Settings2,
    ExternalLink,
    ToggleLeft,
    Clock,
} from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { FaSun, FaMoon } from 'react-icons/fa';
import Footer from "@/components/Footer";

const STORAGE_KEY = 'cookie_consent';

function pushConsent(granted) {
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    const v = granted ? 'granted' : 'denied';
    gtag('consent', 'update', {
        analytics_storage:  v,
        ad_storage:         v,
        ad_user_data:       v,
        ad_personalization: v,
    });
}

const COOKIE_TYPES = [
    {
        icon:       ShieldCheck,
        title:      'Essential Cookies',
        badge:      'Always active',
        badgeColor: { light: 'bg-emerald-50 border-emerald-200 text-emerald-700', dark: 'bg-emerald-900/30 border-emerald-700/40 text-emerald-400' },
        desc:       'These cookies are required for the website to function and cannot be disabled. They are usually set in response to actions you take, such as setting your privacy preferences, logging in, or filling out forms.',
        examples: [
            { name: 'Session cookie', purpose: 'Keeps you logged in during your session',             duration: 'Session'  },
            { name: 'cookie_consent', purpose: 'Stores your cookie consent preferences',              duration: '1 year'   },
            { name: 'csrf_token',     purpose: 'Protects against cross-site request forgery attacks', duration: 'Session'  },
        ],
    },
    {
        icon:       BarChart2,
        title:      'Analytics Cookies',
        badge:      'Requires consent',
        badgeColor: { light: 'bg-blue-50 border-blue-200 text-blue-700', dark: 'bg-blue-900/30 border-blue-700/40 text-blue-400' },
        desc:       'These cookies help us understand how visitors interact with PRmate. All data is aggregated and anonymous. We use Google Analytics 4 via Google Tag Manager.',
        examples: [
            { name: '_ga',   purpose: 'Distinguishes unique users for Google Analytics', duration: '2 years'  },
            { name: '_ga_*', purpose: 'Stores and counts pageviews',                     duration: '2 years'  },
            { name: '_gid',  purpose: 'Distinguishes users (short-lived)',                duration: '24 hours' },
        ],
    },
];

const SECTIONS = [
    {
        icon:  Cookie,
        title: 'What are cookies?',
        body:  `Cookies are small text files that a website saves on your device when you visit. They are widely used to make websites work more efficiently, remember your preferences, and provide analytical information to website owners.\n\nCookies set by the website you are visiting are called "first-party cookies". Cookies set by parties other than the website owner are called "third-party cookies".`,
    },
    {
        icon:  Settings2,
        title: 'How we use cookies',
        body:  `PRmate uses cookies to keep you logged in, remember your preferences, and — only with your consent — to collect analytics data that helps us improve the product. We do not sell any data collected through cookies to third parties.\n\nGoogle Tag Manager is used to manage third-party tags. Tags only fire after you have given consent, thanks to Google Consent Mode v2 integration.`,
    },
    {
        icon:  ToggleLeft,
        title: 'Managing your preferences',
        body:  `You can withdraw or change your consent at any time using the preference panel at the bottom of this page. You can also clear cookies directly from your browser settings.\n\nNote that disabling certain cookies may affect how some features of PRmate work. Essential cookies cannot be disabled as they are strictly necessary for the site to function.`,
    },
    {
        icon:  ExternalLink,
        title: 'Third-party services',
        body:  `We use Google Analytics 4 (via Google Tag Manager) to collect anonymous usage statistics. Google may process data on servers located outside the EU. For more information, see Google's Privacy Policy.\n\nNo other third-party cookie services are currently active on PRmate.`,
    },
    {
        icon:  Clock,
        title: 'Policy updates',
        body:  `We may update this Cookie Policy to reflect changes in the cookies we use or for other operational, legal, or regulatory reasons. Please revisit this page regularly to stay informed.\n\nLast updated: April 2026.`,
    },
];

export default function CookiePolicyPage({ user, onLogout }) {
    const { theme, setTheme } = useTheme();
    const [hydrated, setHydrated] = useState(false);
    const [consent, setConsent] = useState(null);
    const [saved,   setSaved]   = useState(false);

    useEffect(() => {
        const hydrationFrame = window.requestAnimationFrame(() => {
            setHydrated(true);
            setConsent(localStorage.getItem(STORAGE_KEY));
        });

        return () => {
            window.cancelAnimationFrame(hydrationFrame);
        };
    }, []);

    const handleSave = (granted) => {
        localStorage.setItem(STORAGE_KEY, granted ? 'granted' : 'denied');
        pushConsent(granted);
        setConsent(granted ? 'granted' : 'denied');
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
    };

    if (!hydrated) return null;

    const t = theme === 'light';

    const gradient   = t ? 'from-blue-400 to-blue-600'   : 'from-purple-400 to-blue-500';
    const btnSolid   = t ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white';
    const btnOutline = t
        ? 'border border-blue-600 hover:bg-blue-600 text-black hover:text-white'
        : 'border border-purple-600 hover:bg-purple-600 text-white';
    const cardBase   = t
        ? 'bg-white/70 border-black/10 backdrop-blur-lg'
        : 'bg-black/70 border-white/10 backdrop-blur-lg';

    return (
        <div className={`relative min-h-screen font-['Gabarito'] flex flex-col ${t ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden`}>

            {/* Background gradient */}
            {!t && (
                <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x" />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70" />
                </div>
            )}

            {/* ── Navbar (same as HomePage) ── */}
            <nav className={`relative z-50 px-4 sm:px-6 py-3 flex justify-between items-center backdrop-blur-lg border-b ${t ? 'bg-white/90 border-gray-200' : 'bg-black/90 border-gray-800'}`}>
                {/* Logo */}
                <Link href="/" className="flex items-center gap-2.5 hover:opacity-80 transition-opacity no-underline">
                    <img src={t ? '/favicon-white.svg' : '/favicon.svg'} alt="PRmate logo" className="h-9 w-9 rounded-xl" />
                    <span className="flex flex-col leading-tight">
                        <span className="text-xl font-black tracking-tight">
                            <span className={t ? 'text-black' : 'text-white'}>PR</span>
                            <span style={{ color: '#6b6cf5' }}>mate</span>
                        </span>
                        <span className="text-[10px] font-medium tracking-widest uppercase bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                            Code Reviewer
                        </span>
                    </span>
                </Link>

                {/* Controls */}
                <div className="flex items-center gap-4">
                    {/* Theme switcher */}
                    <div className="flex gap-1.5">
                        <button onClick={() => setTheme('light')} title="Light" aria-label="Light theme"
                                className={`p-2 rounded-full transition-colors ${t ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}>
                            <FaSun size={16} />
                        </button>
                        <button onClick={() => setTheme('dark')} title="Dark" aria-label="Dark theme"
                                className={`p-2 rounded-full transition-colors ${!t ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                            <FaMoon size={16} />
                        </button>
                    </div>

                    {/* Auth */}
                    {user ? (
                        <div className="flex items-center gap-3">
                            <Link href="/dashboard" aria-label="Dashboard">
                                {user.avatar
                                    ? <img src={user.avatar} alt="avatar" className={`w-9 h-9 rounded-full object-cover border-2 ${t ? 'border-blue-600' : 'border-purple-600'}`} />
                                    : <div className={`w-9 h-9 ${t ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-base font-bold`}>
                                        {(user.name?.[0] || user.username?.[0] || '?').toUpperCase()}
                                    </div>
                                }
                            </Link>
                            <button onClick={onLogout} className={`px-4 py-1.5 text-sm border rounded-full transition-colors ${btnOutline}`}>
                                Logout
                            </button>
                        </div>
                    ) : (
                        <Link href="/login" className={`px-6 py-2 text-sm font-medium rounded-full transition-all no-underline ${btnSolid}`}>
                            Connect
                        </Link>
                    )}
                </div>
            </nav>

            <div className="relative z-40 container mx-auto px-4 sm:px-6 py-10 sm:py-14 max-w-3xl flex flex-col gap-8">

                {/* ── Hero ── */}
                <div className="flex flex-col gap-3">
                    <div className={`inline-flex items-center gap-2 self-start px-3 py-1 rounded-full text-xs font-medium border ${t ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-purple-900/30 border-purple-700/40 text-purple-400'}`}>
                        <Cookie size={12} strokeWidth={2} />
                        Legal · Cookie Policy
                    </div>
                    <h1 className={`text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
                        Cookie Policy
                    </h1>
                    <p className={`text-base max-w-xl ${t ? 'text-black/60' : 'text-white/60'}`}>
                        This page explains what cookies PRmate uses, why we use them, and how you can control them. Your privacy is important to us.
                    </p>
                </div>

                {/* ── Cookie types ── */}
                <div className="flex flex-col gap-4">
                    {COOKIE_TYPES.map((type) => {
                        const Icon = type.icon;
                        return (
                            <div key={type.title} className={`relative rounded-2xl border overflow-hidden ${cardBase}`}>
                                <div className={`h-[2px] w-full bg-gradient-to-r ${gradient} opacity-60`} />
                                <div className="p-5 sm:p-6 flex flex-col gap-4">
                                    <div className="flex items-start justify-between gap-3 flex-wrap">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-xl border ${t ? 'bg-blue-50 border-blue-100' : 'bg-white/5 border-white/10'}`}>
                                                <Icon size={18} strokeWidth={1.5} className={t ? 'text-blue-600' : 'text-purple-400'} />
                                            </div>
                                            <h2 className={`text-sm font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
                                                {type.title}
                                            </h2>
                                        </div>
                                        <span className={`text-[10px] font-medium px-2.5 py-1 rounded-full border ${t ? type.badgeColor.light : type.badgeColor.dark}`}>
                                            {type.badge}
                                        </span>
                                    </div>

                                    <p className={`text-xs leading-relaxed ${t ? 'text-black/60' : 'text-white/60'}`}>
                                        {type.desc}
                                    </p>

                                    <div className={`rounded-xl overflow-hidden border text-xs ${t ? 'border-black/8' : 'border-white/8'}`}>
                                        <div className={`grid grid-cols-3 px-4 py-2 font-semibold ${t ? 'bg-gray-100/80 text-black/50' : 'bg-white/5 text-white/40'}`}>
                                            <span>Name</span>
                                            <span>Purpose</span>
                                            <span>Duration</span>
                                        </div>
                                        {type.examples.map((ex, i) => (
                                            <div
                                                key={ex.name}
                                                className={`grid grid-cols-3 px-4 py-2.5 gap-2 border-t ${t ? 'border-black/5' : 'border-white/5'} ${
                                                    i % 2 === 0
                                                        ? t ? 'bg-white/60'   : 'bg-white/[0.02]'
                                                        : t ? 'bg-gray-50/60' : 'bg-white/[0.04]'
                                                }`}
                                            >
                                                <span className={`font-mono truncate ${t ? 'text-blue-700' : 'text-purple-300'}`}>{ex.name}</span>
                                                <span className={t ? 'text-black/65' : 'text-white/65'}>{ex.purpose}</span>
                                                <span className={t ? 'text-black/50' : 'text-white/50'}>{ex.duration}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* ── Info sections ── */}
                <div className="flex flex-col gap-3">
                    {SECTIONS.map((s) => {
                        const Icon = s.icon;
                        return (
                            <div key={s.title} className={`relative rounded-2xl border p-5 sm:p-6 ${cardBase}`}>
                                <div className="flex items-center gap-3 mb-3">
                                    <div className={`p-2 rounded-xl border ${t ? 'bg-blue-50 border-blue-100' : 'bg-white/5 border-white/10'}`}>
                                        <Icon size={16} strokeWidth={1.5} className={t ? 'text-blue-600' : 'text-purple-400'} />
                                    </div>
                                    <h2 className={`text-sm font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
                                        {s.title}
                                    </h2>
                                </div>
                                {s.body.split('\n\n').map((para, i) => (
                                    <p key={i} className={`text-xs leading-relaxed mb-2 last:mb-0 ${t ? 'text-black/60' : 'text-white/60'}`}>
                                        {para}
                                    </p>
                                ))}
                            </div>
                        );
                    })}
                </div>

                {/* ── Consent preferences panel ── */}
                <div className={`relative rounded-3xl border overflow-hidden ${cardBase}`}>
                    <div className={`absolute -inset-2 rounded-3xl blur-2xl opacity-30 pointer-events-none ${t ? 'bg-blue-400' : 'bg-purple-700'}`} />
                    <div className={`relative h-[2px] w-full bg-gradient-to-r ${gradient}`} />
                    <div className="relative p-5 sm:p-6 flex flex-col gap-4">
                        <div>
                            <h2 className={`text-sm font-bold mb-1 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
                                Your consent preferences
                            </h2>
                            <p className={`text-xs ${t ? 'text-black/55' : 'text-white/55'}`}>
                                Current status:{' '}
                                <span className={`font-semibold ${
                                    consent === 'granted' ? t ? 'text-emerald-600' : 'text-emerald-400'
                                        : consent === 'denied' ? t ? 'text-red-500' : 'text-red-400'
                                            : t ? 'text-black/40' : 'text-white/40'
                                }`}>
                                    {consent === 'granted' ? 'All cookies accepted'
                                        : consent === 'denied' ? 'Non-essential cookies declined'
                                            : 'No preference set'}
                                </span>
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <button onClick={() => handleSave(true)} className={`px-5 py-2 text-xs font-medium rounded-full transition-all shadow-md hover:shadow-lg ${btnSolid}`}>
                                Accept all
                            </button>
                            <button onClick={() => handleSave(false)} className={`px-5 py-2 text-xs font-medium rounded-full transition-all ${btnOutline}`}>
                                Decline non-essential
                            </button>
                        </div>

                        {saved && (
                            <p className={`text-xs font-medium ${t ? 'text-emerald-600' : 'text-emerald-400'}`}>
                                ✓ Preferences saved
                            </p>
                        )}

                        <p className={`text-[10px] leading-relaxed ${t ? 'text-black/35' : 'text-white/35'}`}>
                            Essential cookies are always active and cannot be disabled. You can change your preferences at any time from this page.
                        </p>
                    </div>
                </div>

            </div>
            <Footer theme={theme} user={user} />

        </div>
    );
}
