export async function handleResponse(response, errorMessage, options = {}) {
  if (response.status === 401) {
    if (options.nullOn401) {
      return null;
    }

    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.href = "/login";
      return null;
    }
  }

  if (!response.ok) {
    let errorText = errorMessage;
    try {
      const rawBody = await response.text();
      if (rawBody) {
        try {
          const data = JSON.parse(rawBody);
          errorText = data.message || data.error || rawBody;
        } catch {
          errorText = rawBody;
        }
      }
    } catch {
      errorText = errorMessage;
    }
    throw new Error(`${response.status} - ${errorText}`);
  }

  if (response.status === 204) {
    return {};
  }

  return response.json();
}

