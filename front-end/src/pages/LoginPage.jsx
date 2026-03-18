import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import Footer from "../components/Footer";

export default function LoginPage() {
  const { theme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
  }, [theme]);

  const handleLogin = () => {
    // Prioritate 1: location.state de la ProtectedRoute
    let redirectPath = location.state?.from?.pathname;

    // Prioritate 2: sessionStorage (dacă userul a refreshat pagina)
    if (!redirectPath) {
      redirectPath = sessionStorage.getItem('redirectAfterLogin');
    }

    // Prioritate 3: default
    if (!redirectPath || redirectPath === '/login') {
      redirectPath = '/dashboard';
    }

    const oauthUrl = `${process.env.REACT_APP_BACKEND_URL}/oauth2/authorization/bitbucket-login?redirect=${encodeURIComponent(redirectPath)}`;

    window.location.href = oauthUrl;
  };

  return (
      <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
        {/* Animated Background */}
        {theme === 'dark' && (
            <div className="absolute inset-0 z-0 opacity-30">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
            </div>
        )}

        {/* Navbar */}
        <nav className={`relative z-50 px-4 sm:px-6 py-4 flex justify-between items-center backdrop-blur-lg border-b ${theme === 'light' ? 'bg-white/90 border-gray-200' : 'bg-black/90 border-gray-800'}`}>
          <Link
              to="/"
              className={`text-xl sm:text-2xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'} tracking-wider hover:scale-105 transition no-underline`}
          >
            PRmate - Code Reviewer
          </Link>
        </nav>

        {/* Main Login Section */}
        <main className="relative z-40 flex-grow flex flex-col items-center justify-center px-4 sm:px-6 py-12">
          <div className={`${theme === 'light' ? 'bg-white/80' : 'bg-black/80'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-3xl p-8 sm:p-12 shadow-2xl w-full max-w-lg`}>
            <h1 className={`text-center text-4xl sm:text-5xl font-bold mb-8 text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-500 to-blue-700' : 'from-purple-400 to-blue-500'}`}>
              Welcome Back
            </h1>

            <p className={`text-center text-lg sm:text-xl ${theme === 'light' ? 'text-black/80' : 'text-white/80'} mb-10 max-w-md mx-auto`}>
              Sign in with your Bitbucket account to access your AI-powered code reviews.
            </p>

            <button
                onClick={handleLogin}
                className={`w-full flex items-center justify-center gap-3 px-8 py-4 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-purple-600 hover:bg-purple-700'} text-white rounded-full font-semibold text-lg transition-all transform hover:scale-105 shadow-lg`}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                <path d="M12.0001 0C5.37307 0 0 5.37307 0 12.0001C0 17.5786 3.65336 22.298 8.69922 23.3848C9.29297 23.4941 9.50977 23.1152 9.50977 22.7812V20.2969C5.9668 21.0801 5.30273 18.8848 5.30273 18.8848C4.80078 17.5957 4.04102 17.2129 4.04102 17.2129C2.9668 16.4473 4.13086 16.4707 4.13086 16.4707C5.33008 16.5645 5.9668 17.7129 5.9668 17.7129C7.06055 19.6641 8.91016 19.1035 9.55664 18.7812C9.65039 18.0176 9.95508 17.5254 10.2832 17.2598C7.6543 16.9941 4.92383 16.0762 4.92383 11.6484C4.92383 10.2754 5.40039 9.13477 6.16602 8.20117C6.04883 7.93555 5.65039 6.65039 6.2832 4.99414C6.2832 4.99414 7.33008 4.66016 9.50977 6.33008C10.5176 6.06055 11.5996 5.92578 12.6816 5.92578C13.7637 5.92578 14.8457 6.06055 15.8535 6.33008C18.0332 4.66016 19.0801 4.99414 19.0801 4.99414C19.7129 6.65039 19.3145 7.93555 19.1973 8.20117C19.9629 9.13477 20.4395 10.2754 20.4395 11.6484C20.4395 16.0996 17.708 16.9941 15.0566 17.2598C15.4551 17.5957 15.8301 18.2441 15.8301 19.291C15.8301 20.8848 15.8066 22.1895 15.8066 22.7812C15.8066 23.1152 16.0234 23.5176 16.6406 23.3848C21.6865 22.298 25.3398 17.5786 25.3398 12.0001C25.3398 5.37307 19.9668 0 12.0001 0Z"/>
              </svg>
              Login with Bitbucket
            </button>

            <p className={`text-center mt-8 ${theme === 'light' ? 'text-black/60' : 'text-white/60'} text-sm`}>
              Access is granted via Bitbucket authentication.
            </p>
            <p className={`text-center mt-3 ${theme === 'light' ? 'text-black/60' : 'text-white/60'} text-sm`}>
              By continuing, you agree to our{' '}
              <Link
                to="/terms"
                className={`${theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-300 hover:text-purple-200'} font-medium no-underline`}
              >
                Terms and Conditions
              </Link>
              {' '}and{' '}
              <Link
                to="/privacy"
                className={`${theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-300 hover:text-purple-200'} font-medium no-underline`}
              >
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