'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getUserInfo, logoutUser } from '../api/user';
import { Menu, X, Zap, MessageSquare, Shield, GitPullRequest, Bot, Settings, ArrowRight } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { FaSun, FaMoon } from 'react-icons/fa';
import Footer from "../components/Footer";
import FaqSection from '../components/FaqSection';
import { FAQ_ITEMS } from '../constants/faq';

export default function HomePage() {
  const [user, setUser]               = useState(null);
  const [loading, setLoading]         = useState(true);
  const [activeSection, setActiveSection] = useState(0);
  const [menuOpen, setMenuOpen]       = useState(false);
  const [, setError]                  = useState(null);
  const [mounted, setMounted]         = useState(false);
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
    async function fetchUser() {
      setLoading(true);
      try {
        const u = await getUserInfo();
        setUser(u && u.username ? u : null);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    fetchUser();
    const interval = setInterval(() => setActiveSection(p => (p + 1) % 3), 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
  }, [theme, mounted]);

  const handleLogout = async () => {
    try { await logoutUser(); setUser(null); router.push('/'); }
    catch (err) { console.error('Logout error:', err); setError('Failed to log out. Please try again.'); }
  };

  const t = mounted ? theme === 'light' : false;

  const gradient  = t ? 'from-blue-400 to-blue-600'   : 'from-purple-400 to-blue-500';
  const btnSolid  = t ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white';
  const btnOutline= t ? 'border-blue-600 hover:bg-blue-600 text-black hover:text-white' : 'border-purple-600 hover:bg-purple-600 text-white';

  const heroSlides = [
    { title: "Stop Reviewing Code Manually",  desc: "Let OpenAI, Gemini, and Copilot catch bugs, security flaws, and style issues before you even open the PR." },
    { title: "Every PR Reviewed in Seconds",  desc: "Connect your Bitbucket or GitHub repos once. PRmate automatically reviews every pull request the moment it's opened." },
    { title: "Pay Only for What You Use",     desc: "Just ~$0.1 per feedback. No subscriptions, no hidden fees — affordable AI reviews that scale with you." },
  ];

  const stats = [
    { value: "3",     label: "AI Providers"      },
    { value: "~30s",  label: "Avg Review Time"   },
    { value: "~$0.1", label: "Per Feedback"       },
    { value: "24/7",  label: "Automated Reviews" },
  ];

  const features = [
    { icon: Bot,           title: "3 AI Providers",          desc: "Choose between OpenAI, Gemini, or Copilot models. Pick the AI that fits your codebase best.",               bg: t ? 'bg-blue-100/30' : 'bg-purple-900/30' },
    { icon: GitPullRequest, title: "Instant Webhook Reviews", desc: "One webhook setup, endless reviews. Every PR creation or push triggers automatic AI analysis.",           bg: t ? 'bg-blue-100/30' : 'bg-blue-900/30'   },
    { icon: Settings,      title: "Per-Repo Configuration",  desc: "Set AI models, review aspects, and automation rules independently for each repository.",                   bg: t ? 'bg-blue-100/30' : 'bg-indigo-900/30' },
    { icon: MessageSquare, title: "Built-In AI Chat",         desc: "Ask follow-up questions about any review, explore alternatives, or get a second opinion.",                 bg: t ? 'bg-blue-100/30' : 'bg-violet-900/30' },
    { icon: Shield,        title: "Security-First Analysis", desc: "Catch injection risks, exposed secrets, and unsafe dependencies before they reach production.",             bg: t ? 'bg-blue-100/30' : 'bg-cyan-900/30'   },
    { icon: Zap,           title: "Low Cost Reviews",         desc: "Pay only ~$0.1 per feedback. Affordable AI-powered reviews that scale with your usage.",                   bg: t ? 'bg-blue-100/30' : 'bg-emerald-900/30'},
  ];

  if (loading) return (
      <div className={`min-h-screen flex items-center justify-center ${t ? 'bg-white text-black' : 'bg-black text-white'}`}>
        <div className={`animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 ${t ? 'border-blue-600' : 'border-purple-600'}`} />
        <span className="ml-2">Loading...</span>
      </div>
  );

  return (
      <div className={`relative min-h-screen ${t ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>

        {!t && (
            <div className="absolute inset-0 z-0 opacity-30">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70" />
            </div>
        )}

        {/* ── Navbar ── */}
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

          {/* Desktop controls */}
          <div className="hidden sm:flex items-center gap-4">
            <div className="flex gap-1.5">
              <button onClick={() => setTheme('light')} title="Light" aria-label="Light theme"
                      className={`p-2 rounded-full transition-colors ${t ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}>
                <FaSun size={16} />
              </button>
              <button onClick={() => setTheme('dark')} title="Dark" aria-label="Dark theme"
                      className={`p-2 rounded-full transition-colors ${!t ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'}`}>
                <FaMoon size={16} />
              </button>
            </div>
            {user ? (
                <div className="flex items-center gap-3">
                  <Link href="/dashboard" aria-label="Dashboard">
                    {user.avatar
                        ? <img src={user.avatar} alt="avatar" className={`w-9 h-9 rounded-full object-cover border-2 ${t ? 'border-blue-600' : 'border-purple-600'}`} />
                        : <div className={`w-9 h-9 ${t ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-base font-bold`}>
                          {(user.name?.[0] || user.username[0]).toUpperCase()}
                        </div>}
                  </Link>
                  <button onClick={handleLogout} className={`px-4 py-1.5 text-sm border rounded-full transition-colors ${btnOutline}`}>
                    Logout
                  </button>
                </div>
            ) : (
                <Link href="/login" className={`px-6 py-2 text-sm font-medium rounded-full transition-all no-underline ${btnSolid}`}>
                  Connect
                </Link>
            )}
          </div>

          {/* Mobile burger */}
          <button className="sm:hidden p-2" onClick={() => setMenuOpen(p => !p)} aria-label="Toggle menu">
            {menuOpen ? <X size={22} className={t ? 'text-black' : 'text-white'} /> : <Menu size={22} className={t ? 'text-black' : 'text-white'} />}
          </button>
        </nav>

        {/* Mobile drawer */}
        <div className={`sm:hidden fixed top-0 right-0 h-full w-64 z-50 ${t ? 'bg-white/95' : 'bg-black/95'} backdrop-blur-lg transform transition-all duration-300 ease-in-out ${menuOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}`}>
          <div className="flex flex-col h-full px-4 py-5 gap-5">
            <button className="self-end p-1" onClick={() => setMenuOpen(false)}>
              <X size={22} className={t ? 'text-black' : 'text-white'} />
            </button>
            <div className="flex flex-col gap-4 flex-grow items-center">
              <div className="flex gap-2">
                <button onClick={() => setTheme('light')} aria-label="Light" className={`p-2 rounded-full ${t ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300'}`}><FaSun size={18} /></button>
                <button onClick={() => setTheme('dark')}  aria-label="Dark"  className={`p-2 rounded-full ${!t ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300'}`}><FaMoon size={18} /></button>
              </div>
              {user ? (
                  <div className="flex flex-col items-center gap-3">
                    <Link href="/dashboard" onClick={() => setMenuOpen(false)}>
                      {user.avatar
                          ? <img src={user.avatar} alt="avatar" className={`w-11 h-11 rounded-full border-2 ${t ? 'border-blue-600' : 'border-purple-600'}`} />
                          : <div className={`w-11 h-11 ${t ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-lg font-bold`}>
                            {(user.name?.[0] || user.username[0]).toUpperCase()}
                          </div>}
                    </Link>
                    <button onClick={() => { handleLogout(); setMenuOpen(false); }} className={`w-full px-4 py-2 text-sm border rounded-full transition-colors ${btnOutline}`}>
                      Logout
                    </button>
                  </div>
              ) : (
                  <Link href="/login" onClick={() => setMenuOpen(false)} className={`w-full px-6 py-3 text-sm font-medium text-center rounded-full no-underline ${btnSolid}`}>
                    Connect
                  </Link>
              )}
            </div>
          </div>
        </div>
        {menuOpen && <div className="sm:hidden fixed inset-0 bg-black/50 z-40" onClick={() => setMenuOpen(false)} />}

        {/* ── Hero ── */}
        <main className="relative z-40 container mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-5">
            {/* Slide dots */}
            <div className="flex gap-1.5">
              {heroSlides.map((_, i) => (
                  <button key={i} onClick={() => setActiveSection(i)}
                          className={`h-1 rounded-full transition-all duration-300 ${activeSection === i ? `w-6 ${t ? 'bg-blue-600' : 'bg-purple-400'}` : `w-2 ${t ? 'bg-black/20' : 'bg-white/20'}`}`} />
              ))}
            </div>

            <div className="relative h-[160px] sm:h-[150px] md:h-[155px] overflow-hidden">
              {heroSlides.map((s, i) => (
                  <div key={i} className={`absolute inset-x-0 transition-all duration-700 ease-in-out ${activeSection === i ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-16 pointer-events-none'}`}>
                    <h1 className={`text-3xl sm:text-4xl md:text-4xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
                      {s.title}
                    </h1>
                    <p className={`text-base sm:text-lg ${t ? 'text-black/80' : 'text-white/80'}`}>{s.desc}</p>
                  </div>
              ))}
            </div>

            <Link href="/login"
                  className={`inline-flex items-center gap-2 px-8 py-3 text-base font-medium rounded-full transition-all shadow-lg hover:shadow-xl no-underline ${btnSolid}`}>
              Start Reviewing Now <ArrowRight size={16} />
            </Link>
          </div>

          {/* Code preview */}
          <div className="hidden lg:block relative">
            <div className={`absolute -inset-2 ${t ? 'bg-blue-600/25' : 'bg-purple-600/25'} rounded-3xl blur-2xl animate-pulse`} />
            <div className={`relative ${t ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border ${t ? 'border-black/10' : 'border-white/10'} rounded-3xl overflow-hidden shadow-2xl`}>
              {/* Window chrome */}
              <div className={`flex items-center gap-1.5 px-4 py-2.5 border-b ${t ? 'border-black/8' : 'border-white/8'}`}>
                <span className="w-2.5 h-2.5 rounded-full bg-red-400/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-green-400/70" />
                <span className={`ml-3 text-xs font-mono ${t ? 'text-black/40' : 'text-white/40'}`}>prmate-webhook.js</span>
              </div>
              <pre className="p-5 sm:p-6 text-sm font-mono leading-relaxed whitespace-pre-wrap break-words">
<code>
  <span className={t ? 'text-black/40' : 'text-white/40'}>
    {'// PRmate triggers on every PR event'}
  </span>
  {'\n'}
  {`webhook.`}
  <span className={t ? 'text-blue-600' : 'text-purple-300'}>on</span>
  {`('pullrequest:created', async (pr) => {
  const diff = await `}
  <span className={t ? 'text-blue-600' : 'text-purple-300'}>fetchModifiedFiles</span>
  {`(pr);
  const review = await ai.`}
  <span className={t ? 'text-blue-600' : 'text-purple-300'}>analyze</span>
  {`(diff, {
    model: `}
  <span className={t ? 'text-emerald-600' : 'text-emerald-400'}>{`'GPT-4'`}</span>
  {`, `}
  <span className={t ? 'text-black/40' : 'text-white/40'}>{`// Gemini, Copilot`}</span>
  {`
    aspects: [`}
  <span className={t ? 'text-emerald-600' : 'text-emerald-400'}>{`'security'`}</span>
  {`, `}
  <span className={t ? 'text-emerald-600' : 'text-emerald-400'}>{`'performance'`}</span>
  {`]
  });
  await `}
  <span className={t ? 'text-blue-600' : 'text-purple-300'}>postInlineComments</span>
  {`(pr, review);
  return `}
  <span className={t ? 'text-emerald-600' : 'text-emerald-400'}>{`"Review posted ✓"`}</span>
  {`;
});`}
</code>
              </pre>
            </div>
          </div>
        </main>

        {/* ── Stats ── */}
        <section className={`relative z-40 border-y ${t ? 'border-gray-200 bg-gray-50/80' : 'border-gray-800 bg-white/5'} backdrop-blur-sm`}>
          <div className="container mx-auto px-4 sm:px-6 py-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            {stats.map((s, i) => (
                <div key={i} className="flex flex-col items-center gap-0.5">
                  <span className={`text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>{s.value}</span>
                  <span className={`text-xs sm:text-sm ${t ? 'text-black/60' : 'text-white/60'}`}>{s.label}</span>
                </div>
            ))}
          </div>
        </section>

        {/* ── Features ── */}
        <section className="relative z-40 container mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="text-center mb-8">
            <h2 className={`text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
              Everything you need for better PRs
            </h2>
            <p className={`mt-2 text-sm sm:text-base ${t ? 'text-black/60' : 'text-white/60'} max-w-lg mx-auto`}>
              No more back-and-forth on basics. Let AI handle the repetitive reviews so you can focus on what matters.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                  <div key={i} className={`${f.bg} backdrop-blur-lg border ${t ? 'border-black/10' : 'border-white/10'} rounded-2xl p-5 sm:p-6 relative group overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:shadow-xl`}>
                    <div className={`absolute -inset-2 ${t ? 'bg-blue-600/15' : 'bg-purple-600/15'} rounded-2xl opacity-0 group-hover:opacity-100 blur-xl transition-all duration-500`} />
                    <div className="flex items-start gap-4">
                      <div className={`shrink-0 p-2.5 rounded-xl border ${t ? 'border-blue-100 bg-blue-50/80' : 'border-white/10 bg-white/5'}`}>
                        <Icon size={20} className={t ? 'text-blue-600' : 'text-white/80'} strokeWidth={1.5} />
                      </div>
                      <div>
                        <h3 className={`text-sm font-bold mb-1 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>{f.title}</h3>
                        <p className={`text-xs leading-relaxed ${t ? 'text-black/65' : 'text-white/65'}`}>{f.desc}</p>
                      </div>
                    </div>
                  </div>
              );
            })}
          </div>
        </section>

        {/* ── FAQ ── */}
        {!user && (
            <FaqSection
                theme={theme}
                items={FAQ_ITEMS}
                title="Frequently asked questions"
                subtitle="Quick answers before you connect your repositories or create an account."
                badge="For guests"
                compact
            />
        )}

        {/* ── CTA ── */}
        <section className="relative z-40 container mx-auto px-4 sm:px-6 pb-8">
          <div className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 text-center border ${t ? 'bg-blue-50/60 border-blue-100' : 'bg-white/5 border-white/10'} backdrop-blur-lg`}>
            <div className={`absolute -inset-2 ${t ? 'bg-blue-600/8' : 'bg-purple-600/15'} rounded-3xl blur-3xl`} />
            <h2 className={`relative text-2xl sm:text-3xl md:text-4xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
              Ship faster. Merge with confidence.
            </h2>
            <p className={`relative text-sm sm:text-base mb-6 ${t ? 'text-black/70' : 'text-white/70'} max-w-sm mx-auto`}>
              Connect your Bitbucket or GitHub workspace in under two minutes and get your first AI-reviewed PR today.
            </p>
            <Link href="/login" className={`relative inline-flex items-center gap-2 px-8 py-3 text-base font-medium rounded-full transition-all shadow-lg hover:shadow-xl no-underline ${btnSolid}`}>
              Start Reviewing Now <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        <Footer theme={theme} user={user} />
      </div>
  );
}