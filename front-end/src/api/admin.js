import {handleResponse} from "./handleResponse";

const BASE_URL = process.env.REACT_APP_BACKEND_URL;

export async function getAllUsers() {
    const response = await fetch(`${BASE_URL}/admin/users`, {
        method: 'GET',
        credentials: 'include',
    });

    return handleResponse(response, 'Failed to fetch users');
}

export async function getUserById(userId) {
    const response = await fetch(`${BASE_URL}/admin/users/${userId}`, {
        method: 'GET',
        credentials: 'include',
    });

    return handleResponse(response, 'Failed to fetch user');
}

export async function grantSuperAdminRole(userId) {
    const response = await fetch(`${BASE_URL}/admin/users/${userId}/grant-super-admin`, {
        method: 'POST',
        credentials: 'include',
    });

    return handleResponse(response, 'Failed to grant super admin role');
}


export async function revokeSuperAdminRole(userId) {
    const response = await fetch(`${BASE_URL}/admin/users/${userId}/revoke-super-admin`, {
        method: 'POST',
        credentials: 'include',
    });

    return handleResponse(response, 'Failed to revoke super admin role');
}

export async function deleteUser(userId) {
    const response = await fetch(`${BASE_URL}/admin/users/${userId}`, {
        method: 'DELETE',
        credentials: 'include',
    });


    return handleResponse(response, 'Failed to delete user');
}