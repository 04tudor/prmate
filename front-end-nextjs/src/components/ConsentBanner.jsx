'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Cookie, X, ShieldCheck, BarChart2 } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';

const STORAGE_KEY = 'cookie_consent';

function pushConsent(granted) {
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    const value = granted ? 'granted' : 'denied';
    gtag('consent', 'update', {
        analytics_storage:  value,
        ad_storage:         value,
        ad_user_data:       value,
        ad_personalization: value,
    });
}

export default function ConsentBanner() {
    const { theme } = useTheme();
    const [visible, setVisible] = useState(false);
    const [hydrated, setHydrated] = useState(false);
    const [leaving, setLeaving] = useState(false);

    useEffect(() => {
        const hydrationFrame = window.requestAnimationFrame(() => {
            setHydrated(true);
        });
        const saved = localStorage.getItem(STORAGE_KEY);
        let visibilityTimer = null;
        if (!saved) {
            visibilityTimer = window.setTimeout(() => setVisible(true), 800);
        } else {
            pushConsent(saved === 'granted');
        }

        return () => {
            window.cancelAnimationFrame(hydrationFrame);
            if (visibilityTimer !== null) {
                window.clearTimeout(visibilityTimer);
            }
        };
    }, []);

    const dismiss = (granted) => {
        setLeaving(true);
        setTimeout(() => {
            localStorage.setItem(STORAGE_KEY, granted ? 'granted' : 'denied');
            pushConsent(granted);
            setVisible(false);
            setLeaving(false);
        }, 350);
    };

    if (!hydrated || !visible) return null;

    const t = theme === 'light';
    const gradient   = t ? 'from-blue-400 to-blue-600'   : 'from-purple-400 to-blue-500';
    const btnSolid   = t ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white';
    const btnOutline = t
        ? 'border border-blue-600 hover:bg-blue-600 text-black hover:text-white'
        : 'border border-purple-600 hover:bg-purple-600 text-white';

    return (
        <div
            className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[999] w-[calc(100%-2rem)] max-w-3xl
                transition-all duration-300 ease-in-out
                ${leaving ? 'opacity-0 translate-y-6 pointer-events-none' : 'opacity-100 translate-y-0'}
            `}
        >
            {/* Glow */}
            <div className={`absolute -inset-2 rounded-3xl blur-2xl opacity-40 pointer-events-none ${t ? 'bg-blue-300' : 'bg-purple-700'}`} />

            {/* Card */}
            <div className={`relative rounded-3xl border backdrop-blur-xl shadow-2xl overflow-hidden ${t ? 'bg-white/85 border-black/10' : 'bg-black/80 border-white/10'}`}>
                {/* Top accent line */}
                <div className={`h-[2px] w-full bg-gradient-to-r ${gradient} opacity-80`} />

                <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                    {/* Icon + Text */}
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div className={`shrink-0 p-2.5 rounded-xl border ${t ? 'bg-blue-50 border-blue-100' : 'bg-white/5 border-white/10'}`}>
                            <Cookie size={20} className={t ? 'text-blue-600' : 'text-purple-400'} strokeWidth={1.5} />
                        </div>

                        <div className="min-w-0">
                            <p className={`text-sm font-bold mb-1 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
                                We use cookies
                            </p>
                            <p className={`text-xs leading-relaxed ${t ? 'text-black/60' : 'text-white/60'}`}>
                                We use analytics cookies to understand how you use PRmate and improve your experience.
                                No data is shared without your consent.{' '}
                                <Link
                                    href="/cookie-policy"
                                    className={`underline underline-offset-2 transition-opacity hover:opacity-70 ${t ? 'text-blue-600' : 'text-purple-400'}`}
                                >
                                    Learn more
                                </Link>.
                            </p>

                            {/* Pills */}
                            <div className="flex flex-wrap gap-2 mt-2.5">
                                {[
                                    { icon: ShieldCheck, label: 'Essential', always: true },
                                    { icon: BarChart2,   label: 'Analytics', always: false },
                                ].map(({ icon: Icon, label, always }) => (
                                    <span
                                        key={label}
                                        className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                                            always
                                                ? t ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-emerald-900/30 border-emerald-700/40 text-emerald-400'
                                                : t ? 'bg-gray-100 border-gray-200 text-gray-600' : 'bg-white/5 border-white/10 text-white/50'
                                        }`}
                                    >
                                        <Icon size={10} strokeWidth={2} />
                                        {label}
                                        {always && (
                                            <span className={`ml-0.5 ${t ? 'text-blue-500' : 'text-emerald-400'}`}>· always on</span>
                                        )}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        <button onClick={() => dismiss(false)} className={`px-4 py-2 text-xs font-medium rounded-full transition-all ${btnOutline}`}>
                            Decline
                        </button>
                        <button onClick={() => dismiss(true)} className={`px-5 py-2 text-xs font-medium rounded-full transition-all shadow-lg hover:shadow-xl ${btnSolid}`}>
                            Accept all
                        </button>
                        <button
                            onClick={() => dismiss(false)}
                            aria-label="Close"
                            className={`p-1.5 rounded-full transition-colors ${t ? 'hover:bg-black/5 text-black/40' : 'hover:bg-white/10 text-white/30'}`}
                        >
                            <X size={14} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
