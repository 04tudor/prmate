import { handleResponse } from './handleResponse';
import { SuggestionDto } from '../dto/SuggestionDto';

const BASE_URL = process.env.REACT_APP_BACKEND_URL;

export async function getSuggestions(page = 0, size = 10) {
    const params = new URLSearchParams({
        page: page.toString(),
        size: size.toString()
    });

    const response = await fetch(`${BASE_URL}/suggestions?${params}`, {
        credentials: 'include'
    });

    const data = await handleResponse(response, 'Failed to load suggestions');
    return {
        ...data,
        content: (data.content || []).map(SuggestionDto.fromApiResponse)
    };
}

export async function createSuggestion(payload) {
    const response = await fetch(`${BASE_URL}/suggestions`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const data = await handleResponse(response, 'Failed to create suggestion');
    return SuggestionDto.fromApiResponse(data);
}

export async function voteSuggestion(id, voteType) {
    const params = new URLSearchParams({ voteType });

    const response = await fetch(`${BASE_URL}/suggestions/${id}/vote?${params}`, {
        method: 'POST',
        credentials: 'include'
    });

    const data = await handleResponse(response, 'Failed to vote on suggestion');
    return SuggestionDto.fromApiResponse(data);
}