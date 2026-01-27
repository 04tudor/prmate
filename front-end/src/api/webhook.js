async function handleResponse(response, errorMessage) {
    if (!response.ok) {
        let errorText = '';
        try {
            const data = await response.json();
            errorText = data.message || errorMessage;
        } catch {
            errorText = await response.text() || errorMessage;
        }
        throw new Error(`${response.status} - ${errorText}`);
    }
    if (response.status === 204) return {};
    return response.json();
}
export async function sendWebhookPayload(token, payload) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/webhook/bitbucket/${token}`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }
    );
    return handleResponse(response, 'Nu s-a putut trimite webhook payload-ul');
}

export function getWebhookUrl(token) {
    return `${process.env.REACT_APP_BACKEND_URL}/webhook/bitbucket/${token}`;
}

export function isValidWebhookToken(token) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(token);
}

export async function activateWebhookToken(token) {
    const params = new URLSearchParams({ token });
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/user/webhook-token/activate?${params}`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    const data = await handleResponse(response, 'Nu s-a putut activa token-ul webhook');
    console.log('Webhook token activat specific:', data);
    return data;
}
export async function deleteAllInactiveWebhookTokens() {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/user/webhook-token/inactive`,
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