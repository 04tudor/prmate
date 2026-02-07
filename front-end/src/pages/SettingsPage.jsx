import React, { useEffect, useState, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Link, useNavigate } from 'react-router-dom';
import { FaCaretDown, FaSun, FaMoon, FaCheckCircle, FaSearch } from 'react-icons/fa';
import { Spinner } from 'react-bootstrap';
import { getUserInfo, logoutUser } from '../api/user';

import { getMyRepositories, getRepositoryByFullName, updateRepositoryConfig } from '../api/repository';
import { RepositoryConfigDto, DEFAULT_REVIEW_ASPECTS } from '../dto/RepositoryConfigDto';
import Switch from 'react-switch';
import { SunMoon, LogOut } from "lucide-react";
import { AI_MODELS } from "../constants/StringConstants";
import {
    activateWebhookToken,
    deleteAllInactiveWebhookTokens,
    disableWebhookToken,
    enableWebhookToken,
    getActiveWebhookToken
} from "../api/webhook";
import { getUserApiKeys, saveApiKey, deleteApiKey } from '../api/chat';

export default function SettingsPage() {
    const [user, setUser] = useState(null); // Will be UserDto instance
    const [repositories, setRepositories] = useState([]);
    const [filteredRepositories, setFilteredRepositories] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedRepo, setSelectedRepo] = useState(null);
    const [repoConfig, setRepoConfig] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [themeOptionsOpen, setThemeOptionsOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [webhookEnabled, setWebhookEnabled] = useState(false);
    const [token, setToken] = useState(null);
    const [isCopied, setIsCopied] = useState(false);
    const [showActivateInput, setShowActivateInput] = useState(false);
    const [specificTokenInput, setSpecificTokenInput] = useState('');
    const [activateLoading, setActivateLoading] = useState(false);
    const [activateError, setActivateError] = useState(null);
    const [deletingInactive, setDeletingInactive] = useState(false);

    const [allReviewAspects, setAllReviewAspects] = useState([...DEFAULT_REVIEW_ASPECTS]);
    const [selectedAspects, setSelectedAspects] = useState([]);
    const [newAspect, setNewAspect] = useState('');
    const [aspectWarningPopup, setAspectWarningPopup] = useState({ visible: false, message: null });

    const [selectedAiModel, setSelectedAiModel] = useState(null);
    const [reviewEnabled, setReviewEnabled] = useState(false);

    const [apiKeys, setApiKeys] = useState([]);
    const [apiKeysLoading, setApiKeysLoading] = useState(false);

    const dropdownRef = useRef(null);
    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();
    const didFetchRef = useRef(false);

    const aiModels = AI_MODELS;

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function load() {
            try {
                // getUserInfo now returns a UserDto instance
                const userDto = await getUserInfo();
                setUser(userDto);

                const repos = await getMyRepositories();
                setRepositories(repos);
                setFilteredRepositories(repos);

                if (repos.length > 0) {
                    const firstRepo = repos[0];
                    await loadRepositoryConfig(firstRepo.fullName);
                }

                try {
                    const webhookData = await getActiveWebhookToken();
                    setToken(webhookData.token || null);
                    setWebhookEnabled(!!webhookData.token);
                } catch (err) {
                    console.error("Error loading webhook token:", err);
                    setWebhookEnabled(false);
                    setToken(null);
                }

                await loadApiKeys();
            } catch (e) {
                setError(e.message || 'Error loading data.');
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    const loadApiKeys = async () => {
        try {
            setApiKeysLoading(true);
            const keys = await getUserApiKeys();
            setApiKeys(keys);
        } catch (err) {
            console.error('Failed to load API keys:', err);
        } finally {
            setApiKeysLoading(false);
        }
    };

    useEffect(() => {
        if (searchQuery.trim() === '') {
            setFilteredRepositories(repositories);
        } else {
            const filtered = repositories.filter(repo =>
                repo.fullName.toLowerCase().includes(searchQuery.toLowerCase())
            );
            setFilteredRepositories(filtered);
        }
    }, [searchQuery, repositories]);

    const loadRepositoryConfig = async (repoFullName) => {
        try {
            setLoading(true);
            const config = await getRepositoryByFullName(repoFullName);
            setSelectedRepo(config);
            setRepoConfig(config);

            setSelectedAiModel(config.aiModel || null);
            setReviewEnabled(config.reviewEnabled || false);

            if (config.reviewAspects && config.reviewAspects.length > 0) {
                const customAspects = config.reviewAspects.filter(
                    a => !DEFAULT_REVIEW_ASPECTS.includes(a)
                );
                if (customAspects.length > 0) {
                    setAllReviewAspects([...DEFAULT_REVIEW_ASPECTS, ...customAspects]);
                }
                setSelectedAspects(config.reviewAspects);
            } else {
                setSelectedAspects(DEFAULT_REVIEW_ASPECTS.slice(0, 4));
            }
        } catch (e) {
            setError('Error loading repository configuration.');
        } finally {
            setLoading(false);
        }
    };

    const handleRepositoryChange = async (repoFullName) => {
        if (repoFullName === selectedRepo?.fullName) return;
        await loadRepositoryConfig(repoFullName);
    };

    const handleAddCustomAspect = () => {
        const aspectToAdd = newAspect.trim();
        if (!aspectToAdd) return;

        if (allReviewAspects.includes(aspectToAdd)) {
            setAspectWarningPopup({
                visible: true,
                message: 'This aspect already exists!'
            });
            setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
            return;
        }

        const updatedAllAspects = [...allReviewAspects, aspectToAdd];
        setAllReviewAspects(updatedAllAspects);

        const updatedSelected = [...selectedAspects, aspectToAdd];
        setSelectedAspects(updatedSelected);
        setNewAspect('');
    };

    const handleRemoveCustomAspect = (aspectToRemove) => {
        if (DEFAULT_REVIEW_ASPECTS.includes(aspectToRemove)) return;

        const updatedAllAspects = allReviewAspects.filter(a => a !== aspectToRemove);
        setAllReviewAspects(updatedAllAspects);

        const updatedSelected = selectedAspects.filter(a => a !== aspectToRemove);

        if (updatedSelected.length === 0) {
            setAspectWarningPopup({
                visible: true,
                message: 'You must keep at least one aspect!'
            });
            setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
            return;
        }

        setSelectedAspects(updatedSelected);
    };

    function isValidTokenFormat(token) {
        if (!token) return false;
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return uuidRegex.test(token);
    }

    const handleActivateSpecificToken = async () => {
        if (!isValidTokenFormat(specificTokenInput)) {
            setActivateError('Invalid UUID format');
            return;
        }

        setActivateLoading(true);
        setActivateError(null);

        try {
            const result = await activateWebhookToken(specificTokenInput);
            setToken(result.token || specificTokenInput);
            setWebhookEnabled(true);
            setSpecificTokenInput('');
            setShowActivateInput(false);
            setSuccessMessage('Specific webhook token activated successfully!');
            setTimeout(() => setSuccessMessage(null), 4000);
        } catch (err) {
            console.error(err);
            setActivateError(
                err.message?.includes('404')
                    ? 'Token not found or already belongs to another user'
                    : err.message || 'Failed to activate token'
            );
        } finally {
            setActivateLoading(false);
        }
    };

    const handleDeleteAllInactive = async () => {
        if (!window.confirm("Are you sure you want to delete ALL inactive webhook tokens?\nThis action cannot be undone.")) {
            return;
        }

        setDeletingInactive(true);
        setError(null);
        setSuccessMessage(null);

        try {
            const result = await deleteAllInactiveWebhookTokens();
            const message = result.message || `${result.deletedCount || 0} inactive token(s) deleted.`;
            setSuccessMessage(message);

            try {
                const webhookData = await getActiveWebhookToken();
                setToken(webhookData?.token || null);
                setWebhookEnabled(!!webhookData?.token);
            } catch {
                setWebhookEnabled(false);
                setToken(null);
            }

            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err) {
            setError(err.message || 'Error deleting inactive tokens');
        } finally {
            setDeletingInactive(false);
        }
    };

    const handleAspectChange = (aspect) => {
        let updatedAspects;
        if (selectedAspects.includes(aspect)) {
            updatedAspects = selectedAspects.filter(a => a !== aspect);
            if (updatedAspects.length === 0) {
                setAspectWarningPopup({
                    visible: true,
                    message: 'You must keep at least one aspect!'
                });
                setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
                return;
            }
        } else {
            updatedAspects = [...selectedAspects, aspect];
        }
        updatedAspects = updatedAspects.sort(
            (a, b) => allReviewAspects.indexOf(a) - allReviewAspects.indexOf(b)
        );
        setSelectedAspects(updatedAspects);
    };

    const handleWebhookToggle = async (checked) => {
        try {
            if (checked) {
                const t = await enableWebhookToken();
                setToken(t.token || t);
                setWebhookEnabled(true);
                setSuccessMessage('Webhook enabled successfully!');
                setTimeout(() => setSuccessMessage(null), 3000);
            } else {
                await disableWebhookToken();
                setToken(null);
                setWebhookEnabled(false);
                setSuccessMessage('Webhook disabled successfully!');
                setTimeout(() => setSuccessMessage(null), 3000);
            }
        } catch (e) {
            setError(`Failed to ${checked ? 'enable' : 'disable'} webhook.`);
            setWebhookEnabled(!checked);
            setTimeout(() => setError(null), 3000);
        }
    };

    const handleCopyToken = async () => {
        try {
            await navigator.clipboard.writeText(token);
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
        } catch {
            setError('Failed to copy token.');
            setTimeout(() => setError(null), 3000);
        }
    };

    const handleSaveConfiguration = async () => {
        if (!selectedRepo) {
            setError('No repository selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        setIsSaving(true);
        setError(null);

        try {
            const configDto = new RepositoryConfigDto({
                aiModel: selectedAiModel,
                reviewAspects: selectedAspects,
                reviewEnabled: reviewEnabled
            });

            await updateRepositoryConfig(selectedRepo.id, configDto.toJSON());

            setSuccessMessage('Configuration saved successfully!');
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (e) {
            setError('Error saving configuration.');
            setTimeout(() => setError(null), 3000);
        } finally {
            setIsSaving(false);
        }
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

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
                setThemeOptionsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme && ['light', 'dark'].includes(savedTheme)) {
            setTheme(savedTheme);
        }
    }, [setTheme]);

    useEffect(() => {
        localStorage.setItem('theme', theme);
        document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
    }, [theme]);

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                <span className="ml-2">Loading Settings Page...</span>
            </div>
        );
    }

    const ApiKeyProvider = ({ provider }) => {
        const existingKey = apiKeys.find(k => k.provider === provider.id);
        const [isEditing, setIsEditing] = useState(false);
        const [inputValue, setInputValue] = useState('');
        const [saving, setSaving] = useState(false);

        const maskApiKey = (key) => {
            if (!key || key.length <= 4) return '••••••••';
            return '••••••••' + key.slice(-4);
        };

        const handleSave = async () => {
            if (!inputValue.trim()) {
                setError('Please enter an API key');
                setTimeout(() => setError(null), 3000);
                return;
            }

            try {
                setSaving(true);
                await saveApiKey(provider.id, inputValue);
                await loadApiKeys();
                setIsEditing(false);
                setInputValue('');
                setSuccessMessage(`${provider.name} API key saved successfully!`);
                setTimeout(() => setSuccessMessage(null), 3000);
            } catch (err) {
                setError(`Failed to save ${provider.name} API key: ${err.message}`);
                setTimeout(() => setError(null), 3000);
            } finally {
                setSaving(false);
            }
        };

        const handleDelete = async () => {
            if (!window.confirm(`Are you sure you want to delete your ${provider.name} API key?`)) {
                return;
            }

            try {
                setSaving(true);
                await deleteApiKey(provider.id);
                await loadApiKeys();
                setSuccessMessage(`${provider.name} API key deleted successfully!`);
                setTimeout(() => setSuccessMessage(null), 3000);
            } catch (err) {
                setError(`Failed to delete ${provider.name} API key: ${err.message}`);
                setTimeout(() => setError(null), 3000);
            } finally {
                setSaving(false);
            }
        };

        return (
            <div className={`border border-${theme === 'light' ? 'gray-200' : 'gray-700'} rounded-lg p-4 ${theme === 'light' ? 'bg-white/50' : 'bg-gray-800/30'}`}>
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                        <h4 className="text-base font-semibold">{provider.name}</h4>
                        {!isEditing && (
                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                existingKey
                                    ? theme === 'light' ? 'bg-green-100 text-green-700' : 'bg-green-900/30 text-green-400'
                                    : theme === 'light' ? 'bg-red-100 text-red-700' : 'bg-red-900/30 text-red-400'
                            }`}>
                                {existingKey ? 'Configured' : 'No API key'}
                            </span>
                        )}
                    </div>
                </div>

                {isEditing ? (
                    <div className="space-y-3">
                        <input
                            type="password"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder={provider.placeholder}
                            disabled={saving}
                            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono ${
                                theme === 'light'
                                    ? 'bg-white border-gray-300 text-black focus:border-blue-500'
                                    : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500'
                            } focus:outline-none focus:ring-2 ${
                                theme === 'light' ? 'focus:ring-blue-500/30' : 'focus:ring-purple-500/30'
                            }`}
                        />
                        <p className={`text-xs ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                            {provider.helpText}
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                                    theme === 'light'
                                        ? 'bg-green-600 hover:bg-green-700 text-white'
                                        : 'bg-green-600 hover:bg-green-700 text-white'
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                {saving ? 'Saving...' : 'Save'}
                            </button>
                            <button
                                onClick={() => {
                                    setIsEditing(false);
                                    setInputValue('');
                                }}
                                disabled={saving}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition border ${
                                    theme === 'light'
                                        ? 'bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-700'
                                        : 'bg-gray-700 hover:bg-gray-600 border-gray-600 text-gray-200'
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                ) : (
                    <div>
                        {existingKey ? (
                            <div className="space-y-3">
                                <div className={`px-3 py-2 rounded-lg font-mono text-sm ${
                                    theme === 'light' ? 'bg-gray-100' : 'bg-gray-900/50'
                                }`}>
                                    <code>{maskApiKey(existingKey.apiKey)}</code>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => {
                                            setIsEditing(true);
                                            setInputValue(existingKey.apiKey || '');
                                        }}
                                        disabled={saving}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                                            theme === 'light'
                                                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                                : 'bg-purple-600 hover:bg-purple-700 text-white'
                                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        Update
                                    </button>
                                    <button
                                        onClick={handleDelete}
                                        disabled={saving}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                                            theme === 'light'
                                                ? 'bg-red-500 hover:bg-red-600 text-white'
                                                : 'bg-red-600 hover:bg-red-700 text-white'
                                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        {saving ? 'Deleting...' : 'Delete'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                onClick={() => setIsEditing(true)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                                    theme === 'light'
                                        ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                        : 'bg-purple-600 hover:bg-purple-700 text-white'
                                }`}
                            >
                                Add API Key
                            </button>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito'] flex flex-col`}>
            {/* Background */}
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            {/* Success Popup */}
            {successMessage && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 bg-${theme === 'light' ? 'white/90' : 'black/90'} border border-${theme === 'light' ? 'green-300' : 'green-700'} rounded-lg shadow-xl p-4 z-[9999] animate-fade-in text-center`}>
                    <div className="flex items-center justify-center gap-3">
                        <FaCheckCircle size={20} className="text-green-500" />
                        <span>{successMessage}</span>
                    </div>
                </div>
            )}

            {/* Error Popup */}
            {error && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 bg-${theme === 'light' ? 'white/90' : 'black/90'} border border-${theme === 'light' ? 'red-300' : 'red-700'} rounded-lg shadow-xl p-4 z-[9999] animate-fade-in text-center`}>
                    {error}
                </div>
            )}

            {/* Aspect Warning Popup */}
            {aspectWarningPopup.visible && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 bg-${theme === 'light' ? 'white/90' : 'black/90'} border border-${theme === 'light' ? 'red-300' : 'red-700'} rounded-lg shadow-xl p-4 z-[9999] animate-fade-in text-center`}>
                    {aspectWarningPopup.message}
                </div>
            )}

            {/* Navbar */}
            <nav className={`relative z-50 px-6 py-4 flex justify-between items-center backdrop-blur-lg border-b ${theme === 'light' ? 'bg-white/90 border-gray-200' : 'bg-black/90 border-gray-800'}`}>
                <Link to="/user" className={`text-2xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'} tracking-wider hover:scale-105 transition no-underline`}>
                    Code Review Hub
                </Link>

                <div className="relative" ref={dropdownRef}>
                    <div className="flex items-center gap-3 cursor-pointer" onClick={() => setDropdownOpen(!dropdownOpen)}>
                        {user?.avatar ? (
                            <img src={user.avatar} alt="Avatar" className="w-10 h-10 rounded-full object-cover" />
                        ) : (
                            <div className={`w-10 h-10 ${theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-lg font-bold`}>
                                {user?.getInitials() || '?'}
                            </div>
                        )}
                        <FaCaretDown className={theme === 'light' ? 'text-black' : 'text-white'} />
                    </div>

                    {dropdownOpen && (
                        <div className={`absolute right-0 mt-2 w-48 ${theme === 'light' ? 'bg-white/90' : 'bg-black/80'} border border-${theme === 'light' ? 'black/10' : 'white/10'} rounded-lg shadow-lg z-50 overflow-hidden`}>

                            <button
                                onClick={handleThemeToggle}
                                className={`w-full flex items-center gap-2 text-left px-4 py-2 rounded-t-lg ${theme === 'light' ? 'text-black hover:bg-blue-100' : 'text-white hover:bg-purple-600'}`}
                            >
                                <SunMoon size={16} />
                                Theme
                            </button>

                            {themeOptionsOpen && (
                                <div className={`px-4 py-2 ${theme === 'light' ? 'bg-blue-50' : 'bg-gray-900'}`}>
                                    <label className="flex items-center cursor-pointer py-1">
                                        <input
                                            type="radio"
                                            name="theme"
                                            checked={theme === 'light'}
                                            onChange={() => handleThemeSelect('light')}
                                            className="mr-2 accent-blue-600"
                                        />
                                        <FaSun className="mr-2 text-yellow-400" />
                                        Light
                                    </label>
                                    <label className="flex items-center cursor-pointer py-1">
                                        <input
                                            type="radio"
                                            name="theme"
                                            checked={theme === 'dark'}
                                            onChange={() => handleThemeSelect('dark')}
                                            className="mr-2 accent-purple-600"
                                        />
                                        <FaMoon className="mr-2 text-gray-300" />
                                        Dark
                                    </label>
                                </div>
                            )}

                            <button
                                onClick={() => {
                                    handleLogout();
                                    setDropdownOpen(false);
                                }}
                                className={`w-full flex items-center gap-2 text-left px-4 py-2 ${theme === 'light' ? 'text-black hover:bg-blue-100' : 'text-white hover:bg-purple-600'} border-t border-${theme === 'light' ? 'gray-200' : 'gray-700'}`}
                            >
                                <LogOut size={16} />
                                Logout
                            </button>
                        </div>
                    )}
                </div>
            </nav>

            {/* Main Content */}
            <main className="relative z-40 px-6 py-6 flex-grow">
                <div className="max-w-7xl mx-auto">
                    <div className="flex justify-between items-center mb-8">
                        <h1 className="text-3xl font-bold">Settings</h1>
                        <Link
                            to="/user"
                            className={`px-4 py-2 rounded-lg ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-purple-600 hover:bg-purple-700'} text-white transition no-underline`}
                        >
                            Back to Dashboard
                        </Link>
                    </div>

                    {/* Webhook Configuration Container */}
                    <div className={`relative rounded-2xl border border-${theme === 'light' ? 'black/10' : 'white/10'} ${theme === 'light' ? 'bg-white/80' : 'bg-gradient-to-br from-purple-900/40 via-indigo-900/40 to-blue-900/40'} backdrop-blur-md shadow-xl p-6 mb-6`}>
                        <h2 className="text-2xl font-bold mb-6">Webhook Configuration</h2>

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                            <h3 className="text-lg font-semibold">Webhook Status</h3>

                            <div className="flex items-center gap-4 flex-wrap">
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <Switch
                                        onChange={handleWebhookToggle}
                                        checked={webhookEnabled}
                                        onColor={theme === 'light' ? '#2563eb' : '#7c3aed'}
                                        offColor={theme === 'light' ? '#9ca3af' : '#4b5563'}
                                        handleDiameter={18}
                                        height={22}
                                        width={44}
                                    />
                                    <span className={`text-sm font-medium ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'}`}>
                                        {webhookEnabled ? 'Enabled' : 'Disabled'}
                                    </span>
                                </label>

                                <div className="flex items-center gap-4">
                                    {webhookEnabled && (
                                        <button
                                            type="button"
                                            onClick={() => setShowActivateInput(!showActivateInput)}
                                            className={`text-sm ${theme === 'light' ? 'text-blue-600 hover:text-blue-800' : 'text-purple-400 hover:text-purple-300'} underline hover:no-underline whitespace-nowrap`}
                                        >
                                            {showActivateInput ? 'Hide' : 'Activate token'}
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        onClick={handleDeleteAllInactive}
                                        disabled={deletingInactive}
                                        className={`text-sm font-medium ${theme === 'light' ? 'text-red-600 hover:text-red-700' : 'text-red-400 hover:text-red-300'} ${deletingInactive ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    >
                                        {deletingInactive ? 'Deleting...' : 'Delete inactive'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Active token display */}
                        {webhookEnabled && token && (
                            <div className={`bg-${theme === 'light' ? 'gray-50' : 'gray-900/50'} border border-${theme === 'light' ? 'gray-200' : 'gray-700'} rounded-lg px-3 py-2.5 mb-4 text-sm backdrop-blur-sm`}>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <span className="font-medium whitespace-nowrap text-sm">Active Token:</span>
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                        <code
                                            className={`bg-${theme === 'light' ? 'black/10' : 'black/60'} px-2.5 py-1 rounded cursor-pointer hover:bg-${theme === 'light' ? 'black/20' : 'black/80'} transition font-mono text-xs break-all flex-1`}
                                            onClick={handleCopyToken}
                                            title="Click to copy"
                                        >
                                            {token}
                                        </code>
                                        {isCopied && <span className={`text-xs ${theme === 'light' ? 'text-blue-600' : 'text-purple-400'}`}>Copied!</span>}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Activate input */}
                        {showActivateInput && webhookEnabled && (
                            <div className={`mb-4 p-4 border border-dashed rounded-lg ${theme === 'light' ? 'bg-gray-50' : 'bg-gray-900/40'}`}>
                                <label className="block text-sm font-medium mb-2">Existing token (UUID):</label>
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <input
                                        type="text"
                                        value={specificTokenInput}
                                        onChange={(e) => {
                                            setSpecificTokenInput(e.target.value.trim());
                                            setActivateError(null);
                                        }}
                                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                                        className={`flex-1 px-3 py-2 rounded-lg border text-sm font-mono ${theme === 'light' ? 'bg-white border-gray-300 focus:border-blue-500' : 'bg-gray-800 border-gray-600 focus:border-purple-500'} focus:outline-none focus:ring-2 focus:ring-purple-500/30`}
                                    />
                                    <button
                                        onClick={handleActivateSpecificToken}
                                        disabled={activateLoading || !isValidTokenFormat(specificTokenInput)}
                                        className={`px-5 py-2 rounded-lg text-sm font-medium ${theme === 'light' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-purple-600 hover:bg-purple-700'} text-white disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-w-[120px]`}
                                    >
                                        {activateLoading ? (
                                            <>
                                                <Spinner animation="border" size="sm" />
                                                Activating...
                                            </>
                                        ) : (
                                            'Activate'
                                        )}
                                    </button>
                                </div>
                                {activateError && <p className="mt-2 text-xs text-red-500">{activateError}</p>}
                            </div>
                        )}

                        {!webhookEnabled && (
                            <div className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                Enable webhook for real-time Bitbucket notifications.
                            </div>
                        )}
                    </div>

                    {/* API Keys Configuration  */}
                    <div className={`relative rounded-2xl border border-${theme === 'light' ? 'black/10' : 'white/10'} ${theme === 'light' ? 'bg-white/80' : 'bg-gradient-to-br from-purple-900/40 via-indigo-900/40 to-blue-900/40'} backdrop-blur-md shadow-xl p-6 mb-6`}>
                        <h2 className="text-2xl font-bold mb-6">API Keys</h2>
                        <p className={`text-sm mb-6 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                            Configure your API keys to use different AI providers.
                        </p>

                        {apiKeysLoading ? (
                            <div className="flex items-center justify-center py-8">
                                <div className={`animate-spin rounded-full h-6 w-6 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                                <span className="ml-2">Loading API keys...</span>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <ApiKeyProvider provider={{ id: 'CHATGPT', name: 'OpenAI', placeholder: 'sk-...', helpText: 'Get your API key from platform.openai.com' }} />
                                <ApiKeyProvider provider={{ id: 'ANTHROPIC', name: 'Anthropic', placeholder: 'sk-ant-...', helpText: 'Get your API key from platform.claude.com' }} />
                                <ApiKeyProvider provider={{ id: 'GEMINI', name: 'Google Gemini', placeholder: 'AIza...', helpText: 'Get your API key from aistudio.google.com' }} />
                            </div>
                        )}
                    </div>

                    {/* Repository Configuration Container */}
                    <div className={`relative rounded-2xl border border-${theme === 'light' ? 'black/10' : 'white/10'} ${theme === 'light' ? 'bg-white/80' : 'bg-gradient-to-br from-purple-900/40 via-indigo-900/40 to-blue-900/40'} backdrop-blur-md shadow-xl p-6`}>
                        <h2 className="text-2xl font-bold mb-6">Repository Configuration</h2>

                        {/* Repository Selection with Search */}
                        <div className="mb-6">
                            <h3 className="text-lg font-semibold mb-3">Select Repository</h3>
                            <div className="flex flex-col sm:flex-row gap-3">
                                {/* Search Bar */}
                                <div className="relative flex-1">
                                    <FaSearch className={`absolute left-3 top-1/2 -translate-y-1/2 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
                                    <input
                                        type="text"
                                        placeholder="Search repositories..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className={`w-full pl-10 pr-4 py-2.5 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-300 text-black focus:border-blue-500' : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500'} focus:outline-none focus:ring-2 ${theme === 'light' ? 'focus:ring-blue-500/30' : 'focus:ring-purple-500/30'} text-sm`}
                                    />
                                </div>

                                {/* Dropdown */}
                                <select
                                    value={selectedRepo?.fullName || ''}
                                    onChange={(e) => handleRepositoryChange(e.target.value)}
                                    className={`flex-1 px-4 py-2.5 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm`}
                                >
                                    <option value="" disabled>Select repository</option>
                                    {filteredRepositories.map((repo) => (
                                        <option key={repo.id} value={repo.fullName}>
                                            {repo.fullName}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {searchQuery && filteredRepositories.length === 0 && (
                                <p className={`mt-2 text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                    No repositories found matching "{searchQuery}"
                                </p>
                            )}
                        </div>

                        {selectedRepo && (
                            <>
                                {/* AI Model Configuration */}
                                <div className="mb-6">
                                    <h3 className="text-lg font-semibold mb-4">AI Model Configuration</h3>

                                    <div className="mb-6">
                                        <label className="flex items-center gap-3 cursor-pointer mb-4">
                                            <input
                                                type="checkbox"
                                                checked={reviewEnabled}
                                                onChange={(e) => setReviewEnabled(e.target.checked)}
                                                className="h-5 w-5 rounded border-gray-500 text-indigo-600 focus:ring-indigo-500"
                                            />
                                            <span className="text-base font-medium">Enable AI Review</span>
                                        </label>
                                    </div>

                                    <div className="mb-4">
                                        <label className="block text-sm font-medium mb-2">AI Model</label>
                                        <select
                                            value={selectedAiModel?.model || ''}
                                            onChange={(e) => {
                                                const selected = aiModels.find(m => m.model === e.target.value);
                                                setSelectedAiModel(selected || null);
                                            }}
                                            disabled={!reviewEnabled}
                                            className={`w-full px-4 py-3 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'} focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50 disabled:cursor-not-allowed`}
                                        >
                                            <option value="">Select AI Model</option>
                                            {aiModels.map((model) => (
                                                <option key={model.id} value={model.model}>
                                                    {model.label} ({model.ai})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {/* Review Aspects Configuration */}
                                <div className="mb-6">
                                    <h3 className="text-lg font-semibold mb-4">Review Aspects</h3>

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

                                    <div className={`max-h-96 overflow-y-auto rounded-lg border ${
                                        theme === 'light' ? 'border-gray-300 bg-white' : 'border-gray-600 bg-gray-800'
                                    } p-3 space-y-2`}>
                                        {allReviewAspects.map((aspect) => {
                                            const isCustom = !DEFAULT_REVIEW_ASPECTS.includes(aspect);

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
                                                            onChange={() => handleAspectChange(aspect)}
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
                                    </div>
                                </div>

                                {/* Save Button */}
                                <div className="flex justify-center">
                                    <button
                                        onClick={handleSaveConfiguration}
                                        disabled={isSaving || !selectedRepo}
                                        className={`px-8 py-3 rounded-lg font-semibold text-lg transition ${
                                            theme === 'light'
                                                ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white'
                                                : 'bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 text-white'
                                        } disabled:cursor-not-allowed flex items-center gap-3`}
                                    >
                                        {isSaving ? (
                                            <>
                                                <Spinner animation="border" size="sm" />
                                                Saving...
                                            </>
                                        ) : (
                                            'Save Configuration'
                                        )}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className={`relative z-10 ${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border-t border-${theme === 'light' ? 'black/10' : 'white/10'} py-8 mt-16`}>
                <div className="container mx-auto px-6 sm:px-10 text-center">
                    <div className={`text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                        © {new Date().getFullYear()} Code Review Hub. All rights reserved.
                    </div>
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

                .max-h-96::-webkit-scrollbar {
                    width: 8px;
                }
                .max-h-96::-webkit-scrollbar-track {
                    background: ${theme === 'light' ? '#f3f4f6' : '#1f2937'};
                    border-radius: 4px;
                }
                .max-h-96::-webkit-scrollbar-thumb {
                    background: ${theme === 'light' ? '#d1d5db' : '#4b5563'};
                    border-radius: 4px;
                }
                .max-h-96::-webkit-scrollbar-thumb:hover {
                    background: ${theme === 'light' ? '#9ca3af' : '#6b7280'};
                }
            `}</style>
        </div>
    );
}