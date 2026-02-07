import { handleResponse } from "./handleResponse";
import { UserDto } from "../dto/UserDto";


export async function getUserInfo() {
    const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/user`, {
        credentials: 'include'
    });
    const data = await handleResponse(response, 'failed to load user Data');
    if (!data) return null;
    return UserDto.fromApiResponse(data);
}


export async function updateAiPreference(ai, model) {
    const params = new URLSearchParams({ ai, model });
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/user/ai?${params}`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    return handleResponse(response, 'failed to update user Ai Preference');
}


export async function getMyFeedbacks(page = 0, size = 10, filters = {}) {
    const params = new URLSearchParams({
        page: page.toString(),
        size: size.toString()
    });

    if (filters.repository && filters.repository !== 'all') {
        params.append('repository', filters.repository);
    }

    if (filters.author) {
        params.append('author', filters.author);
    }

    if (filters.type && filters.type !== 'all') {
        params.append('type', filters.type);
    }

    if (filters.prId) {
        params.append('prId', filters.prId);
    }

    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/feedbacks?${params}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load your feedbacks');
}


export async function getAllFeedbacksMetadata() {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/feedbacks/metadata`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load user Feedback Metadata');
}


export async function logoutUser() {
    const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });

    return handleResponse(response, 'failed to log out user');
}