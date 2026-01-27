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

export async function getMyRepositories() {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/repositories`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'Nu s-au putut încărca repository-urile tale');
}


export async function getRepositoryById(repoId) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/repositories/${repoId}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(
        response,
        `Nu s-au putut încărca detaliile repository-ului #${repoId}`
    );
}

export async function getRepositoryByFullName(fullName) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/repositories/by-full-name?fullName=${encodeURIComponent(fullName)}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(
        response,
        `Nu s-au putut încărca detaliile pentru ${fullName}`
    );
}


export async function updateRepositoryConfig(repoId, configDto) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/repositories/${repoId}/config`,
        {
            method: 'PUT',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(configDto)
        }
    );
    return handleResponse(
        response,
        'Nu s-a putut actualiza configurația repository-ului'
    );
}