import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  getUserInfo,
  getMyFeedbacks,
  getAllFeedbacksMetadata,
  updateAiPreference, logoutUser,
} from '../api/user';
import { sendChat } from '../api/chat';
import { Link, useNavigate } from 'react-router-dom';
import {FaRobot, FaCaretDown, FaSun, FaMoon, FaCheckCircle, FaChevronDown, FaChevronUp, FaCog, FaChevronLeft, FaChevronRight} from 'react-icons/fa';
import { DropdownButton, Dropdown, Spinner } from 'react-bootstrap';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Settings, LogOut, SunMoon } from "lucide-react";
import {AI_MODELS} from "../constants/StringConstants";


export default function UserPage() {
  const [user, setUser] = useState(null);
  const [feedbacks, setFeedbacks] = useState([]);
  const [allFeedbacks, setAllFeedbacks] = useState([]);
  const [allRepositories, setAllRepositories] = useState([]);
  const [allAuthors, setAllAuthors] = useState([]);
  const [selectedRepo, setSelectedRepo] = useState('all');
  const [selectedAuthor, setSelectedAuthor] = useState(null);
  const [selectedType, setSelectedType] = useState('all'); // 'all' | 'pr' | 'push'
  const [searchId, setSearchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState(() => {
    try {
      const saved = localStorage.getItem('chatMessages');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Failed to load chat messages:', e);
      return [];
    }
  });
  const [chatInput, setChatInput] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [themeOptionsOpen, setThemeOptionsOpen] = useState(false);
  const [popup, setPopup] = useState({ visible: false, stage: null, prId: null });
  const [collapsedFeedbacks, setCollapsedFeedbacks] = useState({});
  const [isTyping, setIsTyping] = useState(false);
  const [chatSettingsOpen, setChatSettingsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  const feedbackRefs = useRef({});
  const dropdownRef = useRef(null);
  const searchTimeoutRef = useRef(null);
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const didFetchRef = useRef(false);

  const aiModels = AI_MODELS;

  const currentRepoAuthors = useMemo(() => {
    if (selectedRepo === 'all') return allAuthors;

    // Filter from ALL feedbacks, not just current page
    const repoFeedbacks = allFeedbacks.filter(f => f.repository?.fullName === selectedRepo);
    const unique = new Set(repoFeedbacks.map(f => f.prAuthorUsername).filter(Boolean));
    return Array.from(unique).sort();
  }, [allFeedbacks, selectedRepo, allAuthors]);

  const displayedFeedbacks = useMemo(() => {
    let filtered = feedbacks;

    // Filtru repository
    if (selectedRepo !== 'all') {
      filtered = filtered.filter(f => f.repository?.fullName === selectedRepo);
    }

    // Filtru autor
    if (selectedAuthor) {
      filtered = filtered.filter(f => f.prAuthorUsername === selectedAuthor);
    }

    // Filtru tip: PR sau Push
    if (selectedType === 'pr') {
      filtered = filtered.filter(f => f.prId != null);
    } else if (selectedType === 'push') {
      filtered = filtered.filter(f => f.prId == null);
    }

    // Filtru PR ID
    if (searchId) {
      const searchNum = parseInt(searchId, 10);
      if (!isNaN(searchNum)) {
        filtered = filtered.filter(fb => fb.prId === searchNum);
      }
    }

    return filtered;
  }, [feedbacks, selectedRepo, selectedAuthor, selectedType, searchId]);

  const grouped = useMemo(() => {
    if (selectedRepo !== 'all') {
      return { [selectedRepo]: displayedFeedbacks };
    }

    const groupedData = displayedFeedbacks.reduce((acc, fb) => {
      const repoKey = fb.repository?.fullName || 'Repository necunoscut';
      (acc[repoKey] = acc[repoKey] || []).push(fb);
      return acc;
    }, {});

    Object.keys(groupedData).forEach(repo => {
      groupedData[repo].sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : a.id;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : b.id;
        return bTime - aTime;
      });
    });

    return Object.fromEntries(
        Object.entries(groupedData).sort(([, a], [, b]) => {
          const aTime = a[0]?.createdAt ? new Date(a[0].createdAt).getTime() : a[0]?.id;
          const bTime = b[0]?.createdAt ? new Date(b[0].createdAt).getTime() : b[0]?.id;
          return bTime - aTime;
        })
    );
  }, [displayedFeedbacks, selectedRepo]);

  const toggleCollapse = (feedbackId) => {
    setCollapsedFeedbacks(prev => ({
      ...prev,
      [feedbackId]: !(prev[feedbackId] ?? true),
    }));
  };

  const handleSearchId = (e) => {
    const value = e.target.value.replace(/[^0-9]/g, '');
    setSearchId(value);

    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Show searching indicator
    setIsSearching(true);

    // Debounce search - wait 500ms after user stops typing
    searchTimeoutRef.current = setTimeout(async () => {
      // If search is empty or valid, reload feedbacks
      if (value === '' || !isNaN(parseInt(value, 10))) {
        try {
          const response = await getMyFeedbacks(0, pageSize);

          if (!response || !response.feedbacks || !Array.isArray(response.feedbacks)) {
            console.error('Invalid feedbacks data received:', response);
            setIsSearching(false);
            return;
          }

          const uniqueFbs = Array.from(new Map(response.feedbacks.map(f => [f.id, f])).values());
          setFeedbacks(uniqueFbs);
          // Don't modify allFeedbacks - it should contain ALL feedbacks for filtering
          setCurrentPage(response.currentPage);
          setTotalPages(response.totalPages);
          setTotalElements(response.totalElements);
          setHasNext(response.hasNext);
          setHasPrevious(response.hasPrevious);

          setCollapsedFeedbacks(
              uniqueFbs.reduce((acc, fb) => {
                acc[fb.id] = true;
                return acc;
              }, {})
          );
        } catch (err) {
          console.error('Failed to search feedbacks:', err);
        } finally {
          setIsSearching(false);
        }
      } else {
        setIsSearching(false);
      }
    }, 500);
  };

  const availableRepos = useMemo(() => {
    return ['all', ...allRepositories];
  }, [allRepositories]);

  const loadMetadata = useCallback(async () => {
    try {
      const metadata = await getAllFeedbacksMetadata();

      if (metadata && metadata.repositories && metadata.authors) {
        setAllRepositories(metadata.repositories);
        setAllAuthors(metadata.authors);
      }
    } catch (err) {
      console.error('Failed to load metadata:', err);
    }
  }, []);

  const loadFeedbacks = useCallback(async (page = 0) => {
    try {
      const response = await getMyFeedbacks(page, pageSize);

      if (!response || !response.feedbacks || !Array.isArray(response.feedbacks)) {
        console.error('Invalid feedbacks data received:', response);
        setFeedbacks([]);
        return;
      }

      const uniqueFbs = Array.from(new Map(response.feedbacks.map(f => [f.id, f])).values());
      setFeedbacks(uniqueFbs);

      setCurrentPage(response.currentPage);
      setTotalPages(response.totalPages);
      setTotalElements(response.totalElements);
      setHasNext(response.hasNext);
      setHasPrevious(response.hasPrevious);

      setCollapsedFeedbacks(
          uniqueFbs.reduce((acc, fb) => {
            acc[fb.id] = true;
            return acc;
          }, {})
      );
    } catch (err) {
      console.error('Failed to load feedbacks:', err);
      setFeedbacks([]);
    }
  }, [pageSize]);


  const handleNextPage = () => {
    if (hasNext) {
      loadFeedbacks(currentPage + 1);
    }
  };

  const handlePreviousPage = () => {
    if (hasPrevious) {
      loadFeedbacks(currentPage - 1);
    }
  };

  const handlePageSizeChange = async (newSize) => {
    setPageSize(newSize);
    setCurrentPage(0);

    try {
      const response = await getMyFeedbacks(0, newSize);

      if (!response || !response.feedbacks || !Array.isArray(response.feedbacks)) {
        console.error('Invalid feedbacks data received:', response);
        setFeedbacks([]);
        return;
      }

      const uniqueFbs = Array.from(new Map(response.feedbacks.map(f => [f.id, f])).values());
      setFeedbacks(uniqueFbs);

      setCurrentPage(response.currentPage);
      setTotalPages(response.totalPages);
      setTotalElements(response.totalElements);
      setHasNext(response.hasNext);
      setHasPrevious(response.hasPrevious);

      setCollapsedFeedbacks(
          uniqueFbs.reduce((acc, fb) => {
            acc[fb.id] = true;
            return acc;
          }, {})
      );
    } catch (err) {
      console.error('Failed to change page size:', err);
    }
  };

  useEffect(() => {
    const currentIds = new Set(feedbacks.map(f => f.id));
    Object.keys(feedbackRefs.current).forEach(id => {
      if (!currentIds.has(Number(id))) {
        delete feedbackRefs.current[id];
      }
    });
  }, [feedbacks]);

  useEffect(() => {
    if (didFetchRef.current) return;
    didFetchRef.current = true;

    async function load() {
      try {
        const u = await getUserInfo();
        setUser(u);
        if (!u) {
          navigate('/login', { replace: true });
          return;
        }
        if (!u?.username) {
          setError("Could not identify your username.");
          return;
        }

        // Load metadata for filters (all repos and authors)
        await loadMetadata();

        // Load first page of feedbacks
        const response = await getMyFeedbacks(0, pageSize);

        if (!response || !response.feedbacks || !Array.isArray(response.feedbacks)) {
          console.error('Invalid feedbacks data received:', response);
          setFeedbacks([]);
          setAllFeedbacks([]);
          return;
        }

        const uniqueFbs = Array.from(new Map(response.feedbacks.map(f => [f.id, f])).values());
        setFeedbacks(uniqueFbs);

        // Also load ALL feedbacks (without pagination) for filtering purposes
        // This is needed to show correct authors per repository
        const allFeedbacksResponse = await getMyFeedbacks(0, 10000); // Large number to get all
        if (allFeedbacksResponse && allFeedbacksResponse.feedbacks) {
          setAllFeedbacks(allFeedbacksResponse.feedbacks);
        } else {
          setAllFeedbacks(uniqueFbs);
        }

        setCurrentPage(response.currentPage);
        setTotalPages(response.totalPages);
        setTotalElements(response.totalElements);
        setHasNext(response.hasNext);
        setHasPrevious(response.hasPrevious);

        setCollapsedFeedbacks(
            uniqueFbs.reduce((acc, fb) => {
              acc[fb.id] = true;
              return acc;
            }, {})
        );
      } catch (e) {
        console.error('Error loading page:', e);
        setFeedbacks([]);
        setAllFeedbacks([]);
        setCollapsedFeedbacks({});
        navigate('/login', { replace: true });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [navigate, pageSize, loadMetadata]);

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
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      // Cleanup search timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!user || error || loading) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(`${process.env.REACT_APP_BACKEND_URL}/ws-feedback`, null, {
        transports: ['websocket', 'xhr-streaming', 'xhr-polling']
      }),
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      debug: (str) => {
        if (str.includes('ERROR') || str.includes('Exception')) {
          console.error('[STOMP error]', str);
        }
      }
    });

    client.onConnect = () => {
      console.log("WebSocket CONNECTED – subscribed to /topic/feedback/" + user.username);

      client.subscribe(`/topic/feedback/${user.username}`, async (msg) => {
        try {
          const body = JSON.parse(msg.body);

          if (body.stage && body.status !== "Done") {
            setPopup({ visible: true, stage: body.stage, prId: null });
          } else if (body.status === "Done") {
            // Reload metadata for filters
            await loadMetadata();

            // Reload with current pagination settings
            try {
              const response = await getMyFeedbacks(currentPage, pageSize);

              if (!response || !response.feedbacks || !Array.isArray(response.feedbacks)) {
                console.error('Invalid feedbacks data received:', response);
                return;
              }

              const uniqueFbs = Array.from(new Map(response.feedbacks.map(f => [f.id, f])).values());
              setFeedbacks(uniqueFbs);

              // Reload all feedbacks for filtering
              const allFeedbacksResponse = await getMyFeedbacks(0, 10000);
              if (allFeedbacksResponse && allFeedbacksResponse.feedbacks) {
                setAllFeedbacks(allFeedbacksResponse.feedbacks);
              }

              setCurrentPage(response.currentPage);
              setTotalPages(response.totalPages);
              setTotalElements(response.totalElements);
              setHasNext(response.hasNext);
              setHasPrevious(response.hasPrevious);

              setCollapsedFeedbacks(
                  uniqueFbs.reduce((acc, fb) => {
                    acc[fb.id] = true;
                    return acc;
                  }, {})
              );

              setSelectedAuthor(null);
              setSearchId('');
            } catch (err) {
              console.error('Failed to reload feedbacks:', err);
            }

            setPopup({ visible: true, stage: "Done", prId: body.prId || null });

            setTimeout(() => {
              setPopup({ visible: false, stage: null, prId: null });
            }, 2200);
          }
        } catch (err) {
          console.error("WebSocket message error:", err);
        }
      });
    };

    client.onStompError = (frame) => {
      console.error("STOMP Error:", frame.headers?.message || 'Unknown error');
      setError("WebSocket connection error. Please refresh the page.");
    };

    client.activate();

    return () => {
      client.deactivate();
      console.log("WebSocket disconnected");
    };
  }, [user, error, loading, currentPage, pageSize, loadMetadata]);

  useEffect(() => {
    Object.keys(feedbackRefs.current).forEach(id => {
      const el = feedbackRefs.current[id];
      if (el) {
        const isCollapsed = collapsedFeedbacks[id] ?? true;
        el.style.maxHeight = isCollapsed ? '0px' : `${el.scrollHeight}px`;
      }
    });
  }, [collapsedFeedbacks, feedbacks]);

  const handleAiModelChange = async (e) => {
    const selectedModel = e.target.value;
    if (!selectedModel) return;

    const selected = aiModels.find(m => m.model === selectedModel);
    if (!selected) return;

    try {
      await updateAiPreference(selected.ai, selected.model);
      const updatedUser = await getUserInfo();
      setUser(updatedUser);
    } catch (err) {
      console.error("Update AI failed:", err);
      setError(
          err.message?.includes("JSON")
              ? "Backend returned unexpected format (text instead of JSON)"
              : "Could not update AI model"
      );
    }
  };

  const handleSend = async () => {
    const text = chatInput.trim();

    if (!text) {
      return;
    }

    if (!user?.preferredAiModel) {
      console.warn("No preferred AI model selected");
      setChatMessages(prev => [...prev, { sender: 'ai', text: 'Please select an AI model in settings.' }]);
      return;
    }

    setChatMessages(prev => [...prev, { sender: 'user', text }]);
    setChatInput('');
    setIsTyping(true);

    const cleanHistory = chatMessages
        .filter(m => m?.text && typeof m.text === 'string' && m.text.trim().length > 0)
        .map(m => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.text.trim()
        }));

    cleanHistory.push({ role: 'user', content: text });

    try {
      const aiReply = await sendChat(
          user.preferredAiModel.ai,
          user.preferredAiModel.model,
          cleanHistory
      );
      setChatMessages(prev => [...prev, { sender: 'ai', text: aiReply }]);
    } catch (err) {
      console.error("Chat error:", err);
      let errorMsg = 'Error communicating with AI. Please try again.';
      if (err.message.includes('400') && err.message.includes('non-empty content')) {
        errorMsg = 'Error: empty message detected in conversation. Please try again.';
      }
      setChatMessages(prev => [...prev, { sender: 'ai', text: errorMsg }]);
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
      await logoutUser();
      navigate('/');
    } catch (err) {
      console.error('Logout error:', err);
      setError('Failed to log out. Please try again.');
    }
  };

  const handleThemeToggle = () => setThemeOptionsOpen(!themeOptionsOpen);

  const handleThemeSelect = (selectedTheme) => {
    setTheme(selectedTheme);
    setThemeOptionsOpen(false);
  };

  const isPush = (fb) => fb.prId == null;

  const shortHash = (hash) => (hash ? hash.substring(0, 7) : 'unknown');

  if (loading) {
    return (
        <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
          <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
          <span className="ml-2">Loading User Page...</span>
        </div>
    );
  }

  if (error) {
    return (
        <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
          <div className={`${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6 text-center`}>
            <h3 className="text-lg font-semibold mb-4">Error</h3>
            <p>{error}</p>
          </div>
        </div>
    );
  }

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
            <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${theme === 'light' ? 'bg-white/90' : 'bg-black/90'} border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-lg shadow-xl p-4 z-[9999] animate-fade-in`}>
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
                <div className={`absolute right-0 mt-2 w-48 ${theme === 'light' ? 'bg-white/90' : 'bg-black/80'} border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-lg shadow-lg z-50`}>
                  <button onClick={handleThemeToggle} className={`w-full flex items-center gap-2 text-left px-4 py-2 ${theme === 'light' ? 'text-black hover:bg-blue-100' : 'text-white hover:bg-purple-600'}`}>
                    <SunMoon size={16} />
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
                      onClick={() => {
                        navigate("/settings");
                        setDropdownOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 text-left px-4 py-2 ${theme === 'light' ? 'text-black hover:bg-blue-100' : 'text-white hover:bg-purple-600'}`}
                  >
                    <Settings size={16} />
                    Settings
                  </button>

                  <button
                      onClick={() => {
                        handleLogout();
                        setDropdownOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 text-left px-4 py-2 ${theme === 'light' ? 'text-black hover:bg-blue-100' : 'text-white hover:bg-purple-600'} border-t ${theme === 'light' ? 'border-gray-200' : 'border-gray-700'}`}
                  >
                    <LogOut size={16} />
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
              <div className={`relative rounded-2xl border ${theme === 'light' ? 'border-black/10 bg-white/80' : 'border-white/10 bg-transparent from-purple-900/60 via-indigo-900/60 to-blue-900/60'} backdrop-blur-md shadow-xl p-6 text-center`}>
                {user?.avatar ? (
                    <img src={user.avatar} alt="Avatar" className="w-24 h-24 rounded-full object-cover mx-auto ring-4 ring-blue-500/40" />
                ) : (
                    <div className={`w-24 h-24 rounded-full ${theme === 'light' ? 'bg-blue-600/80' : 'bg-purple-600/80'} flex items-center justify-center mx-auto text-3xl font-bold shadow-md ring-4 ${theme === 'light' ? 'ring-blue-500/40' : 'ring-purple-500/40'}`}>
                      {user?.name?.[0] || '?'}
                    </div>
                )}
                <h3 className="mt-4 text-2xl font-bold tracking-wide">
                  Hello, {user?.name || 'User'}!
                </h3>
                <p className={`${theme === 'light' ? 'text-black/70' : 'text-white/70'} text-sm`}>{user?.email}</p>
              </div>
            </div>

            {/* Main content */}
            <div className="lg:col-span-3">
              <div className="flex flex-col lg:flex-row justify-between items-center mb-6 gap-4">
                <div className="flex items-center gap-4">
                  <h2 className="text-2xl font-bold feedback-header">Your AI Feedbacks 🧠</h2>
                </div>

                <div className="flex flex-col gap-3 items-center sm:items-end">
                  <div className="flex gap-5 items-center">
                    <Link to="/create-pr" className={`text-sm font-medium ${theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-600 hover:text-purple-500'} underline-offset-2 hover:underline`}>
                      How to use?
                    </Link>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-col lg:flex-row justify-between items-center mb-8 gap-4 flex-wrap">
                <div className="flex items-center gap-4 flex-wrap">
                  {/* Repository filter */}
                  <div className="w-64">
                    <DropdownButton
                        id="repo-dropdown"
                        title={selectedRepo === 'all' ? 'All Repositories' : `Repo: ${selectedRepo}`}
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(repo) => {
                          setSelectedRepo(repo);
                          setSelectedAuthor(null);
                        }}
                    >
                      <Dropdown.Item eventKey="all" active={selectedRepo === 'all'}>
                        All Repositories
                      </Dropdown.Item>
                      {availableRepos.slice(1).map(repo => (
                          <Dropdown.Item key={repo} eventKey={repo} active={selectedRepo === repo}>
                            {repo}
                          </Dropdown.Item>
                      ))}
                    </DropdownButton>
                  </div>

                  {/* Author filter */}
                  <div className="w-64">
                    <DropdownButton
                        id="author-dropdown"
                        title={selectedAuthor ? `Author: ${selectedAuthor}` : 'All Authors'}
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(author) => setSelectedAuthor(author || null)}
                    >
                      <Dropdown.Item eventKey="" active={selectedAuthor === null}>
                        All Authors
                      </Dropdown.Item>
                      {currentRepoAuthors.map(author => (
                          <Dropdown.Item key={author} eventKey={author} active={selectedAuthor === author}>
                            {author}
                          </Dropdown.Item>
                      ))}
                    </DropdownButton>
                  </div>

                  {/* Type filter: All / PR / Push */}
                  <div className="w-48">
                    <DropdownButton
                        id="type-dropdown"
                        title={selectedType === 'all' ? 'All Types' : selectedType === 'pr' ? ' Pull Request' : ' Push'}
                        variant="outline-secondary"
                        className="ai-dropdown w-full"
                        menuVariant={theme === 'light' ? 'light' : 'dark'}
                        onSelect={(type) => setSelectedType(type)}
                    >
                      <Dropdown.Item eventKey="all" active={selectedType === 'all'}>
                        All Types
                      </Dropdown.Item>
                      <Dropdown.Item eventKey="pr" active={selectedType === 'pr'}>
                         Pull Request
                      </Dropdown.Item>
                      <Dropdown.Item eventKey="push" active={selectedType === 'push'}>
                         Push
                      </Dropdown.Item>
                    </DropdownButton>
                  </div>

                  {/* Search by PR ID — only visible when type is 'all' or 'pr' */}
                  {selectedType !== 'push' && (
                      <div className="relative">
                        <input
                            type="text"
                            placeholder="Search by PR ID"
                            value={searchId}
                            onChange={handleSearchId}
                            className={`w-40 px-3 py-2 text-sm border ${theme === 'light' ? 'border-gray-300 bg-white text-black' : 'border-gray-600 bg-gray-800 text-white'} rounded ${isSearching ? 'pr-8' : ''}`}
                        />
                        {isSearching && (
                            <div className="absolute right-2 top-1/2 -translate-y-1/2">
                              <div className={`animate-spin rounded-full h-4 w-4 border-2 ${theme === 'light' ? 'border-blue-600 border-t-transparent' : 'border-purple-600 border-t-transparent'}`}></div>
                            </div>
                        )}
                      </div>
                  )}
                </div>
              </div>

              {/* Pagination info & controls */}
              <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                <div className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Showing {feedbacks.length > 0 ? (currentPage * pageSize) + 1 : 0} - {Math.min((currentPage + 1) * pageSize, totalElements)} of {totalElements} feedbacks
                </div>

                <div className="flex items-center gap-3">
                  <select
                      value={pageSize}
                      onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                      className={`px-3 py-2 text-sm border rounded ${theme === 'light' ? 'border-gray-300 bg-white text-black' : 'border-gray-600 bg-gray-800 text-white'}`}
                  >
                    <option value="5">5 per page</option>
                    <option value="10">10 per page</option>
                    <option value="20">20 per page</option>
                    <option value="50">50 per page</option>
                  </select>

                  <div className="flex items-center gap-2">
                    <button
                        onClick={handlePreviousPage}
                        disabled={!hasPrevious}
                        className={`p-2 rounded transition ${
                            hasPrevious
                                ? theme === 'light'
                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                      <FaChevronLeft />
                    </button>

                    <span className={`px-4 py-2 text-sm ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                      Page {currentPage + 1} of {totalPages}
                    </span>

                    <button
                        onClick={handleNextPage}
                        disabled={!hasNext}
                        className={`p-2 rounded transition ${
                            hasNext
                                ? theme === 'light'
                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                      <FaChevronRight />
                    </button>
                  </div>
                </div>
              </div>

              {/* Feedback list */}
              <div className="mt-6 space-y-6">
                {Object.entries(grouped).length === 0 ? (
                    <div className={`text-center ${theme === 'light' ? 'text-black/60' : 'text-white/60'} py-12`}>
                      No feedback found.
                    </div>
                ) : (
                    Object.entries(grouped).map(([repo, items]) => (
                        <div key={repo} className="mb-8">
                          <h3 className="text-xl font-bold mb-4 text-indigo-400">{repo}</h3>
                          <div className="space-y-4">
                            {items.map(fb => (
                                <div key={fb.id} className={`${theme === 'light' ? 'bg-white/60' : 'bg-black/60'} border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-4`}>
                                  <div className="flex items-center justify-between">
                                    <div className="feedback-header-container flex items-center justify-between w-full">

                                      {/* Desktop title: date on left */}
                                      <span className={`desktop-title font-semibold ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'}`}>
                                        Created At {new Date(fb.createdAt).toLocaleDateString('ro-RO')} {new Date(fb.createdAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
                                      </span>

                                      {/* Mobile title: PR or Push label */}
                                      <div className="mobile-title-container flex flex-col items-start">
                                        <span className={`mobile-title font-semibold ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'}`}>
                                          {isPush(fb)
                                              ? <> Push {shortHash(fb.commitHash)} by @{fb.prAuthorUsername}</>
                                              : <> PR #{fb.prId} by @{fb.prAuthorUsername}</>
                                          }
                                        </span>
                                      </div>

                                      {/* Badge: PR or Push — visible on desktop next to the date */}
                                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ml-2 ${
                                          isPush(fb)
                                              ? theme === 'light' ? 'bg-orange-100 text-orange-700' : 'bg-orange-900/40 text-orange-300'
                                              : theme === 'light' ? 'bg-blue-100 text-blue-700'   : 'bg-blue-900/40 text-blue-300'
                                      }`}>
                                        {isPush(fb) ? ' Push' : 'PR'}
                                      </span>

                                      <span className={`feedback-repo text-sm ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'} ml-2 truncate`}>
                                        {fb.repository?.fullName || 'Unknown Repository'}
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
                                    {/* Expanded detail line: adapts to PR vs Push */}
                                    <div className={`text-sm mb-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                      {isPush(fb)
                                          ? <>Push by @{fb.prAuthorUsername} · Commit {shortHash(fb.commitHash)} · {new Date(fb.createdAt).toLocaleString()}</>
                                          : <>PR #{fb.prId} by @{fb.prAuthorUsername} · {new Date(fb.createdAt).toLocaleString()}</>
                                      }
                                    </div>
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                        components={{ p: ({ node, ...props }) => <p className={`${theme === 'light' ? 'text-black/90' : 'text-white/90'}`} {...props} /> }}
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

              {/* Bottom pagination controls */}
              {totalPages > 1 && (
                  <div className="flex justify-center items-center gap-3 mt-8">
                    <button
                        onClick={handlePreviousPage}
                        disabled={!hasPrevious}
                        className={`px-4 py-2 rounded transition ${
                            hasPrevious
                                ? theme === 'light'
                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                      Previous
                    </button>

                    <span className={`px-4 py-2 text-sm ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                      Page {currentPage + 1} of {totalPages}
                    </span>

                    <button
                        onClick={handleNextPage}
                        disabled={!hasNext}
                        className={`px-4 py-2 rounded transition ${
                            hasNext
                                ? theme === 'light'
                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                    : 'bg-purple-600 text-white hover:bg-purple-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                      Next
                    </button>
                  </div>
              )}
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

              {/* Header */}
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
                      onClick={() => setChatSettingsOpen(!chatSettingsOpen)}
                      className="hover:bg-white/20 p-2 rounded transition"
                  >
                    <FaCog className={`text-lg transition-transform ${chatSettingsOpen ? 'rotate-90' : ''}`} />
                  </button>

                  <button
                      onClick={() => setChatOpen(false)}
                      className="text-2xl hover:opacity-80 transition"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {chatSettingsOpen && (
                  <div className={`p-4 border-b ${theme === 'light' ? 'bg-blue-50 border-blue-200' : 'bg-gray-800 border-gray-700'}`}>
                    <label className={`block text-sm font-medium mb-2 ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                      AI Model
                    </label>
                    <select
                        value={user?.preferredAiModel?.model || ''}
                        onChange={handleAiModelChange}
                        className={`w-full px-3 py-2 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-900 border-gray-600 text-white'} focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm`}
                    >
                      <option value="">Select AI Model</option>
                      {aiModels.map(m => (
                          <option key={m.id} value={m.model}>
                            {m.label} ({m.ai})
                          </option>
                      ))}
                    </select>

                    {user?.preferredAiModel && (
                        <p className={`text-xs mt-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                          Current: {user.preferredAiModel.ai} / {user.preferredAiModel.model}
                        </p>
                    )}
                  </div>
              )}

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
          }

          @keyframes bounce {
            0%, 80%, 100% { transform: translateY(0); }
            40% { transform: translateY(-8px); }
          }
          .animate-bounce {
            animation: bounce 1.4s infinite;
          }

          .overflow-y-auto {
            scroll-behavior: smooth;
          }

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


          .prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 {
            color: ${theme === 'light' ? '#1f2937' : '#ffffff'};
          }
          .prose p, .prose li {
            color: ${theme === 'light' ? '#4b5563' : '#d1d5db'};
          }
          .prose code {
            background-color: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
            color: ${theme === 'light' ? '#1f2937' : '#f3f4f6'};
            padding: 0.2em 0.4em;
            border-radius: 0.25rem;
          }
          .prose pre {
            background-color: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
            color: ${theme === 'light' ? '#1f2937' : '#f3f4f6'};
          }
        `}</style>
      </div>
  );
}