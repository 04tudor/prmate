export const PROVIDERS = [
  { id: "ANTHROPIC", label: "Anthropic", aiKey: "Anthropic", placeholder: "sk-ant-...", helpText: "console.anthropic.com" },
  { id: "CHATGPT", label: "OpenAI", aiKey: "ChatGPT", placeholder: "sk-...", helpText: "platform.openai.com" },
  { id: "GEMINI", label: "Gemini", aiKey: "Gemini", placeholder: "AIza...", helpText: "aistudio.google.com" },
];

export const PROMPT_KEY = [
  { key: "chat_system_prompt", label: "Chat System Prompt", description: "Main system prompt for chat conversations" },
  { key: "review_prompt", label: "Review Prompt", description: "Main prompt for review findings, structure, and scoring" },
  { key: "review_inline_comments_prompt", label: "Inline Comments Prompt", description: "JSON format rules for inline review comments" },
  { key: "project_analysis_prompt", label: "Project Analysis", description: "Prompt for full-repository bug-finding analysis and synthesis" },
  { key: "project_audit_prompt", label: "Project Audit", description: "Prompt for architecture and readiness audits" },
];

export const SUPPORT_EMAIL = "jcode@jcode.solutions";
export const FEEDBACK_TYPES = ["PR_REVIEW", "PUSH_REVIEW", "PROJECT_ANALYSIS", "PROJECT_AUDIT"];
export const STATUSES = ["PROCESSING", "COMPLETED", "FAILED"];

