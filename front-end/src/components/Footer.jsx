import React from 'react';


export default function Footer({ theme }) {
    const currentYear = new Date().getFullYear();

    return (
        <footer
            className={`relative z-10 ${
                theme === 'light' ? 'bg-white/70' : 'bg-black/70'
            } backdrop-blur-lg border-t ${
                theme === 'light' ? 'border-black/10' : 'border-white/10'
            } py-8 mt-16`}
        >
            <div className="container mx-auto px-6 sm:px-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
                {/* Brand Section */}
                <div>
                    <h5
                        className={`text-2xl font-bold mb-4 ${
                            theme === 'light'
                                ? 'text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-blue-700'
                                : 'text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-blue-500'
                        }`}
                    >
                        Code Review Hub
                    </h5>
                    <p className={`text-base ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                        Empowering developers through collaboration and intelligent code review.
                    </p>
                </div>

                {/* Social Links Section */}
                <div className="sm:col-start-3">
                    <h5
                        className={`text-xl font-bold mb-5 ${
                            theme === 'light' ? 'text-black' : 'text-white'
                        }`}
                    >
                        Connect
                    </h5>
                    <div className="flex justify-center gap-6">
                        {[
                            { name: 'Twitter', url: '' },
                            { name: 'GitHub', url: '' },
                            { name: 'LinkedIn', url: '' }
                        ].map((platform) => (
                            <a
                                key={platform.name}
                                href={platform.url}
                                className={`${
                                    theme === 'light'
                                        ? 'text-black/70 hover:text-black'
                                        : 'text-white/70 hover:text-white'
                                } transition-colors text-base`}
                                aria-label={platform.name}
                            >
                                {platform.name}
                            </a>
                        ))}
                    </div>
                </div>
            </div>

            {/* Copyright */}
            <div
                className={`text-center mt-6 text-sm ${
                    theme === 'light' ? 'text-black/50' : 'text-white/50'
                }`}
            >
                © {currentYear} Code Review Hub. All rights reserved.
            </div>
        </footer>
    );
}