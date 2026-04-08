import { useState, useCallback, useEffect, useRef } from 'react';
import { FeedbackSummaryDto } from '../dto/FeedbackSummaryDto';
import { getFeedbackSummary, getFeedbackDetails , getAllFeedbacksMetadata} from '../api/feedback';


export function useFeedbacks() {
    const [feedbacks, setFeedbacks] = useState([]);
    const [allRepositories, setAllRepositories] = useState([]);
    const [allAuthors, setAllAuthors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [currentPage, setCurrentPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);
    const [pageSize, setPageSize] = useState(10);
    const [hasNext, setHasNext] = useState(false);
    const [hasPrevious, setHasPrevious] = useState(false);

    const [selectedRepo, setSelectedRepo] = useState('all');
    const [selectedAuthor, setSelectedAuthor] = useState('all');
    const [selectedType, setSelectedType] = useState('all');
    const [searchId, setSearchId] = useState('');

    const isFirstRender = useRef(true);
    const isLoadingFilters = useRef(false);
    const isInitialized = useRef(false);


    const loadMetadata = useCallback(async () => {
        try {
            const metadata = await getAllFeedbacksMetadata();
            if (metadata?.repositories && metadata?.authors) {
                setAllRepositories(metadata.repositories);
                setAllAuthors(metadata.authors);
            }
        } catch (err) {
            console.error('Failed to load metadata:', err);
        }
    }, []);

    const convertTypeForApi = (frontendType) => {
        if (!frontendType || frontendType === 'all') return 'all';
        if (frontendType === 'PROJECT') return 'project';
        if (frontendType === 'PROJECT_ANALYSIS') return 'project-analysis';
        if (frontendType === 'PROJECT_AUDIT') return 'project-audit';
        if (frontendType === 'PR_REVIEW') return 'pr';
        if (frontendType === 'PUSH_REVIEW') return 'push';
        if (frontendType === 'PR_AND_PUSH') return 'pr-and-push';
        return frontendType.toLowerCase();
    };


    const loadFeedbacks = useCallback(async (page = 0, overrideFilters = {}, overridePageSize) => {
        try {
            const currentFilters = {
                repository: overrideFilters.repository ?? selectedRepo,
                author: overrideFilters.author ?? selectedAuthor,
                type: overrideFilters.type ?? selectedType,
                prId: overrideFilters.prId ?? searchId
            };

            let apiType = convertTypeForApi(currentFilters.type);
            if (apiType === 'all' && !overrideFilters.type) {
                apiType = 'pr-and-push';
            }

            const apiFilters = {
                repository: currentFilters.repository === 'all' ? null : currentFilters.repository,
                author: currentFilters.author === 'all' ? null : currentFilters.author,
                type: apiType,
                prId: currentFilters.prId || null
            };

            const size = overridePageSize || pageSize;
            const response = await getFeedbackSummary(page, size, apiFilters);

            if (!response?.feedbacks || !Array.isArray(response.feedbacks)) {
                setFeedbacks([]);
                setCurrentPage(0);
                setTotalPages(0);
                setTotalElements(0);
                setHasNext(false);
                setHasPrevious(false);
                return;
            }

            const feedbackSummaries = response.feedbacks.map(fb => new FeedbackSummaryDto(fb));

            setFeedbacks(feedbackSummaries);
            setCurrentPage(response.currentPage);
            setTotalPages(response.totalPages);
            setTotalElements(response.totalElements);
            setHasNext(response.hasNext);
            setHasPrevious(response.hasPrevious);
        } catch (err) {
            console.error('Failed to load feedbacks:', err);
            setFeedbacks([]);
            setCurrentPage(0);
            setTotalPages(0);
            setTotalElements(0);
            setHasNext(false);
            setHasPrevious(false);
            setError(err.message);
        }
    }, [pageSize, selectedRepo, selectedAuthor, selectedType, searchId]);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        if (!isInitialized.current || isLoadingFilters.current) {
            return;
        }
        isLoadingFilters.current = true;
        let apiType = convertTypeForApi(selectedType);
        const apiFilters = {
            repository: selectedRepo === 'all' ? null : selectedRepo,
            author: selectedAuthor === 'all' ? null : selectedAuthor,
            type: apiType,
            prId: searchId || null
        };
        setCurrentPage(0);
        loadFeedbacks(0, apiFilters).finally(() => {
            isLoadingFilters.current = false;
        });
    }, [selectedRepo, selectedAuthor, selectedType, searchId, pageSize, loadFeedbacks]);



    const initialize = useCallback(async (initialFilters = {}) => {
        setLoading(true);
        isInitialized.current = false;
        isLoadingFilters.current = false;
        try {
            await loadMetadata();
            let defaultType = initialFilters.selectedType || 'all';
            let apiType = convertTypeForApi(defaultType);
            if (apiType === 'all' && !initialFilters.selectedType) {
                apiType = 'pr-and-push';
            }
            if (initialFilters.selectedType) {
                setSelectedType(initialFilters.selectedType);
            }
            await loadFeedbacks(0, {
                repository: null,
                author: null,
                type: apiType,
                prId: null
            });
            isInitialized.current = true;
        } catch (err) {
            console.error('Failed to initialize feedbacks:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [loadMetadata, loadFeedbacks, pageSize]);

    const refresh = useCallback(async () => {
        await loadMetadata();
        await loadFeedbacks(currentPage);
    }, [loadMetadata, loadFeedbacks, currentPage]);


    const nextPage = useCallback(() => {
        if (hasNext) {
            loadFeedbacks(currentPage + 1);
        }
    }, [hasNext, currentPage, loadFeedbacks]);

    const previousPage = useCallback(() => {
        if (hasPrevious) {
            loadFeedbacks(currentPage - 1);
        }
    }, [hasPrevious, currentPage, loadFeedbacks]);


    const changePageSize = useCallback(async (newSize) => {
        setPageSize(newSize);
        setCurrentPage(0);
        await loadFeedbacks(0, {}, newSize);
    }, [loadFeedbacks]);


    const updateFilters = useCallback((newFilters) => {
        console.log('updateFilters called with:', newFilters);

        // Update state immediately
        if (newFilters.repository !== undefined) {
            setSelectedRepo(newFilters.repository);
        }
        if (newFilters.author !== undefined) {
            setSelectedAuthor(newFilters.author);
        }
        if (newFilters.type !== undefined) {
            setSelectedType(newFilters.type);
        }
        if (newFilters.prId !== undefined) {
            setSearchId(newFilters.prId);
        }

    }, []);


    const getGroupedFeedbacks = useCallback(() => {
        if (selectedRepo !== 'all') {
            return { [selectedRepo]: feedbacks };
        }
        return { all: feedbacks };
    }, [feedbacks, selectedRepo]);

    const fetchFeedbackDetails = useCallback(async (id) => {
        try {
            const details = await getFeedbackDetails(id);
            return details;
        } catch (err) {
            return null;
        }
    }, []);


    return {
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
        loadFeedbacks,
        nextPage,
        previousPage,
        changePageSize,
        updateFilters,
        getGroupedFeedbacks,
        setError,
        fetchFeedbackDetails
    };
}