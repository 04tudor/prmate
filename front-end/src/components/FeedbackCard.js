import React, { useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { exportFeedbackPdf } from '../api/feedback';
import { ChevronDown, ChevronUp, RotateCw, GitPullRequest, GitCommitHorizontal, Calendar, Download } from 'lucide-react';


export function FeedbackCard({
                                 feedback,
                                 theme,
                                 isCollapsed,
                                 onToggleCollapse,
                                 isRetrying,
                                 onRetry,
                                 hideRetry = false
                             }) {
    const contentRef = useRef(null);

    useEffect(() => {
        if (!contentRef.current) return;
        if (isCollapsed) {
            contentRef.current.style.maxHeight = '0px';
        } else {
            contentRef.current.style.maxHeight = 'none';
            const height = contentRef.current.scrollHeight;
            contentRef.current.style.maxHeight = `${height}px`;
        }
    }, [isCollapsed, feedback]);

    const isProjectType = feedback.isProjectAnalysis() || feedback.isProjectAudit();
    const repoFullName = feedback.repository?.fullName;
    const isGithubAuthor = /^\d+$/.test(String(feedback.prAuthorUuid || '').trim());
    const prBaseUrl = isGithubAuthor ? 'https://github.com' : 'https://bitbucket.org';

    const handleExportPdf = async (e) => {
        e.stopPropagation();
        try {
            await exportFeedbackPdf(feedback.id);
        } catch (error) {
            console.error('Export PDF error:', error);
        }
    };


    return (
        <div className={`${theme === 'light' ? 'bg-white/60' : 'bg-black/60'} border ${theme === 'light' ? 'border-black/10' : 'border-white/10'} rounded-2xl p-4`}>
            <div className="flex items-center justify-between">
                <div className="feedback-header-container flex items-center justify-between w-full">

                    {/* Desktop title: date on left */}
                    <span className={`desktop-title font-semibold flex items-center gap-2 ${theme === 'light' ? 'text-blue-500' : 'text-purple-400'}`}>
                        <Calendar size={16} />
                        {feedback.getFormattedDate()} {feedback.getFormattedTime()}
                    </span>

                    {/* Mobile title: PR link before "by @username", fallback to getDisplayTitle */}
                    <div className="mobile-title-container flex flex-col items-start">
                        <span className={`mobile-title font-semibold ${theme === 'light' ? 'text-blue-500' : 'text-purple-400'} flex items-center gap-2`}>
                            {feedback.isPullRequest() && feedback.prId && repoFullName
                                ? <>
                                    <a
                                        href={isGithubAuthor
                                            ? `${prBaseUrl}/${repoFullName}/pull/${feedback.prId}`
                                            : `${prBaseUrl}/${repoFullName}/pull-requests/${feedback.prId}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="hover:underline"
                                        onClick={e => e.stopPropagation()}
                                    >
                                        PR #{feedback.prId}
                                    </a>
                                    {' '}by @{feedback.prAuthorUsername}
                                </>
                                : feedback.getDisplayTitle()
                            }
                        </span>
                    </div>

                    {/* Type badge with Bitbucket links */}
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ml-2 flex items-center gap-1 ${
                        isProjectType
                            ? theme === 'light' ? 'bg-green-100 text-green-700' : 'bg-green-900/40 text-green-300'
                            : feedback.isPush()
                                ? theme === 'light' ? 'bg-orange-100 text-orange-700' : 'bg-orange-900/40 text-orange-300'
                                : theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-blue-900/40 text-blue-300'
                    }`}>
            {!isProjectType && (
                feedback.isPush() ? <GitCommitHorizontal size={14} /> : <GitPullRequest size={14} />
            )}
                        {isProjectType ? 'Project' : feedback.isPush() ? 'Push' : 'PR'}
          </span>

                    {/* Status badge for FAILED */}
                    {feedback.isFailed() && (
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ml-2 ${
                            theme === 'light' ? 'bg-red-100 text-red-700' : 'bg-red-900/40 text-red-300'
                        }`}>
               FAILED
            </span>
                    )}

                    {/* Repository name */}
                    <span className={`feedback-repo text-sm ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'} ml-2 truncate`}>
            {feedback.getRepositoryName()}
          </span>
                    <button
                        onClick={handleExportPdf}
                        className={`ml-2 p-2 rounded transition ${theme === 'light' ? 'text-blue-600 hover:bg-blue-100' : 'text-purple-300 hover:bg-purple-900/40'}`}
                        title="Export as PDF"
                        aria-label="Export as PDF"
                    >
                        <Download size={16} />
                    </button>
                    {feedback.isFailed() && !hideRetry && (
                        <button
                            onClick={() => onRetry(feedback.id)}
                            disabled={isRetrying}
                            className={`ml-2 p-2 rounded transition ${
                                isRetrying
                                    ? 'bg-gray-400 cursor-not-allowed'
                                    : theme === 'light'
                                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                                        : 'bg-purple-600 text-white hover:bg-purple-700'
                            }`}
                            title="Retry failed feedback"
                        >
                            {isRetrying ? (
                                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white" />
                            ) : (
                                <RotateCw size={16} />
                            )}
                        </button>
                    )}

                    {/* Collapse toggle  */}
                    <button
                        onClick={() => onToggleCollapse(feedback.id)}
                        className={`p-2 ${theme === 'light' ? 'text-blue-700 hover:text-blue-500' : 'text-purple-600 hover:text-purple-500'}`}
                    >
                        {isCollapsed ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
                    </button>
                </div>
            </div>

            {/* Content — maxHeight gestionat exclusiv de useEffect */}
            <div
                ref={contentRef}
                className="overflow-hidden transition-all duration-300 ease-in-out"
            >
                <div className={`text-sm mb-2 mt-3 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    {feedback.getDetailLine()}
                </div>

                <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                        p: ({ node, ...props }) => (
                            <p className={`${theme === 'light' ? 'text-black/90' : 'text-white/90'}`} {...props} />
                        )
                    }}
                >
                    {feedback.comment}
                </ReactMarkdown>
            </div>
        </div>
    );
}

export default FeedbackCard;