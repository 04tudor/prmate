import { useState, useCallback, useEffect } from 'react';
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
    const [selectedAuthor, setSelectedAuthor] = useState(null);
    const [selectedType, setSelectedType] = useState('all');
    const [searchId, setSearchId] = useState('');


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


    const loadFeedbacks = useCallback(async (page = 0) => {
        try {
            const currentFilters = {
                repository: selectedRepo,
                author: selectedAuthor,
                type: selectedType,
                prId: searchId
            };

            const response = await getMyFeedbacks(page, pageSize, currentFilters);

            if (!response?.feedbacks || !Array.isArray(response.feedbacks)) {
                console.error('Invalid feedbacks data received:', response);
                setFeedbacks([]);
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
            setError(err.message);
        }
    }, [pageSize, selectedRepo, selectedAuthor, selectedType, searchId]);

    useEffect(() => {
        if (!loading) {
            const currentFilters = {
                repository: selectedRepo,
                author: selectedAuthor,
                type: selectedType,
                prId: searchId
            };

            getMyFeedbacks(0, pageSize, currentFilters).then(response => {
                if (!response?.feedbacks || !Array.isArray(response.feedbacks)) {
                    console.error('Invalid feedbacks data received:', response);
                    setFeedbacks([]);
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
                setError(err.message);
            });
        }
    }, [selectedRepo, selectedAuthor, selectedType, searchId, loading, pageSize]);


    const loadAllFeedbacks = useCallback(async () => {
        try {
            const response = await getMyFeedbacks(0, 10000);
            if (response?.feedbacks) {
                const feedbackDtos = FeedbackDto.fromApiResponseArray(response.feedbacks);
                setAllFeedbacks(feedbackDtos);
            }
        } catch (err) {
            console.error('Failed to load all feedbacks:', err);
        }
    }, []);


    const initialize = useCallback(async () => {
        setLoading(true);
        try {
            await loadMetadata();
            const response = await getMyFeedbacks(0, pageSize);

            if (!response?.feedbacks || !Array.isArray(response.feedbacks)) {
                setFeedbacks([]);
                setAllFeedbacks([]);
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

            // Load all feedbacks for filtering
            await loadAllFeedbacks();
        } catch (err) {
            console.error('Failed to initialize feedbacks:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [pageSize, loadMetadata, loadAllFeedbacks]);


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


    const updateFilters = useCallback(async (newFilters) => {
        if (newFilters.repository !== undefined) {
            setSelectedRepo(newFilters.repository);
            if (newFilters.repository !== selectedRepo) {
                setSelectedAuthor(null);
            }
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

        setCurrentPage(0);
    }, [selectedRepo]);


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