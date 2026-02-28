import React, { useEffect, useState, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Link } from 'react-router-dom';
import { FaCheckCircle, FaSearch , } from 'react-icons/fa';
import { getUserInfo } from '../api/user';
import { getMyRepositories, getRepositoryByFullName, updateRepositoryConfig, updateAllRepositoriesConfig } from '../api/repository';
import { RepositoryConfigDto, DEFAULT_REVIEW_ASPECTS } from '../dto/RepositoryConfigDto';
import Switch from 'react-switch';
import { getAllAiModels, addAiModel, deleteAiModel, getUserApiKeys, saveApiKey, deleteApiKey } from '../api/chat';
import { Trash2 ,ChevronDown } from 'lucide-react';
import {
    activateWebhookToken,
    deleteAllInactiveWebhookTokens,
    disableWebhookToken,
    enableWebhookToken,
    getActiveWebhookToken
} from "../api/webhook";
import AppLayout from "../components/AppLayout";
import Footer from "../components/Footer";
import {PROVIDERS} from "../constants/StringConstants"

const providers = PROVIDERS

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
    const [providersCollapsed, setProvidersCollapsed] = useState(false);
    const [editingKeyProvider, setEditingKeyProvider] = useState(null);
    const [keyInputValue, setKeyInputValue] = useState('');
    const [savingKey, setSavingKey] = useState(false);

    const { theme, setTheme } = useTheme();
    const didFetchRef = useRef(false);

    const [aiModels, setAiModels] = useState([]);
    const [showAddModel, setShowAddModel] = useState(false);
    const [newModelAi, setNewModelAi] = useState('');
    const [newModelModel, setNewModelModel] = useState('');
    const [newModelLabel, setNewModelLabel] = useState('');
    const [addModelLoading, setAddModelLoading] = useState(false);
    const [deletingModelId, setDeletingModelId] = useState(null);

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

                const models = await getAllAiModels();
                setAiModels(models);

                const keys = await getUserApiKeys();
                setApiKeys(keys);

                if (repos.length > 0) {
                    await loadRepositoryConfig(repos[0].fullName);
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
            const keys = await getUserApiKeys();
            setApiKeys(keys);
        } catch (err) {
            console.error('Failed to load API keys:', err);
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
            setSelectedAiModel(config.aiModelDto || null);
            setReviewEnabled(config.reviewEnabled || false);

            if (config.reviewAspects && config.reviewAspects.length > 0) {
                const customAspects = config.reviewAspects.filter(a => !DEFAULT_REVIEW_ASPECTS.includes(a));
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
            setAspectWarningPopup({ visible: true, message: 'This aspect already exists!' });
            setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
            return;
        }

        setAllReviewAspects([...allReviewAspects, aspectToAdd]);
        setSelectedAspects([...selectedAspects, aspectToAdd]);
        setNewAspect('');
    };

    const handleRemoveCustomAspect = (aspectToRemove) => {
        if (DEFAULT_REVIEW_ASPECTS.includes(aspectToRemove)) return;

        const updatedSelected = selectedAspects.filter(a => a !== aspectToRemove);
        if (updatedSelected.length === 0) {
            setAspectWarningPopup({ visible: true, message: 'You must keep at least one aspect!' });
            setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
            return;
        }

        setAllReviewAspects(allReviewAspects.filter(a => a !== aspectToRemove));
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
                setAspectWarningPopup({ visible: true, message: 'You must keep at least one aspect!' });
                setTimeout(() => setAspectWarningPopup({ visible: false, message: null }), 3000);
                return;
            }
        } else {
            updatedAspects = [...selectedAspects, aspect];
        }
        updatedAspects = updatedAspects.sort((a, b) => allReviewAspects.indexOf(a) - allReviewAspects.indexOf(b));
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
                aiModelDto: selectedAiModel ? { ai: selectedAiModel.ai, model: selectedAiModel.model } : null,
                reviewAspects: selectedAspects,
                reviewEnabled: reviewEnabled,
                pushReviewEnabled: repoConfig?.pushReviewEnabled ?? true,
                prReviewEnabled: repoConfig?.prReviewEnabled ?? true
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

    const handleAddModel = async () => {
        if (!newModelAi.trim() || !newModelModel.trim() || !newModelLabel.trim()) return;
        setAddModelLoading(true);
        try {
            await addAiModel(newModelAi.trim(), newModelModel.trim(), newModelLabel.trim());
            setAiModels(await getAllAiModels());
            setNewModelAi('');
            setNewModelModel('');
            setNewModelLabel('');
            setShowAddModel(false);
            setSuccessMessage('AI model added successfully!');
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err) {
            setError(err.message || 'Failed to add AI model');
            setTimeout(() => setError(null), 3000);
        } finally {
            setAddModelLoading(false);
        }
    };

    const handleDeleteModel = async (id) => {
        if (!window.confirm('Are you sure you want to delete this AI model?')) return;
        setDeletingModelId(id);
        try {
            await deleteAiModel(id);
            setAiModels(await getAllAiModels());
            setSuccessMessage('AI model deleted successfully!');
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err) {
            setError(err.message || 'Failed to delete AI model');
            setTimeout(() => setError(null), 3000);
        } finally {
            setDeletingModelId(null);
        }
    };

    const handleSaveKey = async (providerId, providerLabel) => {
        if (!keyInputValue.trim()) return;
        setSavingKey(true);
        try {
            await saveApiKey(providerId, keyInputValue);
            await loadApiKeys();
            setKeyInputValue('');
            setEditingKeyProvider(null);
            setSuccessMessage(`${providerLabel} API key saved!`);
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err) {
            setError(`Failed to save key: ${err.message}`);
            setTimeout(() => setError(null), 3000);
        } finally {
            setSavingKey(false);
        }
    };

    const handleDeleteKey = async (providerId, providerLabel) => {
        if (!window.confirm(`Delete your ${providerLabel} API key?`)) return;
        setSavingKey(true);
        try {
            await deleteApiKey(providerId);
            await loadApiKeys();
            setEditingKeyProvider(null);
            setSuccessMessage(`${providerLabel} API key deleted!`);
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err) {
            setError(`Failed to delete key: ${err.message}`);
            setTimeout(() => setError(null), 3000);
        } finally {
            setSavingKey(false);
        }
    };

    const inputCls = `px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
        theme === 'light'
            ? 'bg-white border-gray-300 text-black focus:border-blue-500 focus:ring-blue-500/30'
            : 'bg-gray-800 border-gray-600 text-white focus:border-purple-500 focus:ring-purple-500/30'
    }`;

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
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}
            <AppLayout user={user} theme={theme} onThemeChange={setTheme} onError={setError}>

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
                            theme === 'light' ? 'text-blue-600 hover:text-blue-500' : 'text-purple-600 hover:text-purple-500'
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

                    {/* AI Keys + Models */}
                    <div className={`mb-6 rounded-2xl border ${
                        theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'
                    }`}>
                        <div
                            className="flex items-center justify-between p-4 sm:p-5 cursor-pointer"
                            onClick={() => setProvidersCollapsed(!providersCollapsed)}
                        >
                            <div className="flex items-center gap-3">
                                <h3 className="text-lg font-bold">AI Providers</h3>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                    theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'
                                }`}>{aiModels.length} models</span>
                            </div>
                            <div className="flex items-center gap-2">
                                {!providersCollapsed && (
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setShowAddModel(!showAddModel); }}
                                        className={`text-xs font-medium px-2.5 py-1 rounded-lg transition ${
                                            showAddModel
                                                ? theme === 'light' ? 'bg-gray-200 text-gray-700' : 'bg-gray-700 text-gray-300'
                                                : theme === 'light' ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-purple-600 hover:bg-purple-700 text-white'
                                        }`}
                                    >
                                        {showAddModel ? 'Cancel' : '+ Model'}
                                    </button>
                                )}
                                <ChevronDown
                                    size={16}
                                    className={`transition-transform duration-200 ${providersCollapsed ? '' : 'rotate-180'} ${
                                        theme === 'light' ? 'text-gray-700' : 'text-gray-200'
                                    }`}
                                />
                            </div>
                        </div>

                        {!providersCollapsed && (
                            <div className="px-4 sm:px-5 pb-4 sm:pb-5 space-y-3">

                                {/* Add Model Form */}
                                {showAddModel && (
                                    <div className={`p-3 rounded-xl border border-dashed ${
                                        theme === 'light' ? 'bg-gray-50 border-gray-300' : 'bg-gray-900/40 border-gray-600'
                                    }`}>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                            <select value={newModelAi} onChange={(e) => setNewModelAi(e.target.value)} className={inputCls}>
                                                <option value="">Select Provider</option>
                                                {providers.map((p) => (
                                                    <option key={p.id} value={p.aiKey}>{p.label}</option>
                                                ))}
                                            </select>
                                            <input
                                                type="text"
                                                placeholder="Model ID (e.g. claude-opus-4-6)"
                                                value={newModelModel}
                                                onChange={(e) => setNewModelModel(e.target.value)}
                                                className={inputCls}
                                            />
                                            <input
                                                type="text"
                                                placeholder="Label (e.g. Claude Opus 4.6)"
                                                value={newModelLabel}
                                                onChange={(e) => setNewModelLabel(e.target.value)}
                                                onKeyDown={(e) => e.key === 'Enter' && handleAddModel()}
                                                className={inputCls}
                                            />
                                        </div>
                                        <button
                                            onClick={handleAddModel}
                                            disabled={addModelLoading || !newModelAi.trim() || !newModelModel.trim() || !newModelLabel.trim()}
                                            className={`mt-2 w-full py-1.5 rounded-lg text-sm font-medium transition ${
                                                theme === 'light' ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-purple-600 hover:bg-purple-700 text-white'
                                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                                        >
                                            {addModelLoading ? 'Adding...' : 'Add Model'}
                                        </button>
                                    </div>
                                )}

                                {providers.map((provider) => {
                                    const providerModels = aiModels.filter(m => m.ai === provider.aiKey);
                                    const existingKey = apiKeys.find(k => k.provider === provider.id);
                                    const isEditingKey = editingKeyProvider === provider.id;

                                    return (
                                        <div key={provider.id} className={`rounded-xl border ${
                                            theme === 'light' ? 'border-gray-200 bg-gray-50/60' : 'border-gray-700/60 bg-gray-900/30'
                                        }`}>
                                            <div className="flex items-center justify-between px-3 py-2.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-bold">{provider.label}</span>
                                                    <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${
                                                        existingKey
                                                            ? theme === 'light' ? 'bg-green-100 text-green-700' : 'bg-green-900/30 text-green-400'
                                                            : theme === 'light' ? 'bg-red-100 text-red-600'    : 'bg-red-900/30 text-red-400'
                                                    }`}>
                                                        {existingKey ? '✓ Key Configured' : 'No Key Configured'}
                                                    </span>
                                                    <span className={`text-xs ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`}>
                                                        {providerModels.length} model{providerModels.length !== 1 ? 's' : ''}
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        setEditingKeyProvider(isEditingKey ? null : provider.id);
                                                        setKeyInputValue('');
                                                    }}
                                                    className={`text-xs px-2 py-1 rounded-lg transition ${
                                                        isEditingKey
                                                            ? theme === 'light' ? 'bg-gray-200 text-gray-600' : 'bg-gray-700 text-gray-300'
                                                            : theme === 'light' ? 'text-blue-600 hover:bg-blue-50' : 'text-purple-400 hover:bg-purple-900/20'
                                                    }`}
                                                >
                                                    {isEditingKey ? 'Cancel' : existingKey ? 'Update key' : 'Add key'}
                                                </button>
                                            </div>

                                            {isEditingKey && (
                                                <div className={`mx-3 mb-3 p-2.5 rounded-lg border ${
                                                    theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-gray-600'
                                                }`}>
                                                    <div className="flex gap-2">
                                                        <input
                                                            type="password"
                                                            value={keyInputValue}
                                                            onChange={(e) => setKeyInputValue(e.target.value)}
                                                            placeholder={provider.placeholder}
                                                            onKeyDown={(e) => e.key === 'Enter' && handleSaveKey(provider.id, provider.label)}
                                                            className={`flex-1 px-3 py-1.5 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 ${
                                                                theme === 'light'
                                                                    ? 'bg-gray-50 border-gray-300 text-black focus:border-blue-500 focus:ring-blue-500/30'
                                                                    : 'bg-gray-900 border-gray-600 text-white focus:border-purple-500 focus:ring-purple-500/30'
                                                            }`}
                                                        />
                                                        <button
                                                            onClick={() => handleSaveKey(provider.id, provider.label)}
                                                            disabled={savingKey || !keyInputValue.trim()}
                                                            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 transition"
                                                        >
                                                            {savingKey ? '...' : 'Save'}
                                                        </button>
                                                        {existingKey && (
                                                            <button
                                                                onClick={() => handleDeleteKey(provider.id, provider.label)}
                                                                disabled={savingKey}
                                                                className={`px-3 py-1.5 rounded-lg text-sm transition disabled:opacity-50 ${
                                                                    theme === 'light' ? 'text-red-500 hover:bg-red-50' : 'text-red-400 hover:bg-red-900/20'
                                                                }`}
                                                            >
                                                                Delete
                                                            </button>
                                                        )}
                                                    </div>
                                                    <p className={`text-xs mt-1.5 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`}>
                                                        {provider.helpText}
                                                    </p>
                                                </div>
                                            )}

                                            {providerModels.length > 0 && (
                                                <div className="mx-3 mb-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
                                                    {providerModels.map((m) => (
                                                        <div
                                                            key={m.id}
                                                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg ${
                                                                theme === 'light' ? 'bg-white hover:bg-gray-100' : 'bg-gray-800/60 hover:bg-gray-700/60'
                                                            } transition`}
                                                        >
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-xs font-medium truncate">{m.label}</p>
                                                                <code className={`text-xs truncate block ${
                                                                    theme === 'light' ? 'text-gray-400' : 'text-gray-500'
                                                                }`}>{m.model}</code>
                                                            </div>
                                                            <button
                                                                onClick={() => handleDeleteModel(m.id)}
                                                                disabled={deletingModelId === m.id}
                                                                className="ml-1.5 flex-shrink-0 w-7 h-7 flex items-center justify-center rounded text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 transition disabled:opacity-30"
                                                                title="Delete"
                                                            >
                                                                {deletingModelId === m.id ? '…' : <Trash2 size={15} />}
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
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
                                <div className="flex flex-wrap items-center gap-6 mb-4">
                                    <label className="flex items-center gap-3 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={reviewEnabled}
                                            onChange={(e) => setReviewEnabled(e.target.checked)}
                                            className="h-5 w-5 rounded"
                                        />
                                        <span className="text-base font-medium">Enable AI Review</span>
                                    </label>

                                    <label className={`flex items-center gap-3 cursor-pointer ${!reviewEnabled ? 'opacity-40' : ''}`}>
                                        <input
                                            type="checkbox"
                                            checked={repoConfig?.pushReviewEnabled ?? true}
                                            onChange={(e) => setRepoConfig(prev => ({ ...prev, pushReviewEnabled: e.target.checked }))}
                                            disabled={!reviewEnabled}
                                            className="h-5 w-5 rounded"
                                        />
                                        <span className="text-base font-medium">Push</span>
                                    </label>

                                    <label className={`flex items-center gap-3 cursor-pointer ${!reviewEnabled ? 'opacity-40' : ''}`}>
                                        <input
                                            type="checkbox"
                                            checked={repoConfig?.prReviewEnabled ?? true}
                                            onChange={(e) => setRepoConfig(prev => ({ ...prev, prReviewEnabled: e.target.checked }))}
                                            disabled={!reviewEnabled}
                                            className="h-5 w-5 rounded"
                                        />
                                        <span className="text-base font-medium">Pull Request</span>
                                    </label>
                                </div>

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
                                    {providers.map((provider) => {
                                        const providerModels = aiModels.filter(m => m.ai === provider.aiKey);
                                        if (providerModels.length === 0) return null;
                                        const hasKey = apiKeys.some(k => k.provider === provider.id);
                                        return (
                                            <optgroup key={provider.id} label={`${provider.label}${hasKey ? '' : ' (no API key)'}`}>
                                                {providerModels.map((model) => (
                                                    <option key={model.id} value={model.model} disabled={!hasKey}>
                                                        {model.label}{!hasKey ? ' — key required' : ''}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        );
                                    })}
                                </select>
                                {selectedAiModel && !apiKeys.some(k => {
                                    const provider = providers.find(p => p.aiKey === selectedAiModel.ai);
                                    return provider && k.provider === provider.id;
                                }) && (
                                    <p className="mt-1.5 text-xs text-red-500">
                                         The selected model's provider has no API key configured.
                                    </p>
                                )}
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
                                            if (e.key === 'Enter' && newAspect.trim()) handleAddCustomAspect();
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
                            <div className={`mt-4 flex items-center justify-between px-4 py-3 rounded-xl border ${
                                theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-gray-900/40 border-gray-700'
                            }`}>
                                <div className="flex items-center gap-3">
                                    <Switch
                                        checked={applyToAll}
                                        onChange={setApplyToAll}
                                        onColor={theme === 'light' ? '#2563eb' : '#7c3aed'}
                                        offColor={theme === 'light' ? '#d1d5db' : '#4b5563'}
                                        uncheckedIcon={false}
                                        checkedIcon={false}
                                        height={20}
                                        width={40}
                                    />
                                    <span className={`text-sm font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
            Apply to all repositories
        </span>
                                </div>
                                {applyToAll && (
                                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                        theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-purple-900/50 text-purple-300'
                                    }`}>
            {repositories.length} repos
        </span>
                                )}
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