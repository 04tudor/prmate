import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

export default function FaqSection({
                                       theme,
                                       items = [],
                                       title = 'Frequently asked questions',
                                       subtitle = 'Quick answers to the most common questions.',
                                       badge = 'FAQ',
                                       compact = false,
                                       className = '',
                                   }) {
    const [openIndex, setOpenIndex] = useState(items.length ? 0 : -1);

    const sectionBorder = theme === 'light' ? 'border-black/10' : 'border-purple-500/20';
    const panelBg = theme === 'light' ? 'bg-white/80' : 'bg-black/40';
    const mutedText = theme === 'light' ? 'text-black/70' : 'text-white/70';
    const bodyText = theme === 'light' ? 'text-black/80' : 'text-white/80';
    const itemBorder = theme === 'light' ? 'border-black/10' : 'border-white/10';
    const itemBg = theme === 'light' ? 'bg-white' : 'bg-white/5';
    const badgeClasses = theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/40 text-purple-300';
    const wrapperClasses = compact
        ? 'relative z-40 container mx-auto px-4 sm:px-6 py-6'
        : 'relative z-40 container mx-auto px-4 sm:px-6 py-8 sm:py-10';

    if (compact) {
        return (
            <section className={`${wrapperClasses} ${className}`}>
                <div className={`rounded-2xl border shadow-lg overflow-hidden ${panelBg} ${sectionBorder} ${theme === 'dark' ? 'backdrop-blur-xl' : ''}`}>
                    {/* Header — same height as instructions card header */}
                    <div className={`bg-gradient-to-r ${theme === 'light' ? 'from-blue-800 to-blue-900' : 'from-purple-800 to-indigo-900'} text-white text-base font-bold py-3 px-4 rounded-t-2xl flex items-center gap-2`}>
                        <HelpCircle size={18} className={theme === 'light' ? 'text-blue-300' : 'text-purple-300'} />
                        <span>{title}</span>
                        {subtitle && (
                            <span className="hidden sm:inline text-xs font-normal opacity-70 ml-1">— {subtitle}</span>
                        )}
                    </div>

                    {/* Items — same padding as card-body (p-4) */}
                    <div className="p-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {items.map((item, index) => {
                                const isOpen = openIndex === index;

                                return (
                                    <div
                                        key={item.question}
                                        className={`rounded-xl border ${itemBorder} ${itemBg} overflow-hidden transition-all`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setOpenIndex(isOpen ? -1 : index)}
                                            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left"
                                            aria-expanded={isOpen}
                                        >
                    <span className={`font-medium text-xs sm:text-sm ${bodyText}`}>
                        {item.question}
                    </span>

                                            <ChevronDown
                                                size={14}
                                                className={`shrink-0 transition-transform duration-200 ${
                                                    isOpen ? 'rotate-180' : 'rotate-0'
                                                } ${theme === 'light' ? 'text-blue-600' : 'text-purple-300'}`}
                                            />
                                        </button>

                                        <div className={`grid transition-all duration-300 ${
                                            isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                                        }`}>
                                            <div className="overflow-hidden">
                                                <div className={`px-3 pb-3 pt-0 text-xs sm:text-sm leading-6 ${mutedText}`}>
                                                    {item.answer}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    // ---- versiunea normală (neschimbată) ----
    return (
        <section className={`${wrapperClasses} ${className}`}>
            <div className={`rounded-3xl border shadow-xl overflow-hidden ${panelBg} ${sectionBorder} ${theme === 'dark' ? 'backdrop-blur-xl' : ''}`}>
                <div className={`px-6 sm:px-8 py-6 border-b ${sectionBorder}`}>
                    <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-2xl ${badgeClasses}`}>
                            <HelpCircle size={24} />
                        </div>
                        <div>
                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-3 ${badgeClasses}`}>
                                {badge}
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{title}</h2>
                            <p className={`mt-2 text-sm sm:text-base ${mutedText}`}>{subtitle}</p>
                        </div>
                    </div>
                </div>

                <div className="p-6 sm:p-8">
                    <div className="space-y-4">
                        {items.length === 0 && (
                            <div className={`rounded-2xl border border-dashed px-4 py-6 text-sm ${theme === 'light' ? 'border-black/10 text-black/60 bg-gray-50' : 'border-white/10 text-white/60 bg-white/5'}`}>
                                No FAQ items available yet.
                            </div>
                        )}
                        {items.map((item, index) => {
                            const isOpen = openIndex === index;
                            return (
                                <div
                                    key={item.question}
                                    className={`rounded-2xl border ${itemBorder} ${itemBg} overflow-hidden transition-all`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setOpenIndex(isOpen ? -1 : index)}
                                        className="w-full flex items-start justify-between gap-4 p-4 sm:p-5 text-left"
                                        aria-expanded={isOpen}
                                    >
                                        <span className={`font-semibold text-sm sm:text-base ${bodyText}`}>
                                            {item.question}
                                        </span>
                                        <ChevronDown
                                            size={18}
                                            className={`shrink-0 mt-0.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : 'rotate-0'} ${theme === 'light' ? 'text-blue-600' : 'text-purple-300'}`}
                                        />
                                    </button>
                                    <div className={`grid transition-all duration-300 ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                                        <div className="overflow-hidden">
                                            <div className={`px-4 sm:px-5 pb-4 sm:pb-5 pt-0 text-sm sm:text-base leading-7 ${mutedText}`}>
                                                {item.answer}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
}