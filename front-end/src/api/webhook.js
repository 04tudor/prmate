import { handleResponse } from './handleResponse';
const BASE_URL = process.env.REACT_APP_BACKEND_URL;

export async function enableWebhookToken() {
    const response = await fetch(
        `${BASE_URL}/user/webhook-token`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    const data = await handleResponse(response, 'failed to activate Webhook');
    return data;
}


export async function disableWebhookToken() {
    const response = await fetch(
        `${BASE_URL}/user/webhook-token`,
        {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    await handleResponse(response, 'failed to deactivate Webhook');
    console.log('Webhook token setted inactive');
    return true;
}
export async function getActiveWebhookToken() {
    const response = await fetch(
        `${BASE_URL}/user/webhook-token`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load webhook token');
}

export function getWebhookUrl(token, provider = 'bitbucket') {
    const normalizedProvider = provider === 'github' ? 'github' : 'bitbucket';
    return `${BASE_URL}/webhook/${normalizedProvider}/${token}`;
}

export function isValidWebhookToken(token) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(token);
}

export async function activateWebhookToken(token) {
    const params = new URLSearchParams({ token });
    const response = await fetch(
        `${BASE_URL}/user/webhook-token/activate?${params}`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    const data = await handleResponse(response, 'failed to activate your webhook');
    return data;
}
export async function deleteAllInactiveWebhookTokens() {
    const response = await fetch(
        `${BASE_URL}/user/webhook-token/inactive`,
        {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );

    if (!response.ok) {
        let errorText = '';
        try {
            const err = await response.json();
            errorText = err.message || 'Server Error';
        } catch {
            errorText = await response.text() || 'Unknown Error';
        }
        throw new Error(errorText);
    }

    const contentType = response.headers.get('content-type');
    if (response.status === 204 || !contentType?.includes('json')) {
        return { success: true, deletedCount: 0, message: 'Deleted successfully' };
    }

    try {
        return await response.json();
    } catch {
        return { success: true, deletedCount: 0, message: 'Deleted successfully' };
    }
}