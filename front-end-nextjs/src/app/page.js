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
    {
      title: "Automated code reviews, clear and fast",
      desc: "PRmate analyzes every pull request and posts comments directly on the lines that need attention, so teams can fix issues immediately.",
    },
    {
      title: "Fewer bugs in production",
      desc: "The platform checks security, performance, and code quality before merge, helping your team reduce risk and ship with confidence.",
    },
    {
      title: "Predictable costs, no subscription lock-in",
      desc: "Pay only for the reviews you use. It works for both small teams and high-volume engineering organizations.",
    },
  ];

    const stats = [
    { value: "100%", label: "Automated Reviews" },
    { value: "~30s", label: "Average PR Analysis" },
    { value: "24/7", label: "Continuous Monitoring" },
    { value: "3", label: "Available AI Models" },
  ];

    const features = [
    {
      icon: Bot,
      title: "Choose the right AI model",
      desc: "Use OpenAI GPT, Google Gemini, or Anthropic claude depending on your project needs and team preferences.",
      bg: t ? 'bg-blue-100/30' : 'bg-purple-900/30'
    },
    {
      icon: GitPullRequest,
      title: "Automatic review on every PR",
      desc: "After connecting your repository, each new or updated pull request is analyzed automatically with no extra manual steps.",
      bg: t ? 'bg-blue-100/30' : 'bg-blue-900/30'
    },
    {
      icon: MessageSquare,
      title: "Inline comments where changes are needed",
      desc: "Feedback is posted directly in the code, so developers can act quickly without searching through long reports.",
      bg: t ? 'bg-blue-100/30' : 'bg-violet-900/30'
    },
    {
      icon: Settings,
      title: "Per-repository configuration",
      desc: "Start with 10 default review aspects, then enable, disable, or tune each aspect per repository.",
      bg: t ? 'bg-blue-100/30' : 'bg-indigo-900/30'
    },
    {
      icon: Shield,
      title: "Security-first checks",
      desc: "Detect common vulnerabilities, hardcoded secrets, and risky patterns before changes reach production.",
      bg: t ? 'bg-blue-100/30' : 'bg-cyan-900/30'
    },
    {
      icon: Zap,
      title: "Fast feedback for engineering teams",
      desc: "Most reviews arrive in seconds, helping teams unblock approvals and deliver features faster.",
      bg: t ? 'bg-blue-100/30' : 'bg-emerald-900/30'
    },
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
                          {(user.name?.[0] || user.username?.[0] || '?').toUpperCase()}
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
              Connect Repository <ArrowRight size={16} />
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
  <span className={t ? 'text-black/40' : 'text-white/40'}>{`// Gemini, Anthropic`}</span>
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
  <span className={t ? 'text-emerald-600' : 'text-emerald-400'}>{`"Review posted OK"`}</span>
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

        <section className="relative z-40 container mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className={`relative overflow-hidden rounded-3xl border p-5 sm:p-6 ${t ? 'bg-white/70 border-blue-100' : 'bg-white/5 border-white/10'} backdrop-blur-lg`}>
            <div className={`absolute -inset-2 ${t ? 'bg-blue-600/10' : 'bg-purple-600/12'} rounded-3xl blur-3xl`} />
            <div className="relative">
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase border ${t ? 'bg-blue-50 text-blue-700 border-blue-100' : 'bg-white/5 text-white/70 border-white/15'}`}>
                AI Review Basics
              </span>
              <h2 className={`mt-2 text-xl sm:text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
                What is AI code review?
              </h2>
            </div>

            <div className="relative mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 space-y-2">
                <p className={`text-sm ${t ? 'text-black/70' : 'text-white/70'}`}>
                  In modern teams, pull request reviews protect quality before code reaches production. As delivery speed grows,
                  reviewers can miss subtle issues and PR queues start slowing down releases.
                </p>
                <p className={`text-sm ${t ? 'text-black/70' : 'text-white/70'}`}>
                  PRmate adds an AI review layer at PR open and update. It analyzes code in context, posts clear inline comments,
                  and generates concise summaries so engineers fix faster and reviewers focus on higher-level decisions.
                </p>
              </div>

              <div className="lg:col-span-5 lg:-mt-10">
                <div className={`rounded-2xl border p-2.5 ${t ? 'bg-blue-50/70 border-blue-100' : 'bg-white/5 border-white/10'}`}>
                  <p className={`text-xs font-semibold uppercase tracking-wide mb-2 ${t ? 'text-black/60' : 'text-white/60'}`}>
                    Why teams use it
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
              {[
                "Catch bugs humans can miss: logic issues, syntax mistakes, and regressions",
                "Improve security: detect risky patterns such as unsafe input handling",
                "Enforce consistency across repositories and team standards",
                "Speed up delivery by reducing back-and-forth in PR review",
              ].map((item) => (
                <div
                  key={item}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs ${t ? 'bg-white border-blue-100 text-black/80' : 'bg-white/5 border-white/10 text-white/80'}`}
                >
                  {item}
                </div>
              ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

                <section className="relative z-40 container mx-auto px-4 sm:px-6 py-4 sm:py-6">
          <div className={`rounded-3xl border p-5 sm:p-6 ${t ? 'bg-white/70 border-blue-100' : 'bg-white/5 border-white/10'} backdrop-blur-lg`}>
            <span className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase border ${t ? 'bg-blue-50 text-blue-700 border-blue-100' : 'bg-white/5 text-white/70 border-white/15'}`}>
              Workflow
            </span>
            <h2 className={`mt-2 text-xl sm:text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
              How AI code reviews work
            </h2>
            <p className={`mt-2 text-sm ${t ? 'text-black/70' : 'text-white/70'} max-w-3xl`}>
              PRmate posts feedback directly in your existing pull request workflow, so teams keep using GitHub or Bitbucket without changing how they review code.
            </p>
        
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2">
              {[
                "PR summary: quick overview of what changed and where risk is concentrated",
                "Inline comments: precise, line-level suggestions tied to the diff",
                "Context-aware analysis: checks related files, APIs, configs, and tests, not only modified lines",
                "Beyond-the-diff checks: highlights cross-layer issues across frontend, backend, auth, and environment settings",
                "Iterative rescans: re-analyzes updates and refreshes findings after new commits",
                "Impact-ranked output: helps reviewers prioritize critical fixes first",
              ].map((item) => (
                <div
                  key={item}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs ${t ? 'bg-white border-blue-100 text-black/80' : 'bg-white/5 border-white/10 text-white/80'}`}
                >
                  {item}
                </div>
              ))}
            </div>
        
            <p className={`mt-3 text-xs sm:text-sm ${t ? 'text-black/65' : 'text-white/65'}`}>
              Result: shorter time to merge and more focus from teams on architecture and product decisions.            </p>
          </div>
        </section>
                {/* ── Features ── */}
        <section className="relative z-40 container mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="text-center mb-8">
            <h2 className={`text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
              What PRmate does for your team
            </h2>
            <p className={`mt-2 text-sm sm:text-base ${t ? 'text-black/60' : 'text-white/60'} max-w-lg mx-auto`}>
              PRmate is an AI-assisted code review platform built to reduce repetitive review work and improve the quality of every pull request.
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
        <section className="relative z-40 container mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="text-center mb-8">
            <h2 className={`text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
              How it works
            </h2>
            <p className={`mt-2 text-sm sm:text-base ${t ? 'text-black/60' : 'text-white/60'} max-w-2xl mx-auto`}>
              Connect once, then every pull request is reviewed automatically from opening to inline feedback.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {[
              {
                step: "1",
                title: "Connect repository",
                desc: "Link GitHub or Bitbucket and enable webhook-based PR events in just a few clicks.",
              },
              {
                step: "2",
                title: "PR is analyzed",
                desc: "PRmate inspects code changes for security, quality, and performance based on your configured rules.",
              },
              {
                step: "3",
                title: "Inline feedback posted",
                desc: "Actionable comments are posted directly on affected lines so engineers can fix issues immediately.",
              },
            ].map((item, i) => (
              <div key={i} className={`relative rounded-2xl border p-5 sm:p-6 ${t ? 'bg-white/60 border-blue-100' : 'bg-white/5 border-white/10'} backdrop-blur-lg`}>
                <div className={`inline-flex items-center justify-center w-10 h-10 rounded-full font-bold text-white mb-4 ${t ? 'bg-blue-600' : 'bg-gradient-to-r from-purple-600 to-blue-600'}`}>
                  {item.step}
                </div>
                <h3 className={`text-sm font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>{item.title}</h3>
                <p className={`text-xs leading-relaxed ${t ? 'text-black/60' : 'text-white/60'}`}>{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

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
              Start your first automated review
            </h2>
            <p className={`relative text-sm sm:text-base mb-6 ${t ? 'text-black/70' : 'text-white/70'} max-w-2xl mx-auto`}>
              Connect GitHub or Bitbucket in minutes, and your next pull request will be reviewed automatically. Simple setup, clear feedback, faster delivery.
            </p>
            <Link href="/login" className={`relative inline-flex items-center gap-2 px-8 py-3 text-base font-medium rounded-full transition-all shadow-lg hover:shadow-xl no-underline ${btnSolid}`}>
              Connect Repository <ArrowRight size={16} />
            </Link>
            <p className={`relative mt-4 text-xs sm:text-sm ${t ? 'text-black/60' : 'text-white/60'}`}>
              Secure OAuth connection. Repository-level settings. No manual review workflow required.
            </p>
          </div>
        </section>

        <Footer theme={theme} user={user} />
      </div>
  );
}
