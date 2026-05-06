'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '../../contexts/ThemeContext';
import { FaSun, FaMoon } from 'react-icons/fa';
import Footer from "../../components/Footer";
import { rememberPendingLoginConversion } from "../../lib/loginConversionTracking";

const BitbucketLogo = () => (
    <svg width="20" height="20" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
          d="M1.634 3A1.634 1.634 0 0 0 .012 4.88l4.352 24.27A1.634 1.634 0 0 0 5.97 30.5h20.29a1.222 1.222 0 0 0 1.222-1.028l4.352-24.594A1.634 1.634 0 0 0 30.213 3zm17.77 17.61h-6.802l-1.84-9.63h10.213z"
          fill="white"
      />
      <path
          d="M29.14 10.98H20.55l-1.146 6.63h-6.802l-6.5 7.73a1.622 1.622 0 0 0 1.05.41h20.292a1.222 1.222 0 0 0 1.222-1.028z"
          fill="rgba(255,255,255,0.55)"
      />
    </svg>
);

const GitHubLogo = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 0.297C5.373 0.297 0 5.67 0 12.297c0 5.302 3.438 9.8 8.205 11.387.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.726-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.085 1.84 1.237 1.84 1.237 1.07 1.834 2.809 1.304 3.495.997.108-.775.418-1.305.762-1.605-2.665-.304-5.466-1.332-5.466-5.931 0-1.31.469-2.381 1.236-3.221-.124-.303-.535-1.523.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.984-.399 3.003-.404 1.019.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.873.119 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.803 5.625-5.475 5.921.43.371.823 1.102.823 2.222 0 1.606-.014 2.898-.014 3.293 0 .322.216.694.825.576C20.565 22.092 24 17.594 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
);

function OAuthButton({ onClick, logo, label, bgClass, hoverClass, borderClass, textClass, badgeText, badgeClass }) {
  return (
      <button
          onClick={onClick}
          className={`
        group relative w-full flex items-center gap-0 rounded-2xl font-semibold text-base
        transition-all duration-200 transform hover:scale-[1.02] hover:shadow-xl
        overflow-hidden border ${borderClass}
      `}
      >
        {/* Icon strip */}
        <span className={`flex items-center justify-center w-14 h-14 shrink-0 ${bgClass} transition-colors duration-200 ${hoverClass}`}>
        {logo}
      </span>

        {/* Label */}
        <span className={`flex-1 text-center pr-2 ${textClass}`}>
        {label}
      </span>

        {/* Optional badge */}
        {badgeText && (
            <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs px-2 py-0.5 rounded-full font-medium ${badgeClass}`}>
          {badgeText}
        </span>
        )}
      </button>
  );
}

export default function LoginPage() {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const isDark = theme === 'dark';

  useEffect(() => {
    document.body.className = isDark ? 'bg-black text-white' : 'bg-white text-black';
  }, [isDark]);

  const buildRedirectPath = () => {
    let path = sessionStorage.getItem('redirectAfterLogin');
            if (!path || path === '/login') path = '/dashboard';
    return path;
  };

  const handleLogin = () => {
    const redirectPath = buildRedirectPath();
    rememberPendingLoginConversion("Bitbucket", "login");
    window.location.href = `${process.env.NEXT_PUBLIC_BACKEND_URL}/oauth2/authorization/bitbucket-login?redirect=${encodeURIComponent(redirectPath)}`;
  };

  const handleGithubLogin = () => {
    const redirectPath = buildRedirectPath();
    sessionStorage.removeItem('redirectAfterLogin');
    rememberPendingLoginConversion("GitHub", "login");
    window.location.href = `${process.env.NEXT_PUBLIC_BACKEND_URL}/oauth2/authorization/github-login?redirect=${encodeURIComponent(redirectPath)}`;
  };

  return (
      <div className={`relative min-h-screen ${isDark ? 'bg-black text-white' : 'bg-white text-black'} overflow-hidden font-['Gabarito'] flex flex-col`}>

        {isDark && (
            <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70" />
            </div>
        )}

        {/* Navbar */}
        <nav className={`relative z-50 px-4 sm:px-6 py-4 flex justify-between items-center backdrop-blur-lg border-b ${isDark ? 'bg-black/90 border-gray-800' : 'bg-white/90 border-gray-200'}`}>
          <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity no-underline">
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
          <div className="flex space-x-2">
            <button
                onClick={() => setTheme('light')}
                className={`p-2 rounded-full ${!isDark ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'} transition-colors`}
                title="Light Theme"
                aria-label="Switch to light theme"
            >
              <FaSun size={18} />
            </button>
            <button
                onClick={() => setTheme('dark')}
                className={`p-2 rounded-full ${isDark ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'} transition-colors`}
                title="Dark Theme"
                aria-label="Switch to dark theme"
            >
              <FaMoon size={18} />
            </button>
          </div>
        </nav>

        {/* Main */}
        <main className="relative z-40 flex-grow flex flex-col items-center justify-center px-4 sm:px-6 py-12">
          <div className={`
          ${isDark ? 'bg-black/80 border-white/10' : 'bg-white/80 border-black/10'}
          backdrop-blur-lg border rounded-3xl p-8 sm:p-12 shadow-2xl w-full max-w-lg
        `}>

            {/* Heading */}
            <h1 className={`text-center text-4xl sm:text-5xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r ${isDark ? 'from-purple-400 to-blue-500' : 'from-blue-500 to-blue-700'}`}>
              Welcome Back
            </h1>
            <p className={`text-center text-base sm:text-lg ${isDark ? 'text-white/60' : 'text-black/60'} mb-10`}>
              Sign in to access your AI-powered code reviews.
            </p>

            <OAuthButton
                onClick={handleLogin}
                logo={<BitbucketLogo />}
                label="Continue with Bitbucket"
                bgClass="bg-[#5AAC44]"
                hoverClass="group-hover:bg-[#4a9438]"
                borderClass={isDark ? 'border-[#5AAC44]/40 bg-[#5AAC44]/10 hover:bg-[#5AAC44]/20' : 'border-[#5AAC44]/30 bg-[#5AAC44]/5 hover:bg-[#5AAC44]/10'}
                textClass={isDark ? 'text-white' : 'text-[#2d6a1f]'}
            />

            <div className="flex items-center gap-3 my-4">
              <div className={`flex-1 h-px ${isDark ? 'bg-white/10' : 'bg-black/10'}`} />
              <span className={`text-xs ${isDark ? 'text-white/30' : 'text-black/30'}`}>or</span>
              <div className={`flex-1 h-px ${isDark ? 'bg-white/10' : 'bg-black/10'}`} />
            </div>

            <OAuthButton
                onClick={handleGithubLogin}
                logo={<GitHubLogo />}
                label="Continue with GitHub"
                bgClass="bg-[#1b1f23]"
                hoverClass="group-hover:bg-[#24292e]"
                borderClass={isDark ? 'border-white/20 bg-white/5 hover:bg-white/10' : 'border-gray-800/30 bg-gray-800/5 hover:bg-gray-800/10'}
                textClass={isDark ? 'text-white' : 'text-gray-900'}
            />

            {/* Footer  */}
            <p className={`text-center mt-8 ${isDark ? 'text-white/40' : 'text-black/40'} text-sm`}>
              By continuing, you agree to our{' '}
              <Link href="/terms" className={`${isDark ? 'text-purple-400 hover:text-purple-300' : 'text-blue-600 hover:text-blue-500'} font-medium no-underline`}>
                Terms and Conditions
              </Link>
              {' '}and{' '}
              <Link href="/privacy" className={`${isDark ? 'text-purple-400 hover:text-purple-300' : 'text-blue-600 hover:text-blue-500'} font-medium no-underline`}>
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </main>

        <Footer theme={theme} />
      </div>
  );
}