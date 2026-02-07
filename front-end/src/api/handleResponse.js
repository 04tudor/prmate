export async function handleResponse(response, errorMessage, options = {}) {
    if (options.nullOn401 && response.status === 401) {
        return null;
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
