import { handleResponse } from "./handleResponse";
import { UserDto } from "../dto/UserDto";
const BASE_URL = process.env.REACT_APP_BACKEND_URL;


export async function getUserInfo() {
    const response = await fetch(`${BASE_URL}/user`, {
        credentials: 'include'
    });
    const data = await handleResponse(response, 'failed to load user Data', { nullOn401: true });
    if (!data) return null;
    return UserDto.fromApiResponse(data);
}


export async function updateAiPreference(ai, model) {
    const params = new URLSearchParams({ ai, model });
    const response = await fetch(
        `${BASE_URL}/user/ai?${params}`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    return handleResponse(response, 'failed to update user Ai Preference');
}


export async function logoutUser() {
    const response = await fetch(`${BASE_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });

    return handleResponse(response, 'failed to log out user');
}