
export const AI_MODELS = [
    { id: 1, ai: 'ChatGPT', model: 'gpt-5.2', label: 'GPT-5.2' },
    { id: 2, ai: 'ChatGPT', model: 'gpt-5.2-chat-latest', label: 'GPT-5.2 Latest' },
    { id: 3, ai: 'ChatGPT', model: 'gpt-4o-mini', label: 'GPT-4o-mini' },
    { id: 4, ai: 'ChatGPT', model: 'gpt-4o', label: 'GPT-4o' },
    { id: 5, ai: 'Anthropic', model: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5' },
    { id: 6, ai: 'Anthropic', model: 'claude-opus-4-5-20251101', label: 'Claude Opus 4.5' },
    { id: 7, ai: 'Anthropic', model: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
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


export const getAiModelByValue = (modelValue) => {
    return AI_MODELS.find(m => m.model === modelValue) || null;
};