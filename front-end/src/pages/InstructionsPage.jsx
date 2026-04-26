import React, { useEffect, useState, useRef } from 'react';
import { Container, Card } from 'react-bootstrap';
import {  Link } from 'react-router-dom';
import { FaInfoCircle, FaLink, FaCheck, FaSave } from 'react-icons/fa';
import { getUserInfo} from '../api/user';
import { useTheme } from '../contexts/ThemeContext';
import {getActiveWebhookToken, getWebhookUrl} from "../api/webhook";
import Footer from "../components/Footer";
import AppLayout from "../components/AppLayout";
import FaqSection from '../components/FaqSection';
import { FAQ_ITEMS } from '../constants/faq';

export default function InstructionsPage() {
  const [user, setUser] = useState(null);
  const [webhookToken, setWebhookToken] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isCopied, setIsCopied] = useState(false);
  const didFetchRef = useRef(false);
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (didFetchRef.current) return;
    didFetchRef.current = true;

    async function fetchData() {
      try {
        const userData = await getUserInfo();
        if (!userData || !userData.username) return;
        setUser(userData);
        try {
          const data = await getActiveWebhookToken();
          setWebhookToken(data.token || null);
        } catch (tokenErr) {
          console.error("Error Webhook Token:", tokenErr);
          setWebhookToken(null);
        }
      } catch (err) {
        console.error('Error fetching user data:', err);
        setError('Something went wrong. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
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

  const handleCopyUrl = async (provider) => {
    if (webhookToken) {
      const url = getWebhookUrl(webhookToken, provider);
      try {
        await navigator.clipboard.writeText(url);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      } catch (err) {
        console.error('Failed to copy URL:', err);
        setError('Failed to copy URL to clipboard.');
        setTimeout(() => setError(null), 2000);
      }
    }
  };

  if (loading) {
    return (
        <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
          <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
          <span className="ml-2">Loading Instructions...</span>
        </div>
    );
  }

  if (error) {
    return (
        <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
          <div className={`${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-6 text-center`}>
            <h3 className="text-lg font-semibold mb-4">Error</h3>
            <p className="mb-4">{error}</p>
            <div className="space-x-4">
              <Link to="/dashboard" className={`px-4 py-2 ${theme === 'light' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition no-underline`}>
                Return to Dashboard Page
              </Link>
              <Link to="/login" className={`px-4 py-2 ${theme === 'light' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition no-underline`}>
                Log In
              </Link>
            </div>
          </div>
        </div>
    );
  }

  return (
      <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
        {theme === 'dark' && (
            <div className="absolute inset-0 z-0 opacity-30">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
            </div>
        )}

        <AppLayout user={user} theme={theme} onThemeChange={setTheme} onError={setError}>

          {/*
            * Un singur Container centrat — ambele carduri au aceeași lățime
            * și sunt aliniate perfect unul sub altul.
            * items-start în loc de items-center ca să nu fie lipit de centru vertical
            * când FAQ-ul e deschis și pagina crește.
            */}
          <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full flex items-start justify-center">
            <Container className="text-center max-w-md md:max-w-lg w-full">

              {/* Card instrucțiuni */}
              <Card className={`bg-transparent border ${theme === 'light' ? 'border-black/10' : 'border-purple-500/30'} rounded-2xl p-4 shadow-lg`}>
                <Card.Header className={`bg-gradient-to-r ${theme === 'light' ? 'from-blue-800 to-blue-900' : 'from-purple-800 to-indigo-900'} text-white text-lg font-bold py-3 rounded-t-2xl flex items-center`}>
                  <FaInfoCircle className={`w-5 h-5 mr-2 ${theme === 'light' ? 'text-blue-300' : 'text-purple-300'}`} />
                  Configuration Instructions
                </Card.Header>
                <Card.Body className={`text-${theme === 'light' ? 'black' : 'white'} space-y-2`}>
                  <ol className="list-decimal pl-5 space-y-2 text-sm">
                    <li className="flex items-start">
                      <FaInfoCircle className={`w-4 h-4 mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'} mt-0.5 flex-shrink-0`} />
                      <span className={theme === 'light' ? 'text-black' : 'text-white'}>In Bitbucket or GitHub, open repository webhook settings.</span>
                    </li>
                    <li className="flex items-start relative">
                      <FaLink className={`w-4 h-4 mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'} mt-0.5 flex-shrink-0`} />
                      <span className={theme === 'light' ? 'text-black' : 'text-white'}>
                        <strong className={theme === 'light' ? 'text-blue-600' : 'text-purple-300'}>Bitbucket URL:</strong>{" "}
                        {webhookToken ? (
                            <span className="relative">
                              <code
                                  className={`${theme === 'light' ? 'bg-gray-200 text-black' : 'bg-black/90 text-white'} px-1.5 py-0.5 rounded cursor-pointer hover:${theme === 'light' ? 'bg-gray-300' : 'bg-black/70'} break-all`}
                                  onClick={() => handleCopyUrl('bitbucket')}
                                  title="Click to copy"
                              >
                                {getWebhookUrl(webhookToken, 'bitbucket')}
                              </code>
                              {isCopied && (
                                  <span className={`text-xs ${theme === 'light' ? 'text-blue-600 bg-blue-100' : 'text-white bg-purple-900'} font-semibold ml-2 px-1 rounded`}>
                                    Copied!
                                  </span>
                              )}
                            </span>
                        ) : (
                            <span>
                              <span className={theme === 'light' ? 'text-red-600' : 'text-red-400'}>Webhook inactive. </span>
                              <Link to="/settings" className={`underline ${theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-400 hover:text-purple-300'}`}>
                                Activate the webhook on the Settings page.
                              </Link>
                            </span>
                        )}
                      </span>
                    </li>
                    <li className="flex items-start relative">
                      <FaLink className={`w-4 h-4 mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'} mt-0.5 flex-shrink-0`} />
                      <span className={theme === 'light' ? 'text-black' : 'text-white'}>
                        <strong className={theme === 'light' ? 'text-blue-600' : 'text-purple-300'}>GitHub URL:</strong>{" "}
                        {webhookToken ? (
                            <code
                                className={`${theme === 'light' ? 'bg-gray-200 text-black' : 'bg-black/90 text-white'} px-1.5 py-0.5 rounded cursor-pointer hover:${theme === 'light' ? 'bg-gray-300' : 'bg-black/70'} break-all`}
                                onClick={() => handleCopyUrl('github')}
                                title="Click to copy"
                            >
                              {getWebhookUrl(webhookToken, 'github')}
                            </code>
                        ) : (
                            <span className={theme === 'light' ? 'text-red-600' : 'text-red-400'}>Webhook inactive.</span>
                        )}
                      </span>
                    </li>
                    <li className="flex items-start">
                      <FaCheck className={`w-4 h-4 mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'} mt-0.5 flex-shrink-0`} />
                      <span className={theme === 'light' ? 'text-black' : 'text-white'}>Enable pull request events (Bitbucket: created/updated, GitHub: opened/reopened/synchronize).</span>
                    </li>
                    <li className="flex items-start">
                      <FaCheck className={`w-4 h-4 mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'} mt-0.5 flex-shrink-0`} />
                      <span className={theme === 'light' ? 'text-black' : 'text-white'}>Enable push events (optional).</span>
                    </li>
                    <li className="flex items-start">
                      <FaSave className={`w-4 h-4 mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'} mt-0.5 flex-shrink-0`} />
                      <span className={theme === 'light' ? 'text-black' : 'text-white'}>
                        <strong className={theme === 'light' ? 'text-blue-600' : 'text-purple-300'}>Save</strong> and then <strong className={theme === 'light' ? 'text-blue-600' : 'text-purple-300'}>create a Pull Request</strong> in the repository.
                      </span>
                    </li>
                  </ol>
                  <div className="mt-4">
                    <Link
                        to="/dashboard"
                        className={`px-4 py-2 ${theme === 'light' ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-purple-600 text-white hover:bg-purple-500'} rounded-full transition no-underline`}
                    >
                      Return to Dashboard Page
                    </Link>
                  </div>
                </Card.Body>
              </Card>

              {/* FAQ — exact aceeași lățime, aliniat sub card */}
              <div className="mt-4 pb-8">
                <FaqSection
                    theme={theme}
                    items={FAQ_ITEMS}
                    title="FAQ"
                    subtitle="Common questions about setup, reviews, and support."
                    badge="How to use"
                    compact
                />
              </div>

            </Container>
          </main>

          <Footer theme={theme} user={user} />

        </AppLayout>

        <style>{`
          .card {
            background-color: transparent !important;
          }
          .card-header {
            background: linear-gradient(to right, ${theme === 'light' ? '#1e40af, #1e3a8a' : '#5b21b6, #312e81'}) !important;
            border-bottom: none !important;
          }
          .card-body {
            background-color: transparent !important;
          }
          code {
            word-break: break-all !important;
            overflow-wrap: break-word !important;
            display: inline-block;
            max-width: 100%;
          }

          @media (max-width: 640px) {
            .card {
              width: 90vw !important;
              max-width: 100% !important;
            }
            .card-body ol li span {
              font-size: 0.875rem !important;
            }
            code {
              font-size: 0.75rem !important;
            }
          }
        `}</style>
      </div>
  );
}