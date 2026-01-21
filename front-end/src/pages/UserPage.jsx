import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  getUserInfo,
  enableWebhookToken,
  disableWebhookToken,
  getMyRepositories,
  getMyFeedbacks,
  getUserReviewAspects,
  updateUserReviewAspects,
} from '../api/user';
import { sendChat } from '../api/chat';
import { Link, useNavigate } from 'react-router-dom';
import { FaRobot, FaCaretDown, FaSun, FaMoon, FaCheckCircle, FaChevronDown, FaChevronUp, FaCopy } from 'react-icons/fa';
import { DropdownButton, Dropdown, Spinner, Alert } from 'react-bootstrap';
import Switch from 'react-switch';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

export default function UserPage() {
  const [user, setUser] = useState(null);
  const [feedbacks, setFeedbacks] = useState([]);
  const [allFeedbacks, setAllFeedbacks] = useState([]);
  const [repos, setRepos] = useState(['all']);
  const [selectedRepo, setSelectedRepo] = useState('all');
  const [selectedAuthor, setSelectedAuthor] = useState(null);
  const [searchId, setSearchId] = useState('');
  const [aspectWarningPopup, setAspectWarningPopup] = useState({ visible: false, message: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState(() => {
    try {
      const saved = localStorage.getItem('chatMessages');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [chatInput, setChatInput] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [themeOptionsOpen, setThemeOptionsOpen] = useState(false);
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [token, setToken] = useState(null);
  const [stage, setStage] = useState(null);
  const [done, setDone] = useState(false);
  const [popup, setPopup] = useState({ visible: false, stage: null, prId: null });
  const [collapsedFeedbacks, setCollapsedFeedbacks] = useState({});
  const [reviewAspects, setReviewAspects] = useState([]);
  const [selectedAspects, setSelectedAspects] = useState([]);
  const [aspectsDropdownOpen, setAspectsDropdownOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const feedbackRefs = useRef({});
  const aspectsDropdownRef = useRef(null);
  const dropdownRef = useRef(null);
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const didFetchRef = useRef(false);
  const [newAspect, setNewAspect] = useState('');
  const [allReviewAspects, setAllReviewAspects] = useState([
    'Summary', 'Syntax & Style', 'Correctness & Logic', 'Potential Bugs',
    'Security Considerations', 'Performance & Scalability',
    'Maintainability & Readability', 'Documentation & Comments',
    'Best Practices & Design Principles', 'Recommendations'
  ]);

  const aiModels = [
    { id: 1, ai: 'ChatGPT', model: 'gpt-5.2', label: 'GPT-5.2' },
    { id: 2, ai: 'ChatGPT', model: 'gpt-5.2-chat-latest', label: 'GPT-5.2 Latest' },
    { id: 3, ai: 'ChatGPT', model: 'gpt-4o-mini', label: 'GPT-4o-mini' },
    { id: 4, ai: 'ChatGPT', model: 'gpt-4o', label: 'GPT-4o' },
    { id: 5, ai: 'Anthropic', model: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5' },
    { id: 6, ai: 'Anthropic', model: 'claude-opus-4-5-20251101', label: 'Claude Opus 4.5' },
    { id: 7, ai: 'Anthropic', model: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
  ];

  const authors = useMemo(() => {
    const unique = new Set(feedbacks.map(f => f.prAuthorUsername).filter(Boolean));
    return Array.from(unique).sort();
  }, [feedbacks]);

  const displayedFeedbacks = useMemo(() => {
    let filtered = feedbacks;
    if (selectedAuthor) {
      filtered = filtered.filter(f => f.prAuthorUsername === selectedAuthor);
    }
    return filtered;
  }, [feedbacks, selectedAuthor]);

  const groupByRepo = (feedbacksList) => {
    const grouped = feedbacksList.reduce((acc, fb) => {
      (acc[fb.repoFullName] = acc[fb.repoFullName] || []).push(fb);
      return acc;
    }, {});

    Object.keys(grouped).forEach(repo => {
      grouped[repo].sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : a.id;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : b.id;
        return bTime - aTime;
      });
    });

    return Object.fromEntries(
        Object.entries(grouped).sort(([, a], [, b]) => {
          const aTime = a[0]?.createdAt ? new Date(a[0].createdAt).getTime() : a[0]?.id;
          const bTime = b[0]?.createdAt ? new Date(b[0].createdAt).getTime() : b[0]?.id;
          return bTime - aTime;
        })
    );
  };

  const toggleCollapse = (feedbackId) => {
    setCollapsedFeedbacks(prev => ({
      ...prev,
      [feedbackId]: !(prev[feedbackId] ?? true),
    }));
  };

  const handleAddCustomAspect = async () => {
    const aspectToAdd = newAspect.trim();

    if (!aspectToAdd) return;

    if (allReviewAspects.includes(aspectToAdd)) {
      setAspectWarningPopup({
        visible: true,
        message: 'Acest aspect există deja!'
      });
      setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
      return;
    }

    const updatedAllAspects = [...allReviewAspects, aspectToAdd];
    setAllReviewAspects(updatedAllAspects);

    const updatedSelected = [...selectedAspects, aspectToAdd];
    setSelectedAspects(updatedSelected);

    setNewAspect('');

    try {
      await updateUserReviewAspects(user.username, updatedSelected);
    } catch {
      setError('Eroare la salvarea aspectului.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleRemoveCustomAspect = async (aspectToRemove) => {
    const defaultAspects = [
      'Summary', 'Syntax & Style', 'Correctness & Logic', 'Potential Bugs',
      'Security Considerations', 'Performance & Scalability',
      'Maintainability & Readability', 'Documentation & Comments',
      'Best Practices & Design Principles', 'Recommendations'
    ];

    if (defaultAspects.includes(aspectToRemove)) return;

    const updatedAllAspects = allReviewAspects.filter(a => a !== aspectToRemove);
    setAllReviewAspects(updatedAllAspects);

    const updatedSelected = selectedAspects.filter(a => a !== aspectToRemove);

    if (updatedSelected.length === 0) {
      setAspectWarningPopup({
        visible: true,
        message: 'Trebuie să păstrezi cel puțin un aspect!'
      });
      setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
      return;
    }

    setSelectedAspects(updatedSelected);

    try {
      await updateUserReviewAspects(user.username, updatedSelected);
    } catch {
      setError('Eroare la salvarea aspectelor.');
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleAspectChange = async (aspect) => {
    let updatedAspects;
    if (selectedAspects.includes(aspect)) {
      updatedAspects = selectedAspects.filter(a => a !== aspect);
      if (updatedAspects.length === 0) {
        setAspectWarningPopup({ visible: true, message: 'Trebuie să păstrezi cel puțin un aspect!' });
        setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
        return;
      }
    } else {
      updatedAspects = [...selectedAspects, aspect];
    }
    updatedAspects = updatedAspects.sort((a, b) =>
        allReviewAspects.indexOf(a) - allReviewAspects.indexOf(b)
    );
    setSelectedAspects(updatedAspects);
    try {
      await updateUserReviewAspects(user.username, updatedAspects);
    } catch {
      setError('Eroare la salvarea aspectelor.');
      setTimeout(() => setError(null), 3000);
    }
  };



  const handleCopyToken = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      setError('Nu s-a putut copia token-ul.');
    }
  };



  const handleSearchId = (e) => {
    const value = e.target.value.replace(/[^0-9]/g, '');
    setSearchId(value);

    if (!value) {
      setFeedbacks(allFeedbacks);
      return;
    }

    const searchNum = parseInt(value, 10);
    if (isNaN(searchNum)) {
      setFeedbacks(allFeedbacks);
      return;
    }

    const filtered = allFeedbacks.filter(fb =>
        fb.prId === searchNum &&
        (selectedRepo === 'all' || fb.repoFullName === selectedRepo)
    );
    setFeedbacks(filtered);
  };


  useEffect(() => {
    if (didFetchRef.current) return;
    didFetchRef.current = true;

    async function load() {
      try {
        const u = await getUserInfo();
        setUser(u);

        if (!u?.username) {
          setError("Nu s-a putut identifica username-ul tău.");
          return;
        }

        const fbs = await getMyFeedbacks();
        const uniqueFbs = Array.from(new Map(fbs.map(f => [f.id, f])).values());
        setAllFeedbacks(uniqueFbs);
        setFeedbacks(uniqueFbs);
        setCollapsedFeedbacks(
            uniqueFbs.reduce((acc, fb) => {
              acc[fb.id] = true;
              return acc;
            }, {})
        );

        const reposResult = await getMyRepositories();
        setRepos(['all', ...reposResult]);

        try {
          const aspects = await getUserReviewAspects(u.username);

          const defaultAspects = [
            'Summary', 'Syntax & Style', 'Correctness & Logic', 'Potential Bugs',
            'Security Considerations', 'Performance & Scalability',
            'Maintainability & Readability', 'Documentation & Comments',
            'Best Practices & Design Principles', 'Recommendations'
          ];

          const customAspects = aspects.filter(a => !defaultAspects.includes(a));

          if (customAspects.length > 0) {
            setAllReviewAspects([...defaultAspects, ...customAspects]);
          }

          setSelectedAspects(aspects.length ? aspects : defaultAspects.slice(0, 4));
        } catch {
          const defaultAspects = [
            'Summary', 'Syntax & Style', 'Correctness & Logic', 'Potential Bugs',
            'Security Considerations', 'Performance & Scalability',
            'Maintainability & Readability', 'Documentation & Comments',
            'Best Practices & Design Principles', 'Recommendations'
          ];
          setSelectedAspects(defaultAspects.slice(0, 4));
        }

        try {
          const response = await fetch(
              `${process.env.REACT_APP_BACKEND_URL}/api/user/webhook-token`,
              { credentials: 'include', headers: { 'Content-Type': 'application/json' } }
          );

          if (response.status === 200) {
            const result = await response.json();
            setToken(result.token);
            setWebhookEnabled(true);
          } else if (response.status === 204) {
            setWebhookEnabled(false);
            setToken(null);
          }
        } catch {
          setWebhookEnabled(false);
          setToken(null);
        }
      } catch (e) {
        setError(e.message || 'Eroare la încărcarea paginii.');
      } finally {
        setLoading(false);
      }
    }
    load();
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

  useEffect(() => {
    if (chatMessages.length > 0) {
      localStorage.setItem('chatMessages', JSON.stringify(chatMessages));
    }
  }, [chatMessages]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
        setThemeOptionsOpen(false);
      }
      if (aspectsDropdownRef.current && !aspectsDropdownRef.current.contains(event.target)) {
        setAspectsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);


  useEffect(() => {
    let filtered = allFeedbacks;

    if (selectedRepo !== 'all') {
      filtered = filtered.filter(fb => fb.repoFullName === selectedRepo);
    }

    if (selectedAuthor) {
      filtered = filtered.filter(fb => fb.prAuthorUsername === selectedAuthor);
    }

    if (searchId) {
      const searchNum = parseInt(searchId, 10);
      if (!isNaN(searchNum)) {
        filtered = filtered.filter(fb => fb.prId === searchNum);
      }
    }

    setFeedbacks(filtered);
  }, [allFeedbacks, selectedRepo, selectedAuthor, searchId]);

  // ============================================================================
  // WebSocket
  // ============================================================================

  useEffect(() => {
    if (!user || error || loading || !webhookEnabled) return;

    const socket = new SockJS(`${process.env.REACT_APP_BACKEND_URL}/ws-feedback`);
    const client = new Client({
      webSocketFactory: () => socket,
      reconnectDelay: 5000,
      debug: () => {}
    });

    client.onConnect = () => {
      client.subscribe(`/topic/feedback/${user.username}`, async (msg) => {
        const body = JSON.parse(msg.body);
        if (body.stage && body.status !== 'done') {
          setStage(body.stage);
          setDone(false);
          setPopup({ visible: true, stage: body.stage, prId: null });
        } else if (body.status === 'done') {
          setStage('Done');
          setDone(true);
          setPopup({ visible: true, stage: 'Done', prId: body.prId });

          try {
            const fbs = await getMyFeedbacks();
            const uniqueFbs = Array.from(new Map(fbs.map(f => [f.id, f])).values());
            setAllFeedbacks(uniqueFbs);
            setCollapsedFeedbacks(
                uniqueFbs.reduce((acc, f) => {
                  acc[f.id] = true;
                  return acc;
                }, {})
            );
          } catch (fbErr) {
            console.error('Failed to refresh feedbacks:', fbErr);
          }

          setTimeout(() => {
            setPopup({ visible: false, stage: null, prId: null });
            setStage(null);
            setDone(false);
          }, 2000);
        }
      });
    };

    client.activate();
    return () => client.deactivate();
  }, [user, error, loading, webhookEnabled]);


  useEffect(() => {
    Object.keys(feedbackRefs.current).forEach(id => {
      const el = feedbackRefs.current[id];
      if (el) {
        const isCollapsed = collapsedFeedbacks[id] ?? true;
        el.style.maxHeight = isCollapsed ? '0px' : `${el.scrollHeight}px`;
      }
    });
  }, [collapsedFeedbacks, feedbacks]);


  const handleWebhookToggle = async (checked) => {
    try {
      if (checked) {
        const t = await enableWebhookToken();
        setToken(t.token || t);
        setWebhookEnabled(true);
      } else {
        await disableWebhookToken();
        setToken(null);
        setWebhookEnabled(false);
        setStage(null);
        setDone(false);
        setPopup({ visible: false, stage: null, prId: null });
      }
    } catch (e) {
      setError(`Failed to ${checked ? 'enable' : 'disable'} webhook.`);
      setWebhookEnabled(!checked);
    }
  };

  const handleSend = async () => {
    const text = chatInput.trim();
    if (!text || !user?.aiModel) return;
    setChatMessages(prev => [...prev, { sender: 'user', text }]);
    setChatInput('');
    setIsTyping(true);
    const history = chatMessages.map(m => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text
    }));

    try {
      const aiReply = await sendChat(user.aiModel.ai, user.aiModel.model, history);
      setChatMessages(prev => [...prev, { sender: 'ai', text: aiReply }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { sender: 'ai', text: 'Error in chat.' }]);
    } finally {
      setIsTyping(false);
    }
  };
  const handleClearChat = () => {
    setChatMessages([]);
    localStorage.removeItem('chatMessages');
  };

  const handleLogout = async () => {
    try {
      await fetch(`${process.env.REACT_APP_BACKEND_URL}/logout`, {
        method: 'POST',
        credentials: 'include'
      });
      navigate('/');
    } catch {
      setError('Failed to log out.');
    }
  };

  const handleThemeToggle = () => setThemeOptionsOpen(!themeOptionsOpen);

  const handleThemeSelect = (selectedTheme) => {
    setTheme(selectedTheme);
    setThemeOptionsOpen(false);
  };


  if (loading) {
    return (
        <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
          <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
          <span className="ml-2">Loading...</span>
        </div>
    );
  }

  if (error) {
    return (
        <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
          <div className={`bg-${theme === 'light' ? 'white/70' : 'black/70'} border border-${theme === 'light' ? 'black/10' : 'white/10'} rounded-2xl p-6 text-center`}>
            <h3 className="text-lg font-semibold mb-4">Eroare</h3>
            <p>{error}</p>
          </div>
        </div>
    );
  }

  const grouped = groupByRepo(displayedFeedbacks);

  return (
      <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>

        {/* Background */}
        {theme === 'dark' && (
            <div className="absolute inset-0 z-0 opacity-30">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
            </div>
        )}


        {/* Popups */}
        {popup.visible && (
            <div
                className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 bg-${theme === 'light' ? 'white/90' : 'black/90'} border border-${theme === 'light' ? 'black/10' : 'white/10'} rounded-lg shadow-xl p-4 z-[9999] animate-fade-in`}
            >
              <div className="flex items-center justify-center gap-3">
                {popup.stage !== 'Done' ? (
                    <>
                      <Spinner animation="border" className={`mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'}`} />
                      <span>{popup.stage}</span>
                    </>
                ) : (
                    <>
                      <FaCheckCircle size={20} className={`mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'}`} />
                      <span>Done</span>
                    </>
                )}
              </div>
            </div>
        )}

        {aspectWarningPopup.visible && (
            <div
                className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 bg-${theme === 'light' ? 'white/90' : 'black/90'} border border-${theme === 'light' ? 'red-300' : 'red-700'} rounded-lg shadow-xl p-4 z-[9999] animate-fade-in text-center`}
            >
              {aspectWarningPopup.message}
            </div>
        )}

        {/* Navbar */}
        <nav className={`relative z-50 px-6 py-4 flex justify-between items-center backdrop-blur-lg border-b ${theme === 'light' ? 'bg-white/90 border-gray-200' : 'bg-black/90 border-gray-800'}`}>
          <Link to="/" className={`text-2xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'} tracking-wider hover:scale-105 transition no-underline`}>
            Code Review Hub
          </Link>

          <div className="relative" ref={dropdownRef}>
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setDropdownOpen(!dropdownOpen)}>
              {user?.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="w-10 h-10 rounded-full object-cover" />
              ) : (
                  <div className={`w-10 h-10 ${theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-lg font-bold`}>
                    {user?.name?.[0] || '?'}
                  </div>
              )}
              <FaCaretDown className={theme === 'light' ? 'text-black' : 'text-white'} />
            </div>

            {dropdownOpen && (
                <div className={`absolute right-0 mt-2 w-48 ${theme === 'light' ? 'bg-white/90' : 'bg-black/80'} border border-${theme === 'light' ? 'black/10' : 'white/10'} rounded-lg shadow-lg z-50`}>
                  <button
                      onClick={handleThemeToggle}
                      className={`w-full text-left px-4 py-2 ${theme === 'light' ? 'text-black hover:bg-blue-100' : 'text-white hover:bg-purple-600'}`}
                  >
                    Theme
                  </button>
                  {themeOptionsOpen && (
                      <div className="pl-4 py-2">
                        <label className="flex items-center cursor-pointer">
                          <input type="radio" name="theme" checked={theme === 'light'} onChange={() => handleThemeSelect('light')} className="mr-2" />
                          <FaSun className="mr-2 text-yellow-400" />
                          Light
                        </label>
                        <label className="flex items-center mt-2 cursor-pointer">
                          <input type="radio" name="theme" checked={theme === 'dark'} onChange={() => handleThemeSelect('dark')} className="mr-2" />
                          <FaMoon className="mr-2 text-gray-300" />
                          Dark
                        </label>
                      </div>
                  )}
                  <button
                      onClick={() => { handleLogout(); setDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 ${theme === 'light' ? 'text-black hover:bg-blue-100' : 'text-white hover:bg-purple-600'} rounded-b-lg`}
                  >
                    Logout
                  </button>
                </div>
            )}
          </div>
        </nav>

        <main className={`relative z-40 px-6 py-6 flex-grow`}>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Sidebar */}
            <div className="lg:col-span-1 flex flex-col gap-6">
              {/* User Info */}
              <div className={`relative rounded-2xl border border-${theme === 'light' ? 'black/10' : 'white/10'} ${theme === 'light' ? 'bg-white/80' : 'bg-transparent from-purple-900/60 via-indigo-900/60 to-blue-900/60'} backdrop-blur-md shadow-xl p-6 text-center`}>
                {user?.avatar ? (
                    <img src={user.avatar} alt="Avatar" className="w-24 h-24 rounded-full object-cover mx-auto ring-4 ring-blue-500/40" />
                ) : (
                    <div className={`w-24 h-24 rounded-full ${theme === 'light' ? 'bg-blue-600/80' : 'bg-purple-600/80'} flex items-center justify-center mx-auto text-3xl font-bold shadow-md ring-4 ring-${theme === 'light' ? 'blue-500/40' : 'purple-500/40'}`}>
                      {user?.name?.[0] || '?'}
                    </div>
                )}
                <h3 className="mt-4 text-2xl font-bold tracking-wide">
                  Hello, {user?.name || 'User'}!
                </h3>
                <p className={`text-${theme === 'light' ? 'black/70' : 'white/70'} text-sm`}>{user?.email}</p>
              </div>

              {/* AI Model */}
              <div className={`relative rounded-2xl border border-${theme === 'light' ? 'black/10' : 'white/10'} ${theme === 'light' ? 'bg-white/80' : 'bg-transparent from-purple-900/60 via-indigo-900/60 to-blue-900/60'} backdrop-blur-md shadow-xl p-6 flex flex-col`}>
                <h4 className={`text-lg font-semibold mb-4 text-${theme === 'light' ? 'black' : 'white'} text-center`}>
                  Choose Your AI Model
                </h4>
                <select
                    value={user?.aiModel?.model || ""}
                    onChange={(e) => {
                      const selected = aiModels.find(m => m.model === e.target.value);
                      if (selected) {
                        fetch(`${process.env.REACT_APP_BACKEND_URL}/api/user/ai?ai=${encodeURIComponent(selected.ai)}&model=${encodeURIComponent(selected.model)}`, {
                          method: 'POST',
                          credentials: 'include'
                        }).then(() => getUserInfo().then(setUser));
                      }
                    }}
                    className={`w-full px-4 py-2.5 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} focus:outline-none focus:ring-2 focus:ring-purple-500`}
                >
                  <option value="" disabled>Select AI Model</option>
                  {aiModels.map(m => (
                      <option key={m.model} value={m.model}>
                        {m.label} ({m.ai})
                      </option>
                  ))}
                </select>
              </div>

              {/* Aspects */}
              <div className={`relative rounded-2xl border border-${theme === 'light' ? 'black/10' : 'white/10'} 
  ${theme === 'light' ? 'bg-white/80' : 'bg-transparent from-purple-900/60 via-indigo-900/60 to-blue-900/60'} 
  backdrop-blur-md shadow-xl p-6 flex flex-col`}>

                <h4 className={`text-lg font-semibold mb-4 text-${theme === 'light' ? 'black' : 'white'} text-center`}>
                  Review Aspects
                </h4>

                <div className="mb-4">
                  <div className="flex gap-2">
                    <input
                        type="text"
                        placeholder="Add custom aspect..."
                        value={newAspect}
                        onChange={(e) => setNewAspect(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newAspect.trim()) {
                            handleAddCustomAspect();
                          }
                        }}
                        className={`flex-1 px-3 py-2 rounded-lg border text-sm ${
                            theme === 'light'
                                ? 'bg-white border-gray-300 text-black focus:border-blue-500'
                                : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500'
                        } focus:outline-none focus:ring-2 ${
                            theme === 'light' ? 'focus:ring-blue-500/20' : 'focus:ring-purple-500/20'
                        }`}
                    />
                    <button
                        onClick={handleAddCustomAspect}
                        disabled={!newAspect.trim()}
                        className={`px-4 py-2 rounded-lg font-medium text-sm transition ${
                            theme === 'light'
                                ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white'
                                : 'bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 text-white'
                        } disabled:cursor-not-allowed`}
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className={`max-h-64 overflow-y-auto rounded-lg border ${
                    theme === 'light' ? 'border-gray-300 bg-white' : 'border-gray-600 bg-gray-800'
                } p-3 space-y-2`}>
                  {allReviewAspects.map((aspect, index) => {
                    const isCustom = !['Summary', 'Syntax & Style', 'Correctness & Logic', 'Potential Bugs',
                      'Security Considerations', 'Performance & Scalability',
                      'Maintainability & Readability', 'Documentation & Comments',
                      'Best Practices & Design Principles', 'Recommendations'].includes(aspect);

                    return (
                        <div
                            key={aspect}
                            className={`flex items-center justify-between py-2.5 px-3 rounded transition ${
                                theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-gray-700'
                            }`}
                        >
                          <label className="flex items-center cursor-pointer flex-1">
                            <input
                                type="checkbox"
                                checked={selectedAspects.includes(aspect)}
                                onChange={async () => {
                                  let updatedAspects;
                                  if (selectedAspects.includes(aspect)) {
                                    updatedAspects = selectedAspects.filter(a => a !== aspect);
                                    if (updatedAspects.length === 0) {
                                      setAspectWarningPopup({ visible: true, message: 'Trebuie să păstrezi cel puțin un aspect!' });
                                      setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
                                      return;
                                    }
                                  } else {
                                    updatedAspects = [...selectedAspects, aspect];
                                  }

                                  setSelectedAspects(updatedAspects);

                                  try {
                                    await updateUserReviewAspects(user.username, updatedAspects);
                                  } catch {
                                    setError('Eroare la salvarea aspectelor.');
                                    setTimeout(() => setError(null), 3000);
                                  }
                                }}
                                className="h-5 w-5 rounded border-gray-500 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <span className={`ml-3 text-sm ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'} ${isCustom ? 'italic' : ''}`}>
              {aspect} {isCustom && <span className="text-xs opacity-60">(custom)</span>}
            </span>
                          </label>

                          {isCustom && (
                              <button
                                  onClick={() => handleRemoveCustomAspect(aspect)}
                                  className={`ml-2 p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 transition ${
                                      theme === 'light' ? 'text-red-600' : 'text-red-400'
                                  }`}
                                  title="Remove custom aspect"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                          )}
                        </div>
                    );
                  })}
                </div>

                <div className={`mt-3 text-xs text-center ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  {selectedAspects.length} aspect{selectedAspects.length !== 1 ? 's' : ''} selected
                  {allReviewAspects.length > 10 && (
                      <span className="block mt-1">
        {allReviewAspects.length - 10} custom aspect{allReviewAspects.length - 10 !== 1 ? 's' : ''} added
      </span>
                  )}
                </div>

                {aspectWarningPopup.visible && (
                    <div className="mt-3 text-sm text-red-500 text-center font-medium">
                      {aspectWarningPopup.message}
                    </div>
                )}
              </div>
            </div>

            {/* Main content */}
            <div className="lg:col-span-3">

              {/* Webhook  */}
              <div className="flex flex-col lg:flex-row justify-between items-center mb-6 gap-4">
                <div className="flex items-center gap-4">
                  <h2 className="text-2xl font-bold feedback-header">Your AI Feedbacks 🧠</h2>
                </div>

                <div className="flex flex-col gap-3 items-center sm:items-end">
                  <div className="flex gap-5 items-center">
                    <Link to="/create-pr" className={`text-sm font-medium ${theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-600 hover:text-purple-500'} underline-offset-2 hover:underline`}>
                      How to use?
                    </Link>

                    <label className="flex items-center gap-3 cursor-pointer">
                      <Switch
                          onChange={handleWebhookToggle}
                          checked={webhookEnabled}
                          onColor={theme === 'light' ? '#2563eb' : '#7c3aed'}
                          offColor={theme === 'light' ? '#9ca3af' : '#4b5563'}
                          handleDiameter={20}
                          height={24}
                          width={48}
                      />
                      <span className={`text-sm font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                Webhook {webhookEnabled ? 'Enabled' : 'Disabled'}
              </span>
                    </label>
                  </div>

                  <div className={`bg-${theme === 'light' ? 'white/60' : 'black/60'} border border-${theme === 'light' ? 'black/10' : 'white/10'} rounded px-4 py-2 text-sm relative backdrop-blur-sm`}>
                    {webhookEnabled && token ? (
                        <span className="flex items-center gap-2 flex-wrap">
                Active Token:{' '}
                          <code
                              className={`bg-${theme === 'light' ? 'black/20' : 'black/80'} px-2 py-1 rounded cursor-pointer hover:bg-${theme === 'light' ? 'black/30' : 'black/70'}`}
                              onClick={handleCopyToken}
                              title="Click to copy"
                          >
                  {token}
                </code>
                          {isCopied && (
                              <span className={`text-xs ${theme === 'light' ? 'text-blue-600' : 'text-purple-600'} absolute -bottom-6 left-1/2 -translate-x-1/2`}>
                    Copied!
                  </span>
                          )}
              </span>
                    ) : (
                        <span>Your webhook is disabled</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Filters: Repo + Author + Search */}
              <div className="flex flex-col lg:flex-row justify-between items-center mb-8 gap-4 flex-wrap">
                <div className="flex items-center gap-4 flex-wrap">
                  {/* Repository Dropdown */}
                  <div className="w-64">
                    <DropdownButton
                        id="repo-dropdown"
                        title={selectedRepo === 'all' ? 'All Repositories' : `Repo: ${selectedRepo}`}
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(repo) => {
                          if (repo === selectedRepo) {
                            setSelectedRepo('all');
                          } else {
                            setSelectedRepo(repo);
                          }
                        }}
                    >
                      {repos.map(repo => (
                          <Dropdown.Item
                              key={repo}
                              eventKey={repo}
                              active={selectedRepo === repo}
                          >
                            {repo === 'all' ? 'All Repositories' : repo}
                          </Dropdown.Item>
                      ))}
                    </DropdownButton>
                  </div>

                  {/* Author Dropdown */}
                  <div className="w-64">
                    <DropdownButton
                        id="author-dropdown"
                        title={selectedAuthor ? `Author: ${selectedAuthor}` : 'All Authors'}
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(author) => {
                          if (author === '' || author === selectedAuthor) {
                            setSelectedAuthor(null);
                          } else {
                            setSelectedAuthor(author);
                          }
                        }}
                    >
                      <Dropdown.Item
                          eventKey=""
                          active={selectedAuthor === null}
                      >
                        All Authors
                      </Dropdown.Item>

                      {authors.map(author => (
                          <Dropdown.Item
                              key={author}
                              eventKey={author}
                              active={selectedAuthor === author}
                          >
                            {author}
                          </Dropdown.Item>
                      ))}
                    </DropdownButton>
                  </div>

                  {/* PR ID Search */}
                  <input
                      type="text"
                      placeholder="Search by PR ID"
                      value={searchId}
                      onChange={handleSearchId}
                      className={`w-40 px-3 py-2 text-sm border border-${theme === 'light' ? 'gray-300' : 'gray-600'} rounded ${theme === 'light' ? 'bg-white text-black' : 'bg-gray-800 text-white'}`}
                  />
                </div>
              </div>

              {/* Feedback list */}
              <div className="mt-6 space-y-6">
                {Object.entries(grouped).length === 0 ? (
                    <div className={`text-center text-${theme === 'light' ? 'black/60' : 'white/60'} py-12`}>
                      No feedback found.
                    </div>
                ) : (
                    Object.entries(grouped).map(([repo, items]) => (
                        <div key={repo} className="mb-8">
                          <h3 className="text-xl font-bold mb-4 text-indigo-400">{repo}</h3>
                          <div className="space-y-4">
                            {items.map(fb => (
                                <div key={fb.id} className={`bg-${theme === 'light' ? 'white/60' : 'black/60'} border border-${theme === 'light' ? 'black/10' : 'white/10'} rounded-2xl p-4`}>
                                  <div className="flex items-center justify-between">
                                    <div className="feedback-header-container flex items-center justify-between w-full">
                              <span className={`desktop-title font-semibold ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'}`}>
                                Pull Request #{fb.prId}
                              </span>

                                      <div className="mobile-title-container flex flex-col items-start">
                                <span className={`mobile-title font-semibold ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'}`}>
                                  PR #{fb.prId}
                                </span>
                                      </div>

                                      <span className={`feedback-repo text-sm ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'} ml-2 truncate`}>
                                {fb.repoFullName}
                              </span>

                                      <button
                                          onClick={() => toggleCollapse(fb.id)}
                                          className={`p-2 ${theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-600 hover:text-purple-500'}`}
                                      >
                                        {(collapsedFeedbacks[fb.id] ?? true) ? <FaChevronDown /> : <FaChevronUp />}
                                      </button>
                                    </div>
                                  </div>

                                  <div
                                      ref={el => (feedbackRefs.current[fb.id] = el)}
                                      className={`overflow-hidden transition-all duration-300 ease-in-out`}
                                      style={{ maxHeight: (collapsedFeedbacks[fb.id] ?? true) ? '0px' : `${feedbackRefs.current[fb.id]?.scrollHeight || 'auto'}px` }}
                                  >
                                    <div className={`text-sm mb-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                      Created by @{fb.prAuthorUsername} at {new Date(fb.createdAt).toLocaleString()}
                                    </div>
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                        components={{ p: ({ node, ...props }) => <p className={`text-${theme === 'light' ? 'black/90' : 'white/90'}`} {...props} /> }}
                                    >
                                      {fb.comment}
                                    </ReactMarkdown>
                                  </div>
                                </div>
                            ))}
                          </div>
                        </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </main>

        {/* Floating Chat Button */}
        <button
            className={`fixed bottom-8 right-8 z-50 w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 hover:scale-110 ${
                theme === 'light' ? 'bg-gradient-to-br from-indigo-600 to-purple-600' : 'bg-gradient-to-br from-indigo-700 to-purple-800'
            } text-white`}
            onClick={() => setChatOpen(!chatOpen)}
            title="Chat with AI Assistant"
        >
          <FaRobot size={28} />
        </button>

        {/* Chat Window */}
        {chatOpen && (
            <div className={`fixed bottom-28 right-8 z-50 w-96 h-[500px] rounded-2xl shadow-2xl flex flex-col overflow-hidden border backdrop-blur-xl ${
                theme === 'light' ? 'bg-white/95 border-gray-200' : 'bg-gray-950/95 border-gray-800'
            }`}>
              <div className={`px-6 py-4 flex justify-between items-center font-bold text-lg ${
                  theme === 'light' ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white' : 'bg-gradient-to-r from-indigo-700 to-purple-800 text-white'
              }`}>
                <span>AI Assistant</span>

                <div className="flex items-center gap-3">
                  {chatMessages.length > 0 && (
                      <button
                          onClick={handleClearChat}
                          className="text-sm hover:opacity-80 transition px-3 py-1 rounded bg-white/20 hover:bg-white/30"
                          title="Clear chat history"
                      >
                        Clear
                      </button>
                  )}

                  <button
                      onClick={() => setChatOpen(false)}
                      className="text-2xl hover:opacity-80 transition"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div className={`flex-1 p-5 overflow-y-auto space-y-4 ${
                  theme === 'light' ? 'bg-gray-50/90' : 'bg-gray-900/60'
              }`}>
                {chatMessages.length === 0 ? (
                    <div className={`text-center py-8 ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                      <FaRobot size={40} className="mx-auto mb-3 opacity-50" />
                      <p className="text-sm">Start a conversation with your AI assistant</p>
                    </div>
                ) : (
                    chatMessages.map((msg, i) => (
                        <div key={i} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div
                              className={`max-w-[80%] rounded-2xl px-5 py-3 prose prose-sm shadow-sm ${
                                  msg.sender === 'user'
                                      ? theme === 'light'
                                          ? 'bg-gradient-to-br from-indigo-50 to-indigo-100 text-gray-900'
                                          : 'bg-gradient-to-br from-indigo-700 to-indigo-800 text-white'
                                      : theme === 'light'
                                          ? 'bg-gray-200/90 text-gray-900'
                                          : 'bg-gray-800/80 text-gray-200'
                              }`}
                          >
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                          </div>
                        </div>
                    ))
                )}

                {/* Typing Indicator */}
                {isTyping && (
                    <div className="flex justify-start">
                      <div className={`max-w-[80%] rounded-2xl px-5 py-3 shadow-sm ${
                          theme === 'light' ? 'bg-gray-200/90' : 'bg-gray-800/80'
                      }`}>
                        <div className="flex items-center gap-2">
                          <div className="flex gap-1">
                            <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                            <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                            <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                          </div>
                          <span className={`text-sm italic ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                typing...
              </span>
                        </div>
                      </div>
                    </div>
                )}
              </div>

              {/* Input Area */}
              <div className={`border-t p-4 flex gap-3 ${
                  theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-950 border-gray-800'
              }`}>
                <input
                    type="text"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !isTyping && handleSend()}
                    disabled={isTyping}
                    placeholder={isTyping ? "AI is typing..." : "Type your message..."}
                    className={`flex-1 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 transition text-base ${
                        theme === 'light'
                            ? 'bg-gray-100 border border-gray-300 focus:ring-indigo-500'
                            : 'bg-gray-900 border border-gray-700 focus:ring-indigo-600'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                />
                <button
                    onClick={handleSend}
                    disabled={!chatInput.trim() || isTyping}
                    className={`px-6 rounded-xl font-medium transition text-base ${
                        theme === 'light'
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-gray-400'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-gray-600'
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {isTyping ? (
                      <span className="flex items-center gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
            <span>...</span>
          </span>
                  ) : (
                      'Send'
                  )}
                </button>
              </div>
            </div>
        )}

        {/* Footer */}
        <footer className={`relative z-10 ${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border-t border-${theme === 'light' ? 'black/10' : 'white/10'} py-8 mt-16`}>
          <div className="container mx-auto px-6 sm:px-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
            <div>
              <h5 className={`text-2xl font-bold mb-4 ${theme === 'light' ? 'text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-blue-700' : 'text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-blue-500'}`}>
                Code Review Hub
              </h5>
              <p className={`text-base ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                Empowering developers through collaboration and intelligent code review.
              </p>
            </div>

            <div className="sm:col-start-3">
              <h5 className={`text-xl font-bold mb-5 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                Connect
              </h5>
              <div className="flex justify-center gap-6">
                {['Twitter', 'GitHub', 'LinkedIn'].map((platform) => (
                    <a
                        key={platform}
                        href="#"
                        className={`${theme === 'light' ? 'text-black/70 hover:text-black' : 'text-white/70 hover:text-white'} transition-colors text-base`}
                    >
                      {platform}
                    </a>
                ))}
              </div>
            </div>
          </div>

          <div className={`text-center mt-6 text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
            © {new Date().getFullYear()} Code Review Hub. All rights reserved.
          </div>
        </footer>

        {/* Global Styles */}
        <style jsx global>{`
          @keyframes gradient-x {
            0%, 100% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
          }
          .animate-gradient-x {
            background-size: 200% 200%;
            animation: gradient-x 15s ease infinite;
          }

          @keyframes fade-in {
            0% { opacity: 0; margin-top: -10px; }
            100% { opacity: 1; margin-top: 0; }
          }
          .animate-fade-in {
            animation: fade-in 0.3s ease-out;
            will-change: opacity, margin-top;
          }

          /* Chat bounce animation */
          @keyframes bounce {
            0%, 80%, 100% { transform: translateY(0); }
            40% { transform: translateY(-8px); }
          }
          .animate-bounce {
            animation: bounce 1.4s infinite;
          }

          /* Dropdown styles – esențiale */
          .ai-dropdown .btn {
            background-color: transparent;
            border: 1px solid ${theme === 'light' ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.2)'};
            color: ${theme === 'light' ? 'black' : 'white'};
            padding: 0.5rem 1rem;
            font-size: 0.95rem;
            line-height: 1.5rem;
            height: 2.5rem;
            width: 100%;
            text-align: left;
            position: relative;
            padding-right: 2.5rem;
            border-radius: 0.5rem;
            transition: all 0.15s ease;
          }

          .ai-dropdown .btn:hover {
            background-color: ${theme === 'light' ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)'};
            border-color: ${theme === 'light' ? 'rgba(0, 0, 0, 0.3)' : 'rgba(255, 255, 255, 0.3)'};
          }

          .ai-dropdown .btn:focus {
            outline: none;
            box-shadow: 0 0 0 3px ${theme === 'light' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(147, 51, 234, 0.3)'};
            border-color: ${theme === 'light' ? '#3b82f6' : '#9333ea'};
          }

          .ai-dropdown .dropdown-menu {
            background-color: ${theme === 'light' ? 'rgba(255, 255, 255, 0.98)' : 'rgba(17, 24, 39, 0.98)'};
            border: 1px solid ${theme === 'light' ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.12)'};
            border-radius: 0.5rem;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.12);
            font-size: 0.875rem;
            overflow-y: auto;
            padding: 0.25rem 0;
            z-index: 60;
          }

          .ai-dropdown .dropdown-item {
            color: ${theme === 'light' ? '#111827' : '#f3f4f6'};
            padding: 0.45rem 1rem;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .ai-dropdown .dropdown-item:hover,
          .ai-dropdown .dropdown-item:focus {
            background-color: ${theme === 'light' ? 'rgba(59, 130, 246, 0.12)' : 'rgba(147, 51, 234, 0.18)'};
            color: ${theme === 'light' ? '#1d4ed8' : '#c084fc'};
          }

          .ai-dropdown .dropdown-item.active {
            background-color: ${theme === 'light' ? 'rgba(59, 130, 246, 0.25)' : 'rgba(147, 51, 234, 0.35)'};
            color: ${theme === 'light' ? '#1e40af' : '#d8b4fe'};
          }

          /* Scrollbar pentru aspects dropdown */
          .max-h-64::-webkit-scrollbar {
            width: 8px;
          }
          .max-h-64::-webkit-scrollbar-track {
            background: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
            border-radius: 4px;
          }
          .max-h-64::-webkit-scrollbar-thumb {
            background: ${theme === 'light' ? '#d1d5db' : '#4b5563'};
            border-radius: 4px;
          }
          .max-h-64::-webkit-scrollbar-thumb:hover {
            background: ${theme === 'light' ? '#9ca3af' : '#6b7280'};
          }

          /* Scrollbar pentru chat messages */
          .overflow-y-auto::-webkit-scrollbar {
            width: 6px;
          }
          .overflow-y-auto::-webkit-scrollbar-track {
            background: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
            border-radius: 3px;
          }
          .overflow-y-auto::-webkit-scrollbar-thumb {
            background: ${theme === 'light' ? '#d1d5db' : '#4b5563'};
            border-radius: 3px;
          }
          .overflow-y-auto::-webkit-scrollbar-thumb:hover {
            background: ${theme === 'light' ? '#9ca3af' : '#6b7280'};
          }

          /* Responsive feedback header */
          @media (min-width: 768px) {
            .feedback-header-container {
              display: flex;
              justify-content: space-between;
              align-items: center;
              width: 100%;
              position: relative;
              padding-right: 0;
            }
            .desktop-title {
              font-size: 1.25rem;
              display: inline;
            }
            .mobile-title-container {
              display: none;
            }
            .feedback-repo {
              font-size: 1rem;
              margin-left: 0;
              margin-right: 1rem;
              order: 2;
            }
            .feedback-header-container > button {
              order: 3;
              position: static;
              margin-left: 0;
            }
          }

          @media (max-width: 576px) {
            .feedback-header-container {
              display: flex;
              flex-direction: column;
              align-items: flex-start;
              width: 100%;
              position: relative;
              padding-right: 2.5rem;
            }
            .desktop-title {
              display: none !important;
            }
            .mobile-title-container {
              display: flex !important;
              flex-direction: row;
              align-items: center;
              gap: 0.5rem;
              font-size: 1.25rem;
              line-height: 1.3;
              order: 1;
              width: 100%;
              white-space: nowrap;
            }
            .feedback-repo {
              display: block;
              order: 3;
              margin-top: 0.25rem;
              font-size: 0.75rem;
              color: ${theme === 'light' ? 'gray' : 'gray'};
              width: 100%;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .feedback-header-container > button {
              position: absolute;
              top: 0;
              right: 0;
              order: 2;
              flex-shrink: 0;
              background: none;
            }
          }

          /* Smooth scroll pentru chat */
          .overflow-y-auto {
            scroll-behavior: smooth;
          }
        `}</style>
      </div>
  );
}