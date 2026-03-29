import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {getUserInfo, logoutUser} from '../api/user';
import { Menu, X, Zap, MessageSquare, Shield, GitPullRequest, Bot, Settings } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { FaSun, FaMoon } from 'react-icons/fa';
import Footer from "../components/Footer";

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [err, setError] = useState(null);
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    async function fetchUser() {
      setLoading(true);
      try {
        const u = await getUserInfo();
        if (u && u.username) {
          setUser(u);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.log('Not logged in');
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    fetchUser();

    const sectionInterval = setInterval(() => {
      setActiveSection(prev => (prev + 1) % 3);
    }, 5000);

    return () => clearInterval(sectionInterval);
  }, []);

  useEffect(() => {
    document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
  }, [theme]);

  const handleLogout = async () => {
    try {
      await logoutUser();
      setUser(null);
      navigate('/');
    } catch (err) {
      console.error('Logout error:', err);
      setError('Failed to log out. Please try again.');
    }
  };

  const handleThemeToggle = (selectedTheme) => {
    setTheme(selectedTheme);
  };

  const toggleMenu = () => {
    setMenuOpen(prev => !prev);
  };

  if (loading) {
    return (
        <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
          <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
          <span className="ml-2">Loading...</span>
        </div>
    );
  }

  const heroSections = [
    {
      title: "Stop Reviewing Code Manually",
      description: "Let OpenAi, Gemini, and Copilot catch bugs, security flaws, and style issues before you even open the PR.",
      active: activeSection === 0
    },
    {
      title: "Every PR Reviewed in Seconds",
      description: "Connect your Bitbucket or Github repos once. PRmate automatically reviews every pull request the moment it's opened.",
      active: activeSection === 1
    },
    {
      title: "Pay Only for What You Use",
      description: "Just ~$0.1 per feedback. No subscriptions, no hidden fees — affordable AI reviews that scale with you.",
      active: activeSection === 2
    }
  ];

  const stats = [
    { value: "3", label: "AI Providers" },
    { value: "~30s", label: "Avg Review Time" },
    { value: "~$0.1", label: "Per Feedback" },
    { value: "24/7", label: "Automated Reviews" },
  ];

  const features = [
    {
      icon: Bot,
      title: "3 AI Providers",
      description: "Choose between OpenAi, Gemini, or Copilot models. Pick the AI that fits your codebase best.",
      bgColor: theme === 'light' ? 'bg-blue-100/30' : 'bg-purple-900/30'
    },
    {
      icon: GitPullRequest,
      title: "Instant Webhook Reviews",
      description: "One webhook setup, endless reviews. Every PR creation or push triggers automatic AI analysis.",
      bgColor: theme === 'light' ? 'bg-blue-100/30' : 'bg-blue-900/30'
    },
    {
      icon: Settings,
      title: "Per-Repo Configuration",
      description: "Set AI models, review aspects, and automation rules independently for each repository.",
      bgColor: theme === 'light' ? 'bg-blue-100/30' : 'bg-indigo-900/30'
    },
    {
      icon: MessageSquare,
      title: "Built-In AI Chat",
      description: "Ask follow-up questions about any review, explore alternatives, or get a second opinion.",
      bgColor: theme === 'light' ? 'bg-blue-100/30' : 'bg-violet-900/30'
    },
    {
      icon: Shield,
      title: "Security-First Analysis",
      description: "Catch injection risks, exposed secrets, and unsafe dependencies before they reach production.",
      bgColor: theme === 'light' ? 'bg-blue-100/30' : 'bg-cyan-900/30'
    },
    {
      icon: Zap,
      title: "Low Cost Reviews",
      description: "Pay only ~$0.1 per feedback. Affordable AI-powered reviews that scale with your usage.",
      bgColor: theme === 'light' ? 'bg-blue-100/30' : 'bg-emerald-900/30'
    }
  ];

  return (
      <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
        {/* Background */}
        {theme === 'dark' && (
            <div className="absolute inset-0 z-0 opacity-30">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
            </div>
        )}

        {/* Navbar */}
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
          <div className="hidden sm:flex items-center space-x-6">
            <div className="flex space-x-2">
              <button
                  onClick={() => handleThemeToggle('light')}
                  className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'} transition-colors`}
                  title="Light Theme"
                  aria-label="Switch to light theme"
              >
                <FaSun size={20} />
              </button>
              <button
                  onClick={() => handleThemeToggle('dark')}
                  className={`p-2 rounded-full ${theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'} transition-colors`}
                  title="Dark Theme"
                  aria-label="Switch to dark theme"
              >
                <FaMoon size={20} />
              </button>
            </div>
            {user ? (
                <div className="flex items-center space-x-4">
                  <Link to="/dashboard" className="flex-shrink-0" aria-label="Go to dashboard">
                    {user.avatar ? (
                        <img
                            src={user.avatar}
                            alt="User avatar"
                            className={`w-10 h-10 rounded-full object-cover border-2 ${theme === 'light' ? 'border-blue-600 hover:border-blue-400' : 'border-purple-600 hover:border-purple-400'} transition-colors`}
                        />
                    ) : (
                        <div className={`w-10 h-10 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-purple-600 hover:bg-purple-500'} text-white rounded-full flex items-center justify-center text-lg font-bold transition-all`}>
                          {user.name?.[0]?.toUpperCase() || user.username[0].toUpperCase()}
                        </div>
                    )}
                  </Link>
                  <button onClick={handleLogout} className={`px-4 py-2 border ${theme === 'light' ? 'border-blue-600 hover:bg-blue-600 text-black hover:text-white' : 'border-purple-600 hover:bg-purple-600 text-white'} rounded-full transition-colors`}>
                    Logout
                  </button>
                </div>
            ) : (
                <Link to="/login" className={`px-8 py-3 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition-all font-medium no-underline`}>
                  Connect
                </Link>
            )}
          </div>
          <button className="sm:hidden p-2" onClick={toggleMenu} aria-label="Toggle menu">
            {menuOpen ? <X size={24} className={theme === 'light' ? 'text-black' : 'text-white'} /> : <Menu size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />}
          </button>
        </nav>

        {/* Mobile Menu */}
        <div
            className={`sm:hidden fixed top-0 right-0 h-full w-64 z-50 ${theme === 'light' ? 'bg-white/95' : 'bg-black/95'} backdrop-blur-lg transform transition-all duration-300 ease-in-out ${
                menuOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
            }`}
        >
          <div className="flex flex-col h-full px-4 py-6 space-y-6">
            <button className="self-end p-2" onClick={toggleMenu} aria-label="Close menu">
              <X size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />
            </button>
            <div className="flex flex-col space-y-4 flex-grow items-center">
              <div className="flex space-x-2">
                <button
                    onClick={() => handleThemeToggle('light')}
                    aria-label="Switch to light theme"
                    className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'} transition-colors`}
                >
                  <FaSun size={20} />
                </button>
                <button
                    onClick={() => handleThemeToggle('dark')}
                    aria-label="Switch to dark theme"
                    className={`p-2 rounded-full ${theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'} transition-colors`}
                >
                  <FaMoon size={20} />
                </button>
              </div>
              {user ? (
                  <div className="flex flex-col items-center space-y-4">
                    <Link to="/dashboard" onClick={toggleMenu} aria-label="Go to dashboard">
                      {user.avatar ? (
                          <img src={user.avatar} alt="Avatar" className={`w-12 h-12 rounded-full border-2 ${theme === 'light' ? 'border-blue-600' : 'border-purple-600'}`} />
                      ) : (
                          <div className={`w-12 h-12 ${theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-xl font-bold`}>
                            {user.name?.[0]?.toUpperCase() || user.username[0].toUpperCase()}
                          </div>
                      )}
                    </Link>
                    <button onClick={() => { handleLogout(); toggleMenu(); }} className={`w-full px-4 py-2 border ${theme === 'light' ? 'border-blue-600 hover:bg-blue-600 text-black hover:text-white' : 'border-purple-600 hover:bg-purple-600 text-white'} rounded-full transition-colors`}>
                      Logout
                    </button>
                  </div>
              ) : (
                  <Link to="/login" onClick={toggleMenu} className={`w-full px-8 py-4 ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition-all text-center font-medium no-underline`}>
                    Connect
                  </Link>
              )}
            </div>
          </div>
        </div>

        {menuOpen && (
            <div className="sm:hidden fixed inset-0 bg-black/50 z-40" onClick={toggleMenu}></div>
        )}

        {/* Hero Section */}
        <main className={`relative z-40 flex-grow container mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 md:grid-cols-2 gap-8 items-center`}>
          <div className="space-y-6">
            <div className="relative h-[180px] sm:h-[200px] md:h-[180px] overflow-hidden">
              {heroSections.map((section, idx) => (
                  <div key={idx} className={`absolute inset-x-0 ${section.active ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-20 pointer-events-none'} transition-all duration-700 ease-in-out`}>
                    <h1 className={`text-3xl sm:text-4xl md:text-5xl font-bold mb-4 sm:mb-6 text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-400 to-blue-600' : 'from-purple-400 to-blue-500'}`}>
                      {section.title}
                    </h1>
                    <p className={`text-base sm:text-lg md:text-xl ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                      {section.description}
                    </p>
                  </div>
              ))}
            </div>
            <Link to="/login" className={`inline-block px-10 py-4 text-center text-lg font-medium ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition-all shadow-lg hover:shadow-xl no-underline`}>
              Start Reviewing Now
            </Link>
          </div>

          <div className="hidden lg:block relative">
            <div className={`absolute -inset-2 ${theme === 'light' ? 'bg-blue-600/30' : 'bg-purple-600/30'} rounded-3xl blur-2xl animate-pulse`}></div>
            <div className={`relative ${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-3xl p-6 sm:p-8 shadow-2xl`}>
    <pre className={`font-mono text-sm sm:text-base ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                  <code>{`// PRmate triggers on every PR event
    webhook.on('pullrequest:created', async (pr) => {
      const diff = await fetchModifiedFiles(pr);
      const review = await ai.analyze(diff, {
        model: 'GPT-4', // or Gemini, Copilot
        aspects: ['security', 'performance',
                  'readability', 'best-practices']
      });
      await postInlineComments(pr, review);
      return "Review posted ✓"; 
    });`}</code>
            </pre>
            </div>
          </div>
        </main>

        <section className={`relative z-40 border-y ${theme === 'light' ? 'border-gray-200 bg-gray-50/80' : 'border-gray-800 bg-white/5'} backdrop-blur-sm`}>
          <div className="container mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {stats.map((stat, i) => (
                <div key={i} className="flex flex-col items-center space-y-1">
                  <span className={`text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-400 to-blue-600' : 'from-purple-400 to-blue-500'}`}>
                    {stat.value}
                  </span>
                  <span className={`text-sm ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
                    {stat.label}
                  </span>
                </div>
            ))}
          </div>
        </section>

        {/* Features Section */}
        <section className={`relative z-40 container mx-auto px-4 sm:px-6 py-12 sm:py-16`}>
          <div className="text-center mb-10">
            <h2 className={`text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-400 to-blue-600' : 'from-purple-400 to-blue-500'}`}>
              Everything you need for better PRs
            </h2>
            <p className={`mt-3 text-base ${theme === 'light' ? 'text-black/60' : 'text-white/60'}`}>
              No more back-and-forth on basics. Let AI handle the repetitive reviews so you can focus on what matters.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
            {features.map((feature, i) => {
              const Icon = feature.icon;
              return (
                  <div key={i} className={`${feature.bgColor} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-3xl p-6 sm:p-8 text-center relative group overflow-hidden transform transition-all duration-500 ease-in-out hover:scale-[1.03] hover:shadow-2xl`}>
                    <div className={`absolute -inset-2 ${theme === 'light' ? 'bg-blue-600/20' : 'bg-purple-600/20'} rounded-3xl opacity-0 group-hover:opacity-100 blur-2xl transition-all duration-500 ease-in-out`}></div>
                    <div className="mb-4 sm:mb-6 flex items-center justify-center">
                      <Icon className={`text-6xl sm:text-7xl md:text-8xl opacity-80 ${theme === 'light' ? 'text-black' : 'text-white'}`} strokeWidth={1.5} />
                    </div>
                    <h3 className={`text-xl sm:text-2xl md:text-2xl font-bold mb-2 sm:mb-4 text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-400 to-blue-600' : 'from-purple-400 to-blue-500'}`}>
                      {feature.title}
                    </h3>
                    <p className={`text-sm sm:text-base ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                      {feature.description}
                    </p>
                  </div>
              );
            })}
          </div>
        </section>

        <section className={`relative z-40 container mx-auto px-4 sm:px-6 pb-16`}>
          <div className={`relative overflow-hidden rounded-3xl p-10 sm:p-14 text-center border ${theme === 'light' ? 'bg-blue-50/60 border-blue-100' : 'bg-white/5 border-white/10'} backdrop-blur-lg`}>
            <div className={`absolute -inset-2 ${theme === 'light' ? 'bg-blue-600/10' : 'bg-purple-600/20'} rounded-3xl blur-3xl`}></div>
            <h2 className={`relative text-2xl sm:text-3xl md:text-4xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r ${theme === 'light' ? 'from-blue-400 to-blue-600' : 'from-purple-400 to-blue-500'}`}>
              Ship faster. Merge with confidence.
            </h2>
            <p className={`relative text-base sm:text-lg mb-8 ${theme === 'light' ? 'text-black/70' : 'text-white/70'}`}>
              Connect your Bitbucket or Github workspace in under two minutes and get your first AI-reviewed PR today.
            </p>
            <Link
                to="/login"
                className={`relative inline-block px-10 py-4 text-lg font-medium ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition-all shadow-lg hover:shadow-xl no-underline`}
            >
              Start Reviewing Now
            </Link>
          </div>
        </section>

        <Footer theme={theme} user={user} />
      </div>
  );
}