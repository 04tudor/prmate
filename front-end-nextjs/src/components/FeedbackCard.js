import React, { useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { exportFeedbackPdf } from '../api/feedback';
import { ChevronDown, ChevronUp, RotateCw, GitPullRequest, GitCommitHorizontal, Calendar, Download, AlertTriangle } from 'lucide-react';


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

  const isProjectType = feedback.feedbackType === 'PROJECT_ANALYSIS' || feedback.feedbackType === 'PROJECT_AUDIT';
  const isPush = feedback.feedbackType === 'PUSH_REVIEW';
  const isPR = feedback.feedbackType === 'PR_REVIEW';
  const isFailed = feedback.status === 'FAILED';
  function getFormattedDate() {
    if (!feedback.createdAt) return '';
    const date = new Date(feedback.createdAt);
    return date.toLocaleDateString();
  }
  function getFormattedTime() {
    if (!feedback.createdAt) return '';
    const date = new Date(feedback.createdAt);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  function getDisplayTitle() {
    if (isProjectType) return 'Project Feedback';
    if (isPush) return 'Push Feedback';
    if (isPR) return 'PR Feedback';
    return 'Feedback';
  }
  function getRepositoryName() {
    return feedback.repoFullName || (feedback.repository && feedback.repository.fullName) || '';
  }
  function getDetailLine() {
    let line = '';
    if (feedback.model) line += `Model: ${feedback.model}`;
    if (feedback.rate !== undefined && feedback.rate !== null) line += (line ? ' | ' : '') + `Rate: ${feedback.rate}`;
    if (feedback.status) line += (line ? ' | ' : '') + `Status: ${feedback.status}`;
    return line;
  }
  function getSummaryLine() {
    const prPart = feedback.prId ? `PR #${feedback.prId}` : '';
    const authorPart = feedback.prAuthorUsername ? `by @${feedback.prAuthorUsername}` : '';
    let datePart = '';
    if (feedback.createdAt) {
      const date = new Date(feedback.createdAt);
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      datePart = `${day}.${month}.${year}, ${hours}:${minutes}:${seconds}`;
    }
    const modelPart = typeof feedback.getAiModel === 'function'
        ? feedback.getAiModel()
        : (feedback.model?.trim() || '');
    return [prPart, authorPart, datePart, modelPart].filter(Boolean).join(' · ');
  }
  function getCommitLink() {
    if (!feedback.commitHash || !repoFullName) return null;
    const shortHash = feedback.commitHash.substring(0, 7);
    if (isGithubAuthor) {
      return {
        url: `${prBaseUrl}/${repoFullName}/commit/${feedback.commitHash}`,
        label: `Commit ${shortHash}`
      };
    } else {
      return {
        url: `${prBaseUrl}/${repoFullName}/commits/${feedback.commitHash}`,
        label: `Commit ${shortHash}`
      };
    }
  }

  const repoFullName = getRepositoryName();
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
          <div
              className="feedback-header-container grid items-center w-full gap-2"
              style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) 72px 72px 40px 110px minmax(0,1.45fr) 36px 32px 36px' }}
          >

            {/* Desktop title: date on left */}
            <span className={`desktop-title font-semibold flex items-center gap-2 ${theme === 'light' ? 'text-blue-500' : 'text-purple-400'}`}>
                        <Calendar size={16} />
              {getFormattedDate()} {getFormattedTime()}
                    </span>

            {/* Mobile title: PR link before "by @username", fallback to getDisplayTitle */}
            <div className="mobile-title-container flex flex-col items-start min-w-0">
                        <span className={`mobile-title font-semibold ${theme === 'light' ? 'text-blue-500' : 'text-purple-400'} flex items-center gap-2`}>
                            {isPR && feedback.prId && repoFullName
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
                                : isPush && feedback.commitHash && repoFullName
                                    ? (() => {
                                      const commit = getCommitLink();
                                      return commit ? (
                                          <>
                                            <a
                                                href={commit.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="hover:underline"
                                                onClick={e => e.stopPropagation()}
                                            >
                                              {commit.label}
                                            </a>
                                            {feedback.prAuthorUsername && (
                                                <> by @{feedback.prAuthorUsername}</>
                                            )}
                                          </>
                                      ) : getDisplayTitle();
                                    })()
                                    : getDisplayTitle()
                            }
                        </span>
            </div>

            {/* Type badge with Bitbucket links */}
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 justify-self-start whitespace-nowrap ${
                isProjectType
                    ? theme === 'light' ? 'bg-green-100 text-green-700' : 'bg-green-900/40 text-green-300'
                    : isPush
                        ? theme === 'light' ? 'bg-orange-100 text-orange-700' : 'bg-orange-900/40 text-orange-300'
                        : theme === 'light' ? 'bg-blue-100 text-blue-700' : 'bg-blue-900/40 text-blue-300'
            }`}>
            {!isProjectType && (
                isPush ? <GitCommitHorizontal size={14} /> : <GitPullRequest size={14} />
            )}
              {isProjectType ? 'Project' : isPush ? 'Push' : 'PR'}
          </span>

            {/* Status badge for FAILED */}
            {isFailed && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap justify-self-start ${
                    theme === 'light' ? 'bg-red-100 text-red-700' : 'bg-red-900/40 text-red-300'
                }`}>
               FAILED
            </span>
            )}
            {!isFailed && <span className="invisible text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap justify-self-start">FAILED</span>}

            {feedback.containsCritical ? (
                <span
                    className={`justify-self-start inline-flex items-center justify-center rounded-full p-1.5 ${
                        theme === 'light' ? 'bg-red-100 text-red-700' : 'bg-red-900/40 text-red-300'
                    }`}
                    title="Contains Critical bug"
                    aria-label="Contains Critical bug"
                >
                  <AlertTriangle size={14} />
                </span>
            ) : (
                <span className="invisible justify-self-start inline-flex items-center justify-center rounded-full p-1.5">
                  <AlertTriangle size={14} />
                </span>
            )}

            {/* Inline comments count */}
            {feedback.countInlineComments > 0 && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap justify-self-start ${
                    theme === 'light' ? 'bg-purple-100 text-purple-700' : 'bg-purple-900/40 text-purple-300'
                }`}>
                    {feedback.countInlineComments} comment{feedback.countInlineComments !== 1 ? 's' : ''}
                </span>
            )}
            {!(feedback.countInlineComments > 0) && (
                <span className="invisible text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap justify-self-start">0 comments</span>
            )}

            {/* Repository name */}
            <span className={`feedback-repo text-sm ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'} truncate min-w-0`}>
            {getRepositoryName()}
          </span>
            <button
                onClick={handleExportPdf}
                className={`p-2 rounded transition ${theme === 'light' ? 'text-blue-600 hover:bg-blue-100' : 'text-purple-300 hover:bg-purple-900/40'}`}
                title="Export as PDF"
                aria-label="Export as PDF"
            >
              <Download size={16} />
            </button>
            {isFailed && !hideRetry && (
                <button
                    onClick={() => onRetry(feedback.id)}
                    disabled={isRetrying}
                    className={`p-2 rounded transition ${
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
            {(!isFailed || hideRetry) && <span className="p-2 invisible"><RotateCw size={16} /></span>}

            {/* Collapse toggle  */}
            <button
                onClick={() => onToggleCollapse(feedback.id)}
                className={`p-2 ${theme === 'light' ? 'text-blue-700 hover:text-blue-500' : 'text-purple-600 hover:text-purple-500'}`}
            >
              {isCollapsed ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
            </button>
          </div>
        </div>

        <div
            ref={contentRef}
            className="overflow-hidden transition-all duration-300 ease-in-out"
        >
          <div className={`text-sm mb-2 mt-3 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
            {getSummaryLine()}
          </div>

          <div className="prose dark:prose-invert max-w-none">
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
            >
            {feedback.comment}
            </ReactMarkdown>
          </div>
        </div>
      </div>
  );
}

export default FeedbackCard;




