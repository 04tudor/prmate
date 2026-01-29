import {handleResponse} from "../hooks/handleResponse";


export async function getMyRepositories() {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/repositories`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load your repositories');
}


export async function getRepositoryById(repoId) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/repositories/${repoId}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(
        response,
        `failed to load your repository: #${repoId}`
    );
}

export async function getRepositoryByFullName(fullName) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/repositories/by-full-name?fullName=${encodeURIComponent(fullName)}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(
        response,
        `failed to load your repositories for ${fullName}`
    );
}


export async function updateRepositoryConfig(repoId, configDto) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/repositories/${repoId}/config`,
        {
            method: 'PUT',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(configDto)
        }
    );
    return handleResponse(
        response,
        'failed to update your repository by config'
    );
}