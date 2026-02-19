import React, { useEffect, useState, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Link } from 'react-router-dom';
import { FaCheckCircle, FaSearch } from 'react-icons/fa';
import { getUserInfo } from '../api/user';
import { getMyRepositories, getRepositoryByFullName, updateRepositoryConfig, updateAllRepositoriesConfig } from '../api/repository';
import { RepositoryConfigDto, DEFAULT_REVIEW_ASPECTS } from '../dto/RepositoryConfigDto';
import Switch from 'react-switch';
import { AI_MODELS } from "../constants/StringConstants";
import {
    activateWebhookToken,
    deleteAllInactiveWebhookTokens,
    disableWebhookToken,
    enableWebhookToken,
    getActiveWebhookToken
} from "../api/webhook";
import { getUserApiKeys, saveApiKey, deleteApiKey } from '../api/chat';
import AppLayout from "../components/AppLayout";
import Footer from "../components/Footer";

export default function SettingsPage() {
    const [user, setUser] = useState(null);
    const [repositories, setRepositories] = useState([]);
    const [filteredRepositories, setFilteredRepositories] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedRepo, setSelectedRepo] = useState(null);
    const [repoConfig, setRepoConfig] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [applyToAll, setApplyToAll] = useState(false);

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

    const { theme, setTheme } = useTheme();
    const didFetchRef = useRef(false);

    const aiModels = AI_MODELS;

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function load() {
            try {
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
        if (!applyToAll && !selectedRepo) {
            setError('No repository selected.');
            setTimeout(() => setError(null), 3000);
            return;
        }

        setIsSaving(true);
        setError(null);

        try {
            const configDto = new RepositoryConfigDto({
                aiModel: selectedAiModel ? {
                    ai: selectedAiModel.ai,
                    model: selectedAiModel.model
                } : null,
                reviewAspects: selectedAspects,
                reviewEnabled: reviewEnabled
            });

            if (applyToAll) {
                await updateAllRepositoriesConfig(configDto.toJSON());
                setSuccessMessage(`Configuration applied to all ${repositories.length} repositories!`);
            } else {
                await updateRepositoryConfig(selectedRepo.id, configDto.toJSON());
                setSuccessMessage('Configuration saved successfully!');
            }
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (e) {
            setError('Error saving configuration.');
            setTimeout(() => setError(null), 3000);
        } finally {
            setIsSaving(false);
        }
    };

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
            <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-blue-50/50 border-blue-200' : 'bg-purple-900/20 border-purple-500/30'}`}>
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                        <h4 className="text-base font-semibold">{provider.name}</h4>
                        {!isEditing && (
                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                existingKey
                                    ? theme === 'light' ? 'bg-green-100 text-green-700' : 'bg-green-900/30 text-green-400'
                                    : theme === 'light' ? 'bg-red-100 text-red-700' : 'bg-red-900/30 text-red-400'
                            }`}>
                                {existingKey ? '✓ Configured' : 'Not configured'}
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
                            className={`w-full px-3 py-2.5 rounded-lg border text-sm font-mono ${
                                theme === 'light'
                                    ? 'bg-white border-gray-300 text-black focus:border-blue-500 focus:ring-blue-500/30'
                                    : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500 focus:ring-purple-500/30'
                            } focus:outline-none focus:ring-2`}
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
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                                    theme === 'light'
                                        ? 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                                        : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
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
                                <div className={`px-3 py-2.5 rounded-lg font-mono text-sm ${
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

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                <span className="ml-2">Loading Settings...</span>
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
            {/*
             * AppLayout gestionează sidebar + header + margin-left.
             */}
            <AppLayout
                user={user}
                theme={theme}
                onThemeChange={setTheme}
                onError={setError}
            >

            {/* Success Popup */}
            {successMessage && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${
                    theme === 'light' ? 'bg-white/90' : 'bg-black/90'
                } border ${
                    theme === 'light' ? 'border-black/10' : 'border-white/10'
                } rounded-lg shadow-xl p-4 z-[9999] animate-fade-in`}>
                    <div className="flex items-center justify-center gap-3">
                        <FaCheckCircle size={20} className={theme === 'light' ? 'text-blue-400' : 'text-purple-400'} />
                        <span>{successMessage}</span>
                    </div>
                </div>
            )}

            {/* Error Popup */}
            {error && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${
                    theme === 'light' ? 'bg-white/90' : 'bg-black/90'
                } border border-red-500 rounded-lg shadow-xl p-4 z-[9999] animate-fade-in text-center`}>
                    <span className="text-red-500">{error}</span>
                </div>
            )}

            {/* Aspect Warning Popup */}
            {aspectWarningPopup.visible && (
                <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 ${
                    theme === 'light' ? 'bg-white/90' : 'bg-black/90'
                } border border-orange-500 rounded-lg shadow-xl p-4 z-[9999] animate-fade-in text-center`}>
                    <span className="text-orange-500">{aspectWarningPopup.message}</span>
                </div>
            )}


            {/* Main Content */}
            <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                    <h2 className="text-2xl font-bold">Settings</h2>
                    <Link
                        to="/dashboard"
                        className={`text-sm font-medium ${
                            theme === 'light'
                                ? 'text-blue-600 hover:text-blue-500'
                                : 'text-purple-600 hover:text-purple-500'
                        } underline-offset-2 hover:underline`}
                    >
                         Back to Dashboard
                    </Link>
                </div>

                {/* Webhook Configuration */}
                <div className={`mb-6 p-4 sm:p-6 rounded-2xl border ${
                    theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                }`}>
                    <h3 className="text-xl font-bold mb-4">Webhook Configuration</h3>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                        <div className="flex items-center gap-3">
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
                        </div>

                        <div className="flex items-center gap-3 flex-wrap">
                            {webhookEnabled && (
                                <button
                                    onClick={() => setShowActivateInput(!showActivateInput)}
                                    className={`text-sm ${theme === 'light' ? 'text-blue-600 hover:text-blue-800' : 'text-purple-400 hover:text-purple-300'} underline`}
                                >
                                    {showActivateInput ? 'Hide' : 'Activate token'}
                                </button>
                            )}
                            <button
                                onClick={handleDeleteAllInactive}
                                disabled={deletingInactive}
                                className={`text-sm ${theme === 'light' ? 'text-red-600 hover:text-red-700' : 'text-red-400 hover:text-red-300'} ${deletingInactive ? 'opacity-50' : ''}`}
                            >
                                {deletingInactive ? 'Deleting...' : 'Delete inactive'}
                            </button>
                        </div>
                    </div>

                    {webhookEnabled && token && (
                        <div className={`p-3 rounded-lg border ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-gray-900/50 border-gray-700'} mb-4`}>
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-sm">Active Token:</span>
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <code
                                        className={`px-2.5 py-1 rounded cursor-pointer transition font-mono text-xs break-all flex-1 ${
                                            theme === 'light' ? 'bg-black/10 hover:bg-black/20' : 'bg-black/60 hover:bg-black/80'
                                        }`}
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

                    {showActivateInput && webhookEnabled && (
                        <div className={`mb-4 p-4 border border-dashed rounded-lg ${theme === 'light' ? 'bg-gray-50' : 'bg-gray-900/40'}`}>
                            <label className="block text-sm font-medium mb-2">Existing token (UUID):</label>
                            <div className="flex gap-3">
                                <input
                                    type="text"
                                    value={specificTokenInput}
                                    onChange={(e) => {
                                        setSpecificTokenInput(e.target.value.trim());
                                        setActivateError(null);
                                    }}
                                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                                    className={`flex-1 px-3 py-2 rounded-lg border text-sm font-mono ${
                                        theme === 'light'
                                            ? 'bg-white border-gray-300 focus:border-blue-500 focus:ring-blue-500/30'
                                            : 'bg-gray-800 border-gray-600 focus:border-purple-500 focus:ring-purple-500/30'
                                    } focus:outline-none focus:ring-2`}
                                />
                                <button
                                    onClick={handleActivateSpecificToken}
                                    disabled={activateLoading || !isValidTokenFormat(specificTokenInput)}
                                    className={`px-5 py-2 rounded-lg text-sm font-medium ${
                                        theme === 'light' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-purple-600 hover:bg-purple-700'
                                    } text-white disabled:opacity-50`}
                                >
                                    {activateLoading ? 'Activating...' : 'Activate'}
                                </button>
                            </div>
                            {activateError && <p className="mt-2 text-xs text-red-500">{activateError}</p>}
                        </div>
                    )}
                </div>

                {/* API Keys Configuration */}
                <div className={`mb-6 p-4 sm:p-6 rounded-2xl border ${
                    theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                }`}>
                    <h3 className="text-xl font-bold mb-4">API Keys</h3>
                    <p className={`text-sm mb-4 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                        Configure your API keys for different AI providers
                    </p>

                    {apiKeysLoading ? (
                        <div className="flex items-center justify-center py-8">
                            <div className={`animate-spin rounded-full h-6 w-6 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`}></div>
                            <span className="ml-2">Loading API keys...</span>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <ApiKeyProvider provider={{ id: 'CHATGPT', name: 'OpenAI', placeholder: 'sk-...', helpText: 'Get your API key from platform.openai.com' }} />
                            <ApiKeyProvider provider={{ id: 'ANTHROPIC', name: 'Anthropic', placeholder: 'sk-ant-...', helpText: 'Get your API key from console.anthropic.com' }} />
                            <ApiKeyProvider provider={{ id: 'GEMINI', name: 'Google Gemini', placeholder: 'AIza...', helpText: 'Get your API key from aistudio.google.com' }} />
                        </div>
                    )}
                </div>

                {/* Repository Configuration */}
                <div className={`mb-6 p-4 sm:p-6 rounded-2xl border ${
                    theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                }`}>
                    <h3 className="text-xl font-bold mb-4">Repository Configuration</h3>

                    {/* Repository Selection */}
                    <div className="mb-6">
                        <div className="flex flex-col sm:flex-row gap-3 mb-3">
                            <div className="relative flex-1">
                                <FaSearch className={`absolute left-3 top-1/2 -translate-y-1/2 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
                                <input
                                    type="text"
                                    placeholder="Search repositories..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className={`w-full pl-10 pr-4 py-2.5 rounded-lg border ${
                                        theme === 'light'
                                            ? 'bg-white border-gray-300 text-black focus:border-blue-500 focus:ring-blue-500/30'
                                            : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500 focus:ring-purple-500/30'
                                    } focus:outline-none focus:ring-2 text-sm`}
                                />
                            </div>
                            <select
                                value={selectedRepo?.fullName || ''}
                                onChange={(e) => handleRepositoryChange(e.target.value)}
                                className={`flex-1 px-4 py-2.5 rounded-lg border ${
                                    theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'
                                } focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm`}
                            >
                                <option value="">Select repository</option>
                                {filteredRepositories.map((repo) => (
                                    <option key={repo.id} value={repo.fullName}>
                                        {repo.fullName}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {searchQuery && filteredRepositories.length === 0 && (
                            <p className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                No repositories found matching "{searchQuery}"
                            </p>
                        )}
                    </div>

                    {selectedRepo && (
                        <>
                            {/* AI Model */}
                            <div className="mb-6">
                                <label className="flex items-center gap-3 cursor-pointer mb-4">
                                    <input
                                        type="checkbox"
                                        checked={reviewEnabled}
                                        onChange={(e) => setReviewEnabled(e.target.checked)}
                                        className="h-5 w-5 rounded"
                                    />
                                    <span className="text-base font-medium">Enable AI Review</span>
                                </label>

                                <select
                                    value={selectedAiModel?.model || ''}
                                    onChange={(e) => {
                                        const selected = aiModels.find(m => m.model === e.target.value);
                                        setSelectedAiModel(selected || null);
                                    }}
                                    disabled={!reviewEnabled}
                                    className={`w-full px-4 py-3 rounded-lg border ${
                                        theme === 'light' ? 'bg-white border-gray-300 text-black' : 'bg-gray-800 border-gray-600 text-white'
                                    } focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50`}
                                >
                                    <option value="">Select AI Model</option>
                                    {aiModels.map((model) => (
                                        <option key={model.id} value={model.model}>
                                            {model.label} ({model.ai})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Review Aspects */}
                            <div className="mb-6">
                                <h4 className="text-lg font-semibold mb-3">Review Aspects</h4>

                                <div className="flex gap-2 mb-4">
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
                                                ? 'bg-white border-gray-300 text-black focus:border-blue-500 focus:ring-blue-500/30'
                                                : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500 focus:ring-purple-500/30'
                                        } focus:outline-none focus:ring-2`}
                                    />
                                    <button
                                        onClick={handleAddCustomAspect}
                                        disabled={!newAspect.trim()}
                                        className={`px-4 py-2 rounded-lg font-medium text-sm transition ${
                                            theme === 'light'
                                                ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white'
                                                : 'bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 text-white'
                                        }`}
                                    >
                                        Add
                                    </button>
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
                                                        className="h-5 w-5 rounded"
                                                    />
                                                    <span className={`ml-3 text-sm ${isCustom ? 'italic' : ''}`}>
                                                        {aspect} {isCustom && <span className="text-xs opacity-60">(custom)</span>}
                                                    </span>
                                                </label>
                                                {isCustom && (
                                                    <button
                                                        onClick={() => handleRemoveCustomAspect(aspect)}
                                                        className="text-red-500 hover:text-red-600"
                                                        title="Remove"
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Apply to All Toggle */}
                            <div className={`mt-6 p-5 rounded-2xl border ${
                                theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                            }`}>
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <h4 className={`font-bold text-base ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                            Apply to All Repositories
                                        </h4>
                                        <p className={`text-sm mt-1 ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                                            {applyToAll
                                                ? `Will be applied to all ${repositories.length} repositories`
                                                : 'Will only apply to the selected repository'
                                            }
                                        </p>
                                    </div>
                                    <Switch
                                        checked={applyToAll}
                                        onChange={setApplyToAll}
                                        onColor={theme === 'light' ? '#2563eb' : '#7c3aed'}
                                        offColor={theme === 'light' ? '#d1d5db' : '#4b5563'}
                                        uncheckedIcon={false}
                                        checkedIcon={false}
                                        height={24}
                                        width={48}
                                    />
                                </div>
                            </div>

                            {/* Save Button */}
                            <div className="flex justify-center mt-6">
                                <button
                                    onClick={handleSaveConfiguration}
                                    disabled={isSaving || (!applyToAll && !selectedRepo)}
                                    className={`px-8 py-3 rounded-xl font-semibold transition shadow-lg flex items-center gap-3
            disabled:opacity-50 disabled:cursor-not-allowed
            ${theme === 'light'
                                        ? 'bg-blue-600 hover:bg-blue-500 text-white'
                                        : 'bg-purple-600 hover:bg-purple-500 text-white'
                                    }`}
                                >
                                    {isSaving ? (
                                        <>
                                            <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white" />
                                            {applyToAll ? 'Applying to All...' : 'Saving...'}
                                        </>
                                    ) : (
                                        applyToAll
                                            ? `Apply to All ${repositories.length} Repositories`
                                            : 'Save Configuration'
                                    )}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </main>

                <Footer theme={theme} user={user} />

            </AppLayout>
        </div>
    );
}