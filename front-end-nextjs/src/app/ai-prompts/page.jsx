'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {getUserInfo} from '../../api/user';
import {
    getPromptsByKey,
    createPrompt,
    updatePrompt,
    activatePrompt,
    deletePrompt
} from '../../api/prompts';
import { useTheme } from '../../contexts/ThemeContext';
import {  FaPlus, FaSave, FaTrash, FaToggleOn } from 'react-icons/fa';
import { PROMPT_KEY } from '../../constants/StringConstants';
import AppLayout from '../../components/AppLayout';
import Footer from "../../components/Footer";

const PROMPT_KEYS = PROMPT_KEY;

export default function PromptsPage() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [prompts, setPrompts] = useState([]);
    const [selectedPromptKey, setSelectedPromptKey] = useState('review_prompt');
    const [selectedPrompt, setSelectedPrompt] = useState(null);
    const [editMode, setEditMode] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    const [formData, setFormData] = useState({
        promptTemplate: '',
        description: '',
        isActive: false
    });

    const router = useRouter();
    const { theme, setTheme } = useTheme();

    const userIsSuperAdmin = (userData) => {
        if (!userData) return false;
        if (typeof userData.isSuperAdmin === 'function') {
            return userData.isSuperAdmin();
        }
        return Array.isArray(userData.roles)
            && (userData.roles.includes('ROLE_SUPER_ADMIN') || userData.roles.includes('SUPER_ADMIN'));
    };

    useEffect(() => {
        async function fetchUser() {
            try {
                const u = await getUserInfo();
                if (!u || !u.username) {
                    router.push('/dashboard');
                    return;
                }

                if (!userIsSuperAdmin(u)) {
                    setError('Access denied. Super admin privileges required.');
                    setTimeout(() => router.push('/dashboard'), 2000);
                    return;
                }

                setUser(u);
            } catch (err) {
                console.log('Not logged in');
                router.push('/dashboard');
            } finally {
                setLoading(false);
            }
        }
        fetchUser();
    }, [router]);

    const loadPrompts = useCallback(async () => {
        try {
            const data = await getPromptsByKey(selectedPromptKey);

            const promptsArray = Array.isArray(data) ? data : [];
            setPrompts(promptsArray);

            const activePrompt = promptsArray.find(p => p.isActive);
            if (activePrompt) {
                setSelectedPrompt(activePrompt);
                setFormData({
                    promptTemplate: activePrompt.promptTemplate,
                    description: activePrompt.description,
                    isActive: activePrompt.isActive
                });
            } else if (promptsArray.length > 0) {
                setSelectedPrompt(promptsArray[0]);
                setFormData({
                    promptTemplate: promptsArray[0].promptTemplate,
                    description: promptsArray[0].description,
                    isActive: promptsArray[0].isActive
                });
            } else {
                setSelectedPrompt(null);
                setFormData({ promptTemplate: '', description: '', isActive: false });
            }
        } catch (err) {
            console.error('Error loading prompts:', err);
            setError('Failed to load prompts: ' + err.message);
            setPrompts([]);
        }
    }, [selectedPromptKey]);

    useEffect(() => {
        if (user) {
            loadPrompts();
        }
    }, [user, loadPrompts]);

    useEffect(() => {
        document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
    }, [theme]);

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme && ['light', 'dark'].includes(savedTheme)) {
            setTheme(savedTheme);
        } else {
            setTheme('dark');
        }
    }, [setTheme]);

    const handlePromptKeyChange = (key) => {
        setSelectedPromptKey(key);
        setSelectedPrompt(null);
        setEditMode(false);
        setError(null);
        setSuccess(null);
    };

    const handlePromptSelect = (prompt) => {
        setSelectedPrompt(prompt);
        setFormData({
            promptTemplate: prompt.promptTemplate,
            description: prompt.description,
            isActive: prompt.isActive
        });
        setEditMode(false);
        setError(null);
        setSuccess(null);
    };

    const handleInputChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSave = async () => {
        try {
            setError(null);
            if (editMode && selectedPrompt) {
                await updatePrompt(selectedPrompt.id, {
                    promptTemplate: formData.promptTemplate,
                    description: formData.description,
                    isActive: formData.isActive
                });
                setSuccess('Prompt updated successfully!');
            } else {
                await createPrompt({
                    promptKey: selectedPromptKey,
                    promptTemplate: formData.promptTemplate,
                    description: formData.description,
                    isActive: formData.isActive
                });
                setSuccess('Prompt created successfully!');
            }
            setEditMode(false);
            loadPrompts();
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError('Failed to save prompt: ' + err.message);
        }
    };

    const handleDelete = async () => {
        if (!selectedPrompt) return;
        if (!window.confirm('Are you sure you want to delete this prompt?')) return;

        try {
            setError(null);
            await deletePrompt(selectedPrompt.id);
            setSuccess('Prompt deleted successfully!');
            setSelectedPrompt(null);
            setFormData({ promptTemplate: '', description: '', isActive: false });
            loadPrompts();
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError('Failed to delete prompt: ' + err.message);
        }
    };

    const handleActivate = async () => {
        if (!selectedPrompt) return;

        try {
            setError(null);
            await activatePrompt(selectedPrompt.id);
            setSuccess('Prompt activated successfully!');
            loadPrompts();
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError('Failed to activate prompt: ' + err.message);
        }
    };

    const handleNewPrompt = () => {
        setSelectedPrompt(null);
        setFormData({ promptTemplate: '', description: '', isActive: false });
        setEditMode(true);
        setError(null);
        setSuccess(null);
    };

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${
                theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
            }`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${
                    theme === 'light'
                        ? 'border-t-2 border-b-2 border-blue-600'
                        : 'border-t-2 border-b-2 border-purple-600'
                }`}></div>
                <span className="ml-2">Loading Prompt Settings...</span>
            </div>
        );
    }

    return (
        <div className={`relative min-h-screen ${
            theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'
        } overflow-hidden font-['Gabarito'] flex flex-col`}>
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

                {/* Main Content */}
                <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                        <h2 className="text-2xl font-bold">AI Prompts Manager</h2>
                        <Link
                            href="/dashboard"
                            className={`text-sm font-medium ${
                                theme === 'light'
                                    ? 'text-blue-600 hover:text-blue-500'
                                    : 'text-purple-600 hover:text-purple-500'
                            } underline-offset-2 hover:underline`}
                        >
                            Back to Dashboard
                        </Link>
                    </div>

                    {/* Error/Success Messages */}
                    {error && (
                        <div className={`mb-6 p-4 rounded-xl ${theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-400'} border ${theme === 'light' ? 'border-red-300' : 'border-red-700'}`}>
                            {error}
                        </div>
                    )}
                    {success && (
                        <div className={`mb-6 p-4 rounded-xl ${theme === 'light' ? 'bg-green-100 text-green-800' : 'bg-green-900/30 text-green-400'} border ${theme === 'light' ? 'border-green-300' : 'border-green-700'}`}>
                            {success}
                        </div>
                    )}

                    {/* Prompt Type Selector */}
                    <div className="mb-6">
                        <label className={`block text-lg font-semibold mb-3 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                            Select Prompt Type
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                            {PROMPT_KEYS.map((promptType) => (
                                <button
                                    key={promptType.key}
                                    onClick={() => handlePromptKeyChange(promptType.key)}
                                    className={`px-4 py-3 rounded-xl font-medium transition-all text-left shadow-lg ${
                                        selectedPromptKey === promptType.key
                                            ? theme === 'light'
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-purple-600 text-white'
                                            : theme === 'light'
                                                ? 'bg-white/60 border border-black/10 text-black hover:bg-white/80'
                                                : 'bg-black/60 border border-white/10 text-white hover:bg-black/80'
                                    } backdrop-blur-md`}
                                    title={promptType.description}
                                >
                                    <div className="font-bold text-sm mb-1">{promptType.label}</div>
                                    <div className={`text-xs ${selectedPromptKey === promptType.key ? 'text-white/80' : theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                        {promptType.description}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Prompts List */}
                        <div className={`lg:col-span-1 ${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 shadow-xl`}>
                            <div className="flex justify-between items-center mb-6">
                                <h2 className={`text-xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                    Available Prompts
                                </h2>
                                <button
                                    onClick={handleNewPrompt}
                                    className={`p-2 rounded-lg ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-purple-600 hover:bg-purple-500'} text-white transition-colors shadow-lg`}
                                    title="Create New Prompt"
                                >
                                    <FaPlus size={18} />
                                </button>
                            </div>

                            <div className="space-y-3 max-h-[500px] overflow-y-auto">
                                {!prompts || prompts.length === 0 ? (
                                    <p className={`text-center ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'} py-8`}>
                                        No prompts found
                                    </p>
                                ) : (
                                    prompts.map(prompt => (
                                        <button
                                            key={prompt.id}
                                            onClick={() => handlePromptSelect(prompt)}
                                            className={`w-full text-left p-4 rounded-xl transition-all ${
                                                selectedPrompt?.id === prompt.id
                                                    ? theme === 'light'
                                                        ? 'bg-blue-100 border-2 border-blue-600'
                                                        : 'bg-purple-900/50 border-2 border-purple-600'
                                                    : theme === 'light'
                                                        ? 'bg-gray-100 hover:bg-gray-200 border-2 border-transparent'
                                                        : 'bg-gray-800/50 hover:bg-gray-700/50 border-2 border-transparent'
                                            }`}
                                        >
                                            <div className="flex justify-between items-start mb-2">
                                            <span className={`font-semibold ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                                {prompt.description}
                                            </span>
                                                {prompt.isActive && (
                                                    <span className={`px-2 py-1 text-xs rounded-full ${theme === 'light' ? 'bg-green-200 text-green-800' : 'bg-green-900 text-green-300'}`}>
                                                    Active
                                                </span>
                                                )}
                                            </div>
                                            <p className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'} line-clamp-2`}>
                                                {prompt.promptTemplate.substring(0, 100)}...
                                            </p>
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Prompt Editor */}
                        <div className={`lg:col-span-2 ${theme === 'light' ? 'bg-white/60 border-black/10' : 'bg-black/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 sm:p-8 shadow-xl`}>
                            <div className="flex justify-between items-center mb-6">
                                <h2 className={`text-2xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                    {editMode ? (selectedPrompt ? 'Edit Prompt' : 'Create New Prompt') : 'Prompt Details'}
                                </h2>
                                <div className="flex space-x-2">
                                    {!editMode && selectedPrompt && (
                                        <>
                                            <button
                                                onClick={() => setEditMode(true)}
                                                className={`px-4 py-2 rounded-lg font-medium transition-all shadow-lg ${
                                                    theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                                                }`}
                                            >
                                                Edit
                                            </button>
                                            {!selectedPrompt.isActive && (
                                                <button
                                                    onClick={handleActivate}
                                                    className={`p-2 rounded-lg ${theme === 'light' ? 'bg-green-600 hover:bg-green-500' : 'bg-green-700 hover:bg-green-600'} text-white transition-colors shadow-lg`}
                                                    title="Activate Prompt"
                                                >
                                                    <FaToggleOn size={20} />
                                                </button>
                                            )}
                                            <button
                                                onClick={handleDelete}
                                                className={`p-2 rounded-lg ${theme === 'light' ? 'bg-red-600 hover:bg-red-500' : 'bg-red-700 hover:bg-red-600'} text-white transition-colors shadow-lg`}
                                                title="Delete Prompt"
                                            >
                                                <FaTrash size={18} />
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {selectedPrompt || editMode ? (
                                <div className="space-y-6">
                                    {/* Prompt Key Display */}
                                    <div>
                                        <label className={`block text-sm font-semibold mb-2 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                            Prompt Key
                                        </label>
                                        <div className={`px-4 py-3 rounded-lg border ${
                                            theme === 'light'
                                                ? 'bg-gray-100 border-gray-300 text-gray-700'
                                                : 'bg-gray-800/50 border-gray-600 text-gray-300'
                                        } font-mono text-sm`}>
                                            {selectedPromptKey}
                                        </div>
                                    </div>

                                    {/* Description */}
                                    <div>
                                        <label className={`block text-sm font-semibold mb-2 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                            Description
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.description}
                                            onChange={(e) => handleInputChange('description', e.target.value)}
                                            disabled={!editMode}
                                            className={`w-full px-4 py-3 rounded-lg border ${
                                                theme === 'light'
                                                    ? 'bg-white border-gray-300 text-black'
                                                    : 'bg-gray-800 border-gray-600 text-white'
                                            } ${editMode ? '' : 'opacity-70 cursor-not-allowed'} focus:outline-none focus:ring-2 ${
                                                theme === 'light' ? 'focus:ring-blue-500' : 'focus:ring-purple-500'
                                            }`}
                                            placeholder="Enter prompt description"
                                        />
                                    </div>

                                    {/* Prompt Template */}
                                    <div>
                                        <label className={`block text-sm font-semibold mb-2 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                            Prompt Template
                                        </label>
                                        <textarea
                                            value={formData.promptTemplate}
                                            onChange={(e) => handleInputChange('promptTemplate', e.target.value)}
                                            disabled={!editMode}
                                            rows={15}
                                            className={`w-full px-4 py-3 rounded-lg border ${
                                                theme === 'light'
                                                    ? 'bg-white border-gray-300 text-black'
                                                    : 'bg-gray-800 border-gray-600 text-white'
                                            } ${editMode ? '' : 'opacity-70 cursor-not-allowed'} focus:outline-none focus:ring-2 ${
                                                theme === 'light' ? 'focus:ring-blue-500' : 'focus:ring-purple-500'
                                            } font-mono text-sm`}
                                            placeholder="Enter prompt template"
                                        />
                                    </div>

                                    {/* Active Status */}
                                    <div className="flex items-center space-x-3">
                                        <button
                                            onClick={() => editMode && handleInputChange('isActive', !formData.isActive)}
                                            disabled={!editMode}
                                            className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                                                formData.isActive
                                                    ? theme === 'light'
                                                        ? 'bg-blue-600'
                                                        : 'bg-purple-600'
                                                    : 'bg-gray-400'
                                            } ${editMode ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
                                        >
                                        <span
                                            className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                                                formData.isActive ? 'translate-x-7' : 'translate-x-1'
                                            }`}
                                        />
                                        </button>
                                        <span className={`text-sm font-medium ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                        {formData.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                    </div>

                                    {/* Action Buttons */}
                                    {editMode && (
                                        <div className="flex space-x-4 pt-4">
                                            <button
                                                onClick={handleSave}
                                                className={`flex-1 px-6 py-3 rounded-lg font-medium transition-all flex items-center justify-center space-x-2 shadow-lg ${
                                                    theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                                                }`}
                                            >
                                                <FaSave size={18} />
                                                <span>Save Changes</span>
                                            </button>
                                            <button
                                                onClick={() => {
                                                    setEditMode(false);
                                                    if (selectedPrompt) {
                                                        setFormData({
                                                            promptTemplate: selectedPrompt.promptTemplate,
                                                            description: selectedPrompt.description,
                                                            isActive: selectedPrompt.isActive
                                                        });
                                                    } else {
                                                        setFormData({ promptTemplate: '', description: '', isActive: false });
                                                    }
                                                }}
                                                className={`px-6 py-3 rounded-lg font-medium transition-all ${
                                                    theme === 'light'
                                                        ? 'bg-gray-300 hover:bg-gray-400 text-black'
                                                        : 'bg-gray-700 hover:bg-gray-600 text-white'
                                                }`}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className={`flex items-center justify-center h-64 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                    <p className="text-lg">Select a prompt from the list or create a new one</p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>

                <Footer theme={theme} user={user} />

            </AppLayout>
        </div>
    );
}
