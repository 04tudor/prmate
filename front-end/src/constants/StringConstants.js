
export const PROVIDERS = [
    { id: 'ANTHROPIC', label: 'Anthropic', aiKey: 'Anthropic', placeholder: 'sk-ant-...', helpText: 'console.anthropic.com' },
    { id: 'CHATGPT',   label: 'OpenAI',    aiKey: 'ChatGPT',   placeholder: 'sk-...',     helpText: 'platform.openai.com'   },
    { id: 'GEMINI',    label: 'Gemini',    aiKey: 'Gemini',    placeholder: 'AIza...',    helpText: 'aistudio.google.com'   },
];

export const PROMPT_KEY = [
    { key: 'chat_system_prompt', label: 'Chat System Prompt', description: 'Main system prompt for chat conversations' },
    { key: 'review_system_prompt', label: 'Review System Prompt', description: 'Main system prompt for code reviews' },
    { key: 'review_aspects_prompt', label: 'Review Aspects Prompt', description: 'Format for aspect-based review sections' },
    { key: 'review_score_prompt', label: 'Review Score Prompt', description: 'Instructions for final score section' },
    { key: 'review_inline_comments_prompt', label: 'Inline Comments Prompt', description: 'Format for inline code comments' },
    { key: 'project_analysis_prompt', label: 'Project Analysis', description: 'Prompt for analyzing project' },
    { key: 'project_audit_prompt', label: 'Project Audit', description: 'Prompt for audit of a project' }

];
export const SUPPORT_EMAIL = 'jcode@jcode.solutions';

export const FEEDBACK_TYPES = ['PR_REVIEW', 'PUSH_REVIEW', 'PROJECT_ANALYSIS', 'PROJECT_AUDIT'];
export const STATUSES = ['PROCESSING', 'COMPLETED', 'FAILED'];