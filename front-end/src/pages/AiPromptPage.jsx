import React, { useEffect, useState } from 'react';
import { useNavigate , Link } from 'react-router-dom';
import {getUserInfo, logoutUser} from '../api/user';
import {
    getAllPrompts,
    getPromptsByKey,
    createPrompt,
    updatePrompt,
    activatePrompt,
    deletePrompt
} from '../api/prompts';
import { useTheme } from '../contexts/ThemeContext';
import { FaSun, FaMoon, FaPlus, FaSave, FaTrash, FaToggleOn } from 'react-icons/fa';
import { Menu, X, ArrowLeft } from 'lucide-react';
import { PROMPT_KEY } from '../constants/StringConstants';

const PROMPT_KEYS = PROMPT_KEY;

export default function PromptsPage() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [prompts, setPrompts] = useState([]);
    const [selectedPromptKey, setSelectedPromptKey] = useState('review_system_prompt');
    const [selectedPrompt, setSelectedPrompt] = useState(null);
    const [editMode, setEditMode] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    const [formData, setFormData] = useState({
        promptTemplate: '',
        description: '',
        isActive: false
    });

    const navigate = useNavigate();
    const { theme, setTheme } = useTheme();

    useEffect(() => {
        async function fetchUser() {
            try {
                const u = await getUserInfo();
                if (u && u.username) {
                    setUser(u);
                } else {
                    navigate('/login');
                }
            } catch (err) {
                console.log('Not logged in');
                navigate('/login');
            } finally {
                setLoading(false);
            }
        }
        fetchUser();
    }, [navigate]);

    useEffect(() => {
        if (user) {
            loadPrompts();
        }
    }, [user, selectedPromptKey]);

    useEffect(() => {
        document.body.className = theme === 'light' ? 'bg-white text-black' : 'bg-black text-white';
    }, [theme]);

    const loadPrompts = async () => {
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
    };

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

    const handleLogout = async () => {
        try {
            await logoutUser();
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
            <div className={`fixed inset-0 ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} flex items-center justify-center`}>
                <div className="animate-pulse text-3xl sm:text-4xl md:text-5xl font-bold">
                    Loading Prompt Settings...
                </div>
            </div>
        );
    }

    return (
        <div className={`relative min-h-screen ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden font-['Gabarito']`}>
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x"></div>
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70"></div>
                </div>
            )}

            {/* Navigation */}
            <nav className={`relative z-50 px-4 sm:px-8 py-4 sm:py-6 flex justify-between items-center`}>
                <div className="flex items-center space-x-4">
                    <button
                        onClick={() => navigate('/user')}
                        className={`p-2 rounded-full ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-gray-800'} transition-colors`}
                    >
                        <ArrowLeft size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />
                    </button>
                    <h1 className={`text-2xl sm:text-3xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'} tracking-wider`}>
                        AI Prompts Manager
                    </h1>
                </div>

                <div className="hidden sm:flex items-center space-x-6">
                    <div className="flex space-x-2">
                        <button
                            onClick={() => handleThemeToggle('light')}
                            className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'} transition-colors`}
                            title="Light Theme"
                        >
                            <FaSun size={20} />
                        </button>
                        <button
                            onClick={() => handleThemeToggle('dark')}
                            className={`p-2 rounded-full ${theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300 hover:bg-blue-500'} transition-colors`}
                            title="Dark Theme"
                        >
                            <FaMoon size={20} />
                        </button>
                    </div>
                    {user && (
                        <div className="flex items-center space-x-4">
                            <Link to="/user" className="flex-shrink-0">
                            {user.avatar ? (
                                <img
                                    src={user.avatar}
                                    alt="User avatar"
                                    className={`w-10 h-10 rounded-full object-cover border-2 ${theme === 'light' ? 'border-blue-600' : 'border-purple-600'}`}
                                />
                            ) : (
                                <div className={`w-10 h-10 ${theme === 'light' ? 'bg-blue-600' : 'bg-purple-600'} text-white rounded-full flex items-center justify-center text-lg font-bold`}>
                                    {user.name?.[0]?.toUpperCase() || user.username[0].toUpperCase()}
                                </div>
                            )}
                            </Link>
                            <button onClick={handleLogout} className={`px-4 py-2 border ${theme === 'light' ? 'border-blue-600 hover:bg-blue-600 text-black hover:text-white' : 'border-purple-600 hover:bg-purple-600 text-white'} rounded-full transition-colors`}>
                                Logout
                            </button>
                        </div>
                    )}
                </div>

                <button className="sm:hidden p-2" onClick={toggleMenu}>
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
                    <button className="self-end p-2" onClick={toggleMenu}>
                        <X size={24} className={theme === 'light' ? 'text-black' : 'text-white'} />
                    </button>
                    <div className="flex flex-col space-y-4 flex-grow items-center">
                        <div className="flex space-x-2">
                            <button
                                onClick={() => handleThemeToggle('light')}
                                className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300'} transition-colors`}
                            >
                                <FaSun size={20} />
                            </button>
                            <button
                                onClick={() => handleThemeToggle('dark')}
                                className={`p-2 rounded-full ${theme === 'dark' ? 'bg-gray-800 text-white' : 'bg-blue-600 text-gray-300'} transition-colors`}
                            >
                                <FaMoon size={20} />
                            </button>
                        </div>
                        {user && (
                            <button onClick={() => { handleLogout(); toggleMenu(); }} className={`w-full px-4 py-2 border ${theme === 'light' ? 'border-blue-600 hover:bg-blue-600' : 'border-purple-600 hover:bg-purple-600'} rounded-full transition-colors`}>
                                Logout
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {menuOpen && (
                <div className="sm:hidden fixed inset-0 bg-black/50 z-40" onClick={toggleMenu}></div>
            )}

            {/* Main Content */}
            <main className="relative z-40 container mx-auto px-4 sm:px-8 py-8 sm:py-12">
                {/* Error/Success Messages */}
                {error && (
                    <div className="mb-6 p-4 bg-red-500/20 border border-red-500 rounded-lg text-red-300">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="mb-6 p-4 bg-green-500/20 border border-green-500 rounded-lg text-green-300">
                        {success}
                    </div>
                )}

                {/* Prompt Type Selector */}
                <div className="mb-8">
                    <label className={`block text-lg font-semibold mb-3 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                        Select Prompt Type
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                        {PROMPT_KEYS.map((promptType) => (
                            <button
                                key={promptType.key}
                                onClick={() => handlePromptKeyChange(promptType.key)}
                                className={`px-4 py-3 rounded-xl font-medium transition-all text-left ${
                                    selectedPromptKey === promptType.key
                                        ? theme === 'light'
                                            ? 'bg-blue-600 text-white shadow-lg'
                                            : 'bg-purple-600 text-white shadow-lg'
                                        : theme === 'light'
                                            ? 'bg-gray-200 text-black hover:bg-gray-300'
                                            : 'bg-gray-800 text-white hover:bg-gray-700'
                                }`}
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

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Prompts List */}
                    <div className={`lg:col-span-1 ${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-3xl p-6 shadow-2xl`}>
                        <div className="flex justify-between items-center mb-6">
                            <h2 className={`text-xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                Available Prompts
                            </h2>
                            <button
                                onClick={handleNewPrompt}
                                className={`p-2 rounded-full ${theme === 'light' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-purple-600 hover:bg-purple-500'} text-white transition-colors`}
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
                    <div className={`lg:col-span-2 ${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-3xl p-6 sm:p-8 shadow-2xl`}>
                        <div className="flex justify-between items-center mb-6">
                            <h2 className={`text-2xl font-bold ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                                {editMode ? (selectedPrompt ? 'Edit Prompt' : 'Create New Prompt') : 'Prompt Details'}
                            </h2>
                            <div className="flex space-x-2">
                                {!editMode && selectedPrompt && (
                                    <>
                                        <button
                                            onClick={() => setEditMode(true)}
                                            className={`px-4 py-2 rounded-full font-medium transition-all ${
                                                theme === 'light' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-purple-600 hover:bg-purple-500 text-white'
                                            }`}
                                        >
                                            Edit
                                        </button>
                                        {!selectedPrompt.isActive && (
                                            <button
                                                onClick={handleActivate}
                                                className={`p-2 rounded-full ${theme === 'light' ? 'bg-green-600 hover:bg-green-500' : 'bg-green-700 hover:bg-green-600'} text-white transition-colors`}
                                                title="Activate Prompt"
                                            >
                                                <FaToggleOn size={20} />
                                            </button>
                                        )}
                                        <button
                                            onClick={handleDelete}
                                            className={`p-2 rounded-full ${theme === 'light' ? 'bg-red-600 hover:bg-red-500' : 'bg-red-700 hover:bg-red-600'} text-white transition-colors`}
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
                                    <div className={`px-4 py-3 rounded-xl border ${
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
                                        className={`w-full px-4 py-3 rounded-xl border ${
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
                                        className={`w-full px-4 py-3 rounded-xl border ${
                                            theme === 'light'
                                                ? 'bg-white border-gray-300 text-black'
                                                : 'bg-gray-800 border-gray-600 text-white'
                                        } ${editMode ? '' : 'opacity-70 cursor-not-allowed'} focus:outline-none focus:ring-2 ${
                                            theme === 'light' ? 'focus:ring-blue-500' : 'focus:ring-purple-500'
                                        } font-mono text-sm`}
                                        placeholder="Enter prompt template"
                                    />
                                    <p className={`mt-2 text-xs ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                                        Use %s for placeholders (e.g., AI name, username)
                                    </p>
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
                                            className={`flex-1 px-6 py-3 rounded-full font-medium transition-all flex items-center justify-center space-x-2 ${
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
                                            className={`px-6 py-3 rounded-full font-medium transition-all ${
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

            <footer className={`relative z-10 ${theme === 'light' ? 'bg-white/70' : 'bg-black/70'} backdrop-blur-lg border-t border-${theme === 'light' ? 'black/10' : 'white/10'} py-8 mt-16`}>
                <div className="container mx-auto px-6 sm:px-10 text-center">
                    <div className={`text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                        © {new Date().getFullYear()} Code Review Hub. All rights reserved.
                    </div>
                </div>
            </footer>

            {/* Custom Styles */}
            <style jsx global>{`
                @keyframes gradient-x {
                    0%, 100% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                }
                .animate-gradient-x {
                    background-size: 200% 200%;
                    animation: gradient-x 15s ease infinite;
                }
            `}</style>
        </div>
    );
}