import { useState, useCallback, useEffect, useRef } from 'react';
import { FeedbackDto } from '../dto/FeedbackDto';
import { getMyFeedbacks, getAllFeedbacksMetadata } from '../api/user';


export function useFeedbacks() {
    const [feedbacks, setFeedbacks] = useState([]);
    const [allFeedbacks, setAllFeedbacks] = useState([]);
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


    const loadFeedbacks = useCallback(async (page = 0, overrideFilters = {}) => {
        try {
            const currentFilters = {
                repository: overrideFilters.repository ?? selectedRepo,
                author: overrideFilters.author ?? selectedAuthor,
                type: overrideFilters.type ?? selectedType,
                prId: overrideFilters.prId ?? searchId
            };

            // Convert type for API
            let apiType = convertTypeForApi(currentFilters.type);

            // If type is 'all', check if we're on project analysis page or dashboard
            // This is determined by the initial type passed in overrideFilters
            if (apiType === 'all' && !overrideFilters.type) {
                apiType = 'pr-and-push'; // Default for dashboard
            }

            const apiFilters = {
                repository: currentFilters.repository === 'all' ? null : currentFilters.repository,
                author: currentFilters.author === 'all' ? null : currentFilters.author,
                type: apiType,
                prId: currentFilters.prId || null
            };

            console.log('Loading feedbacks with filters:', apiFilters, 'page:', page);

            const response = await getMyFeedbacks(page, pageSize, apiFilters);

            if (!response?.feedbacks || !Array.isArray(response.feedbacks)) {
                setFeedbacks([]);
                setCurrentPage(0);
                setTotalPages(0);
                setTotalElements(0);
                setHasNext(false);
                setHasPrevious(false);
                return;
            }

            const feedbackDtos = FeedbackDto.fromApiResponseArray(response.feedbacks);
            const uniqueFeedbacks = FeedbackDto.removeDuplicates(feedbackDtos);

            setFeedbacks(uniqueFeedbacks);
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

    // This effect runs ONLY when filters change
    useEffect(() => {
        // Skip first render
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

        console.log('Filter changed, reloading page 0 with filters:', apiFilters);

        setCurrentPage(0);

        getMyFeedbacks(0, pageSize, apiFilters).then(response => {
            if (!response?.feedbacks || !Array.isArray(response.feedbacks)) {
                console.error('Invalid feedbacks data received:', response);
                setFeedbacks([]);
                setCurrentPage(0);
                setTotalPages(0);
                setTotalElements(0);
                setHasNext(false);
                setHasPrevious(false);
                return;
            }

            const feedbackDtos = FeedbackDto.fromApiResponseArray(response.feedbacks);
            const uniqueFeedbacks = FeedbackDto.removeDuplicates(feedbackDtos);

            setFeedbacks(uniqueFeedbacks);
            setCurrentPage(response.currentPage);
            setTotalPages(response.totalPages);
            setTotalElements(response.totalElements);
            setHasNext(response.hasNext);
            setHasPrevious(response.hasPrevious);
        }).catch(err => {
            console.error('Failed to load feedbacks:', err);
            setFeedbacks([]);
            setCurrentPage(0);
            setTotalPages(0);
            setTotalElements(0);
            setHasNext(false);
            setHasPrevious(false);
            setError(err.message);
        }).finally(() => {
            isLoadingFilters.current = false;
        });
    }, [selectedRepo, selectedAuthor, selectedType, searchId, pageSize]);


    const loadAllFeedbacks = useCallback(async () => {
        try {
            const response = await getMyFeedbacks(0, 10000, {
                repository: null,
                author: null,
                type: 'all',
                prId: null
            });
            if (response?.feedbacks) {
                const feedbackDtos = FeedbackDto.fromApiResponseArray(response.feedbacks);
                setAllFeedbacks(feedbackDtos);
            }
        } catch (err) {
            console.error('Failed to load all feedbacks:', err);
        }
    }, []);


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

            const response = await getMyFeedbacks(0, pageSize, {
                repository: null,
                author: null,
                type: apiType,
                prId: null
            });

            if (!response?.feedbacks || !Array.isArray(response.feedbacks)) {
                setFeedbacks([]);
                setCurrentPage(0);
                setTotalPages(0);
                setTotalElements(0);
                setHasNext(false);
                setHasPrevious(false);
            } else {
                const feedbackDtos = FeedbackDto.fromApiResponseArray(response.feedbacks);
                const uniqueFeedbacks = FeedbackDto.removeDuplicates(feedbackDtos);

                setFeedbacks(uniqueFeedbacks);
                setCurrentPage(response.currentPage);
                setTotalPages(response.totalPages);
                setTotalElements(response.totalElements);
                setHasNext(response.hasNext);
                setHasPrevious(response.hasPrevious);
            }

            await loadAllFeedbacks();

            isInitialized.current = true;
        } catch (err) {
            console.error('Failed to initialize feedbacks:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [loadMetadata, loadAllFeedbacks, pageSize]);

    const refresh = useCallback(async () => {
        await loadMetadata();
        await loadFeedbacks(currentPage);
        await loadAllFeedbacks();
    }, [loadMetadata, loadFeedbacks, loadAllFeedbacks, currentPage]);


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
        await loadFeedbacks(0);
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

        // The useEffect will handle the actual data loading when state changes
    }, []);


    const getCurrentRepoAuthors = useCallback(() => {
        return FeedbackDto.getAuthorsForRepository(allFeedbacks, selectedRepo);
    }, [allFeedbacks, selectedRepo]);


    const getGroupedFeedbacks = useCallback(() => {
        if (selectedRepo !== 'all') {
            return { [selectedRepo]: feedbacks };
        }
        return FeedbackDto.groupByRepository(feedbacks);
    }, [feedbacks, selectedRepo]);

    return {
        feedbacks,
        allFeedbacks,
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
        getCurrentRepoAuthors,
        getGroupedFeedbacks,
        setError
    };
}