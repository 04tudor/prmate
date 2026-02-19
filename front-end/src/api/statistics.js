import { handleResponse } from "./handleResponse";

const BASE_URL = process.env.REACT_APP_BACKEND_URL;

export async function getUserStats(username) {
    const response = await fetch(`${BASE_URL}/statistics/user/${username}`, {
        method: 'GET',
        credentials: 'include',
    });

    return handleResponse(response, 'Failed to fetch user statistics');
}
export async function getDistinctReposByUsername(username) {
    const response = await fetch(`${BASE_URL}/statistics/user/${username}/repos`, {
        method: 'GET',
        credentials: 'include',
    });
    return handleResponse(response, 'Failed to fetch repositories for user');
}

export async function getCostStats(filters = {}) {
    const { username, startDate,endDate, model, status, feedbackType, repoFullName } = filters;

    const params = new URLSearchParams();

    if (username) params.append('username', username);
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    if (model) params.append('model', model);
    if (status) params.append('status', status);
    if (feedbackType) params.append('feedbackType', feedbackType);
    if (repoFullName) params.append('repoFullName', repoFullName);

    const response = await fetch(`${BASE_URL}/statistics/cost?${params.toString()}`, {
        method: 'GET',
        credentials: 'include',
    });

    return handleResponse(response, 'Failed to fetch cost statistics');
}