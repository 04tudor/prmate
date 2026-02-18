export async function handleResponse(response, errorMessage, options = {}) {
    if (response.status === 401) {
        if (options.nullOn401) return null;

        if (window.location.pathname !== '/login') {
            window.location.href = '/login';
            return null;
        }
    }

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