export async function getAuditLogById(id) {
    const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/admin/audit/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Audit detail API error: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function getAllAuditLogs(page = 0, size = 50) {
    const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/admin/audit?page=${page}&size=${size}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Audit API error: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function filterAuditLogs(filters = {}, page = 0, size = 50) {
    const { username, status, method, path, from, to } = filters;
    const params = new URLSearchParams();

    if (username) params.append('username', username);
    if (status) params.append('status', status);
    if (method) params.append('method', method);
    if (path) params.append('path', path);
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    params.append('page', page);
    params.append('size', size);

    const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/admin/audit/filter?${params.toString()}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Audit filter API error: ${res.status} ${errorText}`);
    }
    return await res.json();
}

export async function cleanupAuditLogs(days = 30) {
    const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/admin/audit/cleanup?days=${days}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Audit cleanup API error: ${res.status} ${errorText}`);
    }
    return await res.text();
}

export async function getAuditStats() {
    const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/admin/audit/stats`, {
        method: 'GET',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    });
    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Audit stats API error: ${res.status} ${errorText}`);
    }
    return await res.json();
}