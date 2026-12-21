"use client";

import React, {
    useEffect,
    useState,
    useRef,
    useMemo,
    useCallback
} from "react";

import { useTheme } from "@/contexts/ThemeContext";

import { FeedbackCard } from "@/components/FeedbackCard";
import { FeedbackFilters } from "@/components/FeedbackFilters";
import { Pagination, PaginationSimple } from "@/components/Pagination";
import AppLayout from "@/components/AppLayout";
import ChatWindow from "@/components/ChatWindow";
import Footer from "@/components/Footer";

import { getUserInfo } from "@/api/user";
import { retryFailedFeedback } from "@/api/feedback";

import { FaCheckCircle } from "react-icons/fa";

import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import {useFeedbacks} from "@/hooks/useFeedbacks";

export default function DashboardPage() {
    const [user, setUser] = useState(null);
    const [popup, setPopup] = useState({ visible: false, stage: null, prId: null });
    const [collapsedFeedbacks, setCollapsedFeedbacks] = useState({});
    const [retryingFeedbacks, setRetryingFeedbacks] = useState(new Set());
    const [feedbackDetails, setFeedbackDetails] = useState({});

    const { theme, setTheme } = useTheme();

    const didFetchRef = useRef(false);
    const fetchedIdsRef = useRef(new Set());
    const formatUnifiedProgressLabel = useCallback((body) => {
        if (!body) return null;
        const progressIndex = body.progressIndex ?? body.batchIndex ?? body.groupIndex;
        const progressTotal = body.progressTotal ?? body.batchCount ?? body.groupCount;
        if (Number.isFinite(progressIndex) && Number.isFinite(progressTotal) && progressTotal > 0) {
            const pct = Math.max(0, Math.min(100, Math.round((progressIndex / progressTotal) * 100)));
            const label = body.progressLabel || (body.groupIndex ? 'Group' : 'Batch');
            return `${label} ${progressIndex}/${progressTotal} (${pct}%)`;
        }
        if (body.phase) return String(body.phase);
        return null;
    }, []);

    const formatProgressLabel = useCallback((body) => {
        if (!body) return null;
        if (body.batchIndex && body.batchCount) {
            const pct = Math.max(0, Math.min(100, Math.round((body.batchIndex / body.batchCount) * 100)));
            return `Batch ${body.batchIndex}/${body.batchCount} · ${pct}%`;
        }
        if (body.phase) return String(body.phase);
        return null;
    }, []);

    const {
        feedbacks,
        allRepositories,
        allAuthors,
        loading,
        error,
        currentPage,
        totalPages,
        totalElements,
        pageSize,
        hasNext,
        hasPrevious,
        selectedRepo,
        selectedAuthor,
        selectedType,
        searchId,
        initialize,
        refresh,
        nextPage,
        previousPage,
        changePageSize,
        updateFilters,
        getGroupedFeedbacks,
        setError,
        fetchFeedbackDetails,
    } = useFeedbacks();

    const availableRepos = useMemo(
        () => ["all", ...allRepositories],
        [allRepositories]
    );

    const prAndPushFeedbacks = useMemo(
        () =>
            feedbacks.filter(
                (fb) =>
                    fb.feedbackType !== "PROJECT_ANALYSIS" &&
                    fb.feedbackType !== "PROJECT_AUDIT"
            ),
        [feedbacks]
    );

    const grouped = useMemo(() => {
        const allGrouped = getGroupedFeedbacks();
        return Object.fromEntries(
            Object.entries(allGrouped)
                .map(([repo, items]) => [
                    repo,
                    items.filter(
                        (fb) =>
                            fb.feedbackType !== "PROJECT_ANALYSIS" &&
                            fb.feedbackType !== "PROJECT_AUDIT"
                    ),
                ])
                .filter(([, items]) => items.length > 0)
        );
    }, [getGroupedFeedbacks]);

    useEffect(() => {
        if (didFetchRef.current) return;
        didFetchRef.current = true;

        async function load() {
            try {
                const u = await getUserInfo();
                setUser(u);

                if (!u?.username) {
                    setError("Could not identify your username.");
                    return;
                }

                await initialize({ selectedType: "PR_AND_PUSH" });
            } catch (e) {
                console.error(e);
            }
        }

        load();
    }, [initialize, setError]);

    useEffect(() => {
        const savedTheme = localStorage.getItem("theme");
        setTheme(savedTheme && ["light", "dark"].includes(savedTheme) ? savedTheme : "dark");
    }, [setTheme]);

    useEffect(() => {
        localStorage.setItem("theme", theme);
        document.body.className =
            theme === "light" ? "bg-white text-black" : "bg-black text-white";
    }, [theme]);

    useEffect(() => {
        if (!user || error || loading) return;

        const client = new Client({
            webSocketFactory: () =>
                new SockJS(`${process.env.NEXT_PUBLIC_BACKEND_URL}/ws-feedback`, null, {
                    transports: ["websocket", "xhr-streaming", "xhr-polling"],
                }),
            reconnectDelay: 5000,
            heartbeatIncoming: 4000,
            heartbeatOutgoing: 4000,
            debug: (str) => {
                if (str.includes("ERROR") || str.includes("Exception")) console.error("[STOMP error]", str);
            },
        });

        client.onConnect = () => {
            client.subscribe(`/topic/feedback/${user.username}`, async (msg) => {
                try {
                    const body = JSON.parse(msg.body);

                    if (body.stage && body.status !== "Done") {
                        setPopup({ visible: true, stage: body.stage, prId: null, progress: formatUnifiedProgressLabel(body) || formatProgressLabel(body) });
                    } else if (body.status === "Done") {
                        await refresh();

                        if (body.feedbackId) {
                            setRetryingFeedbacks((prev) => {
                                const s = new Set(prev);
                                s.delete(body.feedbackId);
                                return s;
                            });
                        }

                        setPopup({ visible: true, stage: "Done", prId: body.prId || null, progress: null });

                        setTimeout(() => {
                            setPopup({ visible: false, stage: null, prId: null });
                        }, 3000);
                    }
                } catch (err) {
                    console.error("WebSocket message error:", err);
                }
            });
        };

        client.onStompError = (frame) => {
            console.error("STOMP Error:", frame.headers?.message);
            setError("WebSocket connection error. Please refresh the page.");
        };

        client.activate();

        return () => client.deactivate();
    }, [user, error, loading, refresh, setError, formatProgressLabel, formatUnifiedProgressLabel]);

    const handleRetryFeedback = async (feedbackId) => {
        try {
            setRetryingFeedbacks((prev) => new Set([...prev, feedbackId]));
            await retryFailedFeedback(feedbackId);

            setPopup({
                visible: true,
                stage: "Retry started - processing...",
                prId: null,
            });

            setTimeout(() => {
                setPopup({ visible: false, stage: null, prId: null });
            }, 3000);
        } catch (err) {
            console.error(err);

            setError(err.message || "Failed to retry feedback");

            setRetryingFeedbacks((prev) => {
                const s = new Set(prev);
                s.delete(feedbackId);
                return s;
            });

            setPopup({ visible: true, stage: `Retry failed: ${err.message}`, prId: null });
            setTimeout(() => {
                setPopup({ visible: false, stage: null, prId: null });
                setError(null);
            }, 3000);
        }
    };

    const handleExpand = useCallback(
        async (feedbackId) => {
            setCollapsedFeedbacks((prev) => {
                const isCollapsed = prev[feedbackId] ?? true;

                if (isCollapsed && !feedbackDetails[feedbackId]) {
                    if (!fetchedIdsRef.current.has(feedbackId)) {
                        fetchedIdsRef.current.add(feedbackId);

                        fetchFeedbackDetails(feedbackId).then((details) => {
                            if (details) {
                                setFeedbackDetails((prev) => ({
                                    ...prev,
                                    [feedbackId]: details,
                                }));
                            }
                        });
                    }
                }

                return { ...prev, [feedbackId]: !isCollapsed };
            });
        },
        [fetchFeedbackDetails, feedbackDetails]
    );

    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`animate-spin rounded-full h-8 w-8 ${theme === 'light' ? 'border-t-2 border-b-2 border-blue-600' : 'border-t-2 border-b-2 border-purple-600'}`} />
                <span className="ml-2">Loading Dashboard...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'}`}>
                <div className={`rounded-2xl p-6 text-center border ${theme === 'light' ? 'bg-white/70 border-black/10' : 'bg-black/70 border-white/10'}`}>
                    <h3 className="text-lg font-semibold mb-4">Error</h3>
                    <p>{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`relative min-h-screen font-['Gabarito'] ${theme === 'light' ? 'bg-white text-black' : 'bg-black text-white'} overflow-hidden flex flex-col`}>
            {theme === 'dark' && (
                <div className="absolute inset-0 z-0 opacity-30">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-indigo-900 to-blue-900 animate-gradient-x" />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-black/50 to-black opacity-70" />
                </div>
            )}

            <AppLayout
                user={user}
                theme={theme}
                onThemeChange={setTheme}
                onError={setError}
            >
                {popup.visible && (
                    <div className={`fixed top-5 left-1/2 -translate-x-1/2 w-64 z-[9999] rounded-lg shadow-xl p-4 border animate-fade-in ${theme === 'light' ? 'bg-white/90 border-black/10' : 'bg-black/90 border-white/10'}`}>
                        <div className="flex items-center justify-center gap-3">
                            {popup.stage !== 'Done' ? (
                                <>
                                    <div className="relative h-8 w-8">
                                        <div className={`absolute inset-0 rounded-full border-4 border-transparent border-t-current border-r-current animate-spin ${theme === 'light' ? 'text-blue-500' : 'text-purple-400'}`} />
                                    </div>
                                    <div className="flex flex-col items-start">
                                        <span>{popup.stage}</span>
                                        {popup.progress && (
                                            <span className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                                                {popup.progress}
                                            </span>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <FaCheckCircle size={20} className={`mr-2 ${theme === 'light' ? 'text-blue-400' : 'text-purple-400'}`} />
                                    <span>Done</span>
                                </>
                            )}
                        </div>
                    </div>
                )}

                <main className="relative z-40 px-4 sm:px-6 py-6 flex-grow max-w-7xl mx-auto w-full">
                    <FeedbackFilters
                        theme={theme}
                        selectedRepo={selectedRepo}
                        selectedAuthor={selectedAuthor}
                        selectedType={selectedType}
                        searchId={searchId}
                        availableRepos={availableRepos}
                        availableAuthors={allAuthors}
                        onFilterChange={updateFilters}
                    />

                    <Pagination
                        theme={theme}
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalElements={totalElements}
                        pageSize={pageSize}
                        itemsOnPage={prAndPushFeedbacks.length}
                        hasNext={hasNext}
                        hasPrevious={hasPrevious}
                        onNextPage={nextPage}
                        onPreviousPage={previousPage}
                        onPageSizeChange={changePageSize}
                    />

                    <div className="mt-6 space-y-6">
                        {Object.entries(grouped).length === 0 ? (
                            <div>No feedback found</div>
                        ) : (
                            Object.entries(grouped).map(([repo, items]) => (
                                <div key={repo} className="mb-8">
                                    <h3 className="text-lg font-bold mb-4 text-indigo-400">
                                        {repo === "all" ? "All repositories" : repo}
                                    </h3>

                                    <div className="space-y-2">
                                        {items.map((fb) => (
                                            <FeedbackCard
                                                key={fb.id}
                                                feedback={feedbackDetails[fb.id] ?? fb}
                                                theme={theme}
                                                isCollapsed={collapsedFeedbacks[fb.id] ?? true}
                                                onToggleCollapse={() => handleExpand(fb.id)}
                                                isRetrying={retryingFeedbacks.has(fb.id)}
                                                onRetry={handleRetryFeedback}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <PaginationSimple
                        theme={theme}
                        currentPage={currentPage}
                        totalPages={totalPages}
                        hasNext={hasNext}
                        hasPrevious={hasPrevious}
                        onNextPage={nextPage}
                        onPreviousPage={previousPage}
                    />
                </main>

                <ChatWindow
                    theme={theme}
                    user={user}
                    onUserUpdate={setUser}
                    onError={setError}
                />

                <Footer theme={theme} user={user} />
            </AppLayout>
        </div>
    );
}
