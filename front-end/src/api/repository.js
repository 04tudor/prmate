import {handleResponse} from "./handleResponse";
const BASE_URL = process.env.REACT_APP_BACKEND_URL;


export async function getMyRepositories() {
    const response = await fetch(
        `${BASE_URL}/repositories`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load your repositories');
}


export async function getRepositoryById(repoId) {
    const response = await fetch(
        `${BASE_URL}/repositories/${repoId}`,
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
        `${BASE_URL}/repositories/by-full-name?fullName=${encodeURIComponent(fullName)}`,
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
        `${BASE_URL}/repositories/${repoId}/config`,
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



export async function analyzeProject(repoId, branch = null, ai = null, model = null) {
    let url = `${BASE_URL}/repositories/${repoId}/analyze?`;

    if (branch) {
        url += `branch=${encodeURIComponent(branch)}&`;
    }
    if (ai) {
        url += `ai=${encodeURIComponent(ai)}&`;
    }
    if (model) {
        url += `model=${encodeURIComponent(model)}&`;
    }

    url = url.replace(/&$/, '');

    const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(response, 'failed to start project analysis');
}


export async function auditProject(repoId, branch = null, ai = null, model = null) {
    let url = `${BASE_URL}/repositories/${repoId}/audit?`;

    if (branch) {
        url += `branch=${encodeURIComponent(branch)}&`;
    }
    if (ai) {
        url += `ai=${encodeURIComponent(ai)}&`;
    }
    if (model) {
        url += `model=${encodeURIComponent(model)}&`;
    }

    url = url.replace(/&$/, '');

    const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });
    return handleResponse(response, 'failed to start project audit');
}


export async function getRepositoryBranches(repoId) {
    const response = await fetch(
        `${BASE_URL}/repositories/${repoId}/branches`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(
        response,
        `failed to load branches for repository #${repoId}`
    );
}

export async function updateAllRepositoriesConfig(configDto) {
    const response = await fetch(
        `${BASE_URL}/repositories/config/all`,
        {
            method: 'PUT',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(configDto)
        }
    );
    return handleResponse(
        response,
        'failed to update configuration for all repositories'
    );
}
