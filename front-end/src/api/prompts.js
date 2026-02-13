const BASE_URL = process.env.REACT_APP_BACKEND_URL;

export async function getAllPrompts() {
    const res = await fetch(`${BASE_URL}/admin/prompts`, {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to fetch prompts: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function getPromptsByKey(promptKey) {
    const res = await fetch(`${BASE_URL}/admin/prompts/by-key/${promptKey}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to fetch prompts by key: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function getPromptById(id) {
    const res = await fetch(`${BASE_URL}/admin/prompts/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to fetch prompt: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function createPrompt(data) {
    const res = await fetch(`${BASE_URL}/admin/prompts`, {
        method: 'POST',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to create prompt: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function updatePrompt(id, data) {
    const res = await fetch(`${BASE_URL}/admin/prompts/${id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to update prompt: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function activatePrompt(id) {
    const res = await fetch(`${BASE_URL}/admin/prompts/${id}/activate`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to activate prompt: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function deletePrompt(id) {
    const res = await fetch(`${BASE_URL}/admin/prompts/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Failed to delete prompt: ${res.status} ${errorText}`);
    }
}