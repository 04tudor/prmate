import React, { useState, useEffect } from 'react';
import { FaRobot, FaCog } from 'react-icons/fa';
import { getUserInfo, updateAiPreference } from '../api/user';
import { sendChat } from '../api/chat';
import { AI_MODELS } from '../constants/StringConstants';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * ChatWindow Component - AI Assistant Chat Interface
 *
 * @param {Object} props
 * @param {string} props.theme - Current theme ('light' or 'dark')
 * @param {Object} props.user - User object with preferredAiModel
 * @param {Function} props.onUserUpdate - Callback when user preferences are updated
 * @param {Function} props.onError - Callback for error handling
 */
export default function ChatWindow({ theme, user, onUserUpdate, onError }) {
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
    const [isTyping, setIsTyping] = useState(false);
    const [chatSettingsOpen, setChatSettingsOpen] = useState(false);

    const aiModels = AI_MODELS;

    useEffect(() => {
        if (chatMessages.length > 0) {
            localStorage.setItem('chatMessages', JSON.stringify(chatMessages));
        }
    }, [chatMessages]);

    const handleAiModelChange = async (e) => {
        const selectedModel = e.target.value;
        if (!selectedModel) return;

        const selected = aiModels.find((m) => m.model === selectedModel);
        if (!selected) return;

        try {
            await updateAiPreference(selected.ai, selected.model);
            const updatedUser = await getUserInfo();
            if (onUserUpdate) {
                onUserUpdate(updatedUser);
            }
        } catch (err) {
            console.error('Update AI failed:', err);
            if (onError) {
                onError(
                    err.message?.includes('JSON')
                        ? 'Backend returned unexpected format (text instead of JSON)'
                        : 'Could not update AI model'
                );
            }
        }
    };

    const handleSend = async () => {
        const text = chatInput.trim();

        if (!text) {
            return;
        }

        if (!user?.preferredAiModel) {
            console.warn('No preferred AI model selected');
            setChatMessages((prev) => [
                ...prev,
                { sender: 'ai', text: 'Please select an AI model in settings.' },
            ]);
            return;
        }

        setChatMessages((prev) => [...prev, { sender: 'user', text }]);
        setChatInput('');
        setIsTyping(true);

        const cleanHistory = chatMessages
            .filter((m) => m?.text && typeof m.text === 'string' && m.text.trim().length > 0)
            .map((m) => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                content: m.text.trim(),
            }));

        cleanHistory.push({ role: 'user', content: text });

        try {
            const aiReply = await sendChat(
                user.preferredAiModel.ai,
                user.preferredAiModel.model,
                cleanHistory
            );
            setChatMessages((prev) => [...prev, { sender: 'ai', text: aiReply }]);
        } catch (err) {
            console.error('Chat error:', err);
            let errorMsg = 'Error communicating with AI. Please try again.';
            if (err.message.includes('400') && err.message.includes('non-empty content')) {
                errorMsg = 'Error: empty message detected in conversation. Please try again.';
            }
            setChatMessages((prev) => [...prev, { sender: 'ai', text: errorMsg }]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleClearChat = () => {
        setChatMessages([]);
        localStorage.removeItem('chatMessages');
    };

    return (
        <>
            {/* Floating Chat Button */}
            <button
                className={`fixed bottom-8 right-8 z-50 w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 hover:scale-110 ${
                    theme === 'light'
                        ? 'bg-gradient-to-br from-indigo-600 to-purple-600'
                        : 'bg-gradient-to-br from-indigo-700 to-purple-800'
                } text-white`}
                onClick={() => setChatOpen(!chatOpen)}
                title="Chat with AI Assistant"
                aria-label="Open AI chat"
            >
                <FaRobot size={24} className="sm:hidden" />
                <FaRobot size={28} className="hidden sm:block" />
            </button>

            {/* Chat Window */}
            {chatOpen && (
                <div
                    className={`fixed bottom-24 sm:bottom-28 right-4 sm:right-8 z-50 w-[calc(100vw-2rem)] sm:w-96 h-[500px] rounded-2xl shadow-2xl flex flex-col overflow-hidden border backdrop-blur-xl ${
                        theme === 'light'
                            ? 'bg-white/95 border-gray-200'
                            : 'bg-gray-950/95 border-gray-800'
                    }`}
                >
                    {/* Header */}
                    <div
                        className={`px-4 sm:px-6 py-4 flex justify-between items-center font-bold text-base sm:text-lg ${
                            theme === 'light'
                                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white'
                                : 'bg-gradient-to-r from-indigo-700 to-purple-800 text-white'
                        }`}
                    >
                        <span>AI Assistant</span>

                        <div className="flex items-center gap-2 sm:gap-3">
                            {chatMessages.length > 0 && (
                                <button
                                    onClick={handleClearChat}
                                    className="text-xs sm:text-sm hover:opacity-80 transition px-2 sm:px-3 py-1 rounded bg-white/20 hover:bg-white/30"
                                    title="Clear chat history"
                                >
                                    Clear
                                </button>
                            )}

                            <button
                                onClick={() => setChatSettingsOpen(!chatSettingsOpen)}
                                className="hover:bg-white/20 p-2 rounded transition"
                                title="Chat settings"
                            >
                                <FaCog
                                    className={`text-base sm:text-lg transition-transform ${
                                        chatSettingsOpen ? 'rotate-90' : ''
                                    }`}
                                />
                            </button>

                            <button
                                onClick={() => setChatOpen(false)}
                                className="text-xl sm:text-2xl hover:opacity-80 transition"
                                title="Close chat"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    {/* Settings Panel */}
                    {chatSettingsOpen && (
                        <div
                            className={`p-4 border-b ${
                                theme === 'light'
                                    ? 'bg-blue-50 border-blue-200'
                                    : 'bg-gray-800 border-gray-700'
                            }`}
                        >
                            <label
                                className={`block text-sm font-medium mb-2 ${
                                    theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                                }`}
                            >
                                AI Model
                            </label>
                            <select
                                value={user?.preferredAiModel?.model || ''}
                                onChange={handleAiModelChange}
                                className={`w-full px-3 py-2 rounded-lg border ${
                                    theme === 'light'
                                        ? 'bg-white border-gray-300 text-black'
                                        : 'bg-gray-900 border-gray-600 text-white'
                                } focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm`}
                            >
                                <option value="">Select AI Model</option>
                                {aiModels.map((m) => (
                                    <option key={m.id} value={m.model}>
                                        {m.label} ({m.ai})
                                    </option>
                                ))}
                            </select>

                            {user?.preferredAiModel && (
                                <p
                                    className={`text-xs mt-2 ${
                                        theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                    }`}
                                >
                                    Current: {user.preferredAiModel.ai} / {user.preferredAiModel.model}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Messages Area */}
                    <div
                        className={`flex-1 p-3 sm:p-5 overflow-y-auto space-y-4 ${
                            theme === 'light' ? 'bg-gray-50/90' : 'bg-gray-900/60'
                        }`}
                    >
                        {chatMessages.length === 0 ? (
                            <div
                                className={`text-center py-8 ${
                                    theme === 'light' ? 'text-gray-500' : 'text-gray-400'
                                }`}
                            >
                                <FaRobot size={40} className="mx-auto mb-3 opacity-50" />
                                <p className="text-sm">Start a conversation with your AI assistant</p>
                            </div>
                        ) : (
                            chatMessages.map((msg, i) => (
                                <div
                                    key={i}
                                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    <div
                                        className={`max-w-[85%] sm:max-w-[80%] rounded-2xl px-3 sm:px-5 py-3 prose prose-sm shadow-sm ${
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
                                <div
                                    className={`max-w-[80%] rounded-2xl px-5 py-3 shadow-sm ${
                                        theme === 'light' ? 'bg-gray-200/90' : 'bg-gray-800/80'
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <div className="flex gap-1">
                                            <span
                                                className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                                                style={{ animationDelay: '0ms' }}
                                            />
                                            <span
                                                className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                                                style={{ animationDelay: '150ms' }}
                                            />
                                            <span
                                                className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                                                style={{ animationDelay: '300ms' }}
                                            />
                                        </div>
                                        <span
                                            className={`text-sm italic ${
                                                theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                            }`}
                                        >
                                            typing...
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Input Area */}
                    <div
                        className={`border-t p-3 sm:p-4 flex gap-2 sm:gap-3 ${
                            theme === 'light'
                                ? 'bg-white border-gray-200'
                                : 'bg-gray-950 border-gray-800'
                        }`}
                    >
                        <input
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && !isTyping && handleSend()}
                            disabled={isTyping}
                            placeholder={isTyping ? 'AI is typing...' : 'Type your message...'}
                            className={`flex-1 rounded-xl px-3 sm:px-4 py-2 sm:py-3 focus:outline-none focus:ring-2 transition text-sm sm:text-base ${
                                theme === 'light'
                                    ? 'bg-gray-100 border border-gray-300 focus:ring-indigo-500'
                                    : 'bg-gray-900 border border-gray-700 focus:ring-indigo-600'
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                        />
                        <button
                            onClick={handleSend}
                            disabled={!chatInput.trim() || isTyping}
                            className={`px-4 sm:px-6 rounded-xl font-medium transition text-sm sm:text-base ${
                                theme === 'light'
                                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-gray-400'
                                    : 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-gray-600'
                            } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                            {isTyping ? (
                                <span className="flex items-center gap-2">
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                                    <span className="hidden sm:inline">...</span>
                                </span>
                            ) : (
                                'Send'
                            )}
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}