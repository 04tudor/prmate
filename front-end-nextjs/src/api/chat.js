const BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.REACT_APP_BACKEND_URL ||
  "http://localhost:8080";

export async function sendChat(ai, model, history) {
  const res = await fetch(`${BASE_URL}/chat`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ ai, model, history })
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Chat API error: ${res.status} ${errorText}`);
  }
  const { reply } = await res.json();
  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("Chat API returned an empty reply");
  }
  return reply;
}

export async function getUserApiKeys() {
  const res = await fetch(`${BASE_URL}/settings/api-keys`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json'
    }
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to fetch API keys: ${res.status} ${errorText}`);
  }

  return await res.json();
}


export async function saveApiKey(provider, apiKey) {
  const res = await fetch(`${BASE_URL}/settings/api-keys`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ provider, apiKey })
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to save API key: ${res.status} ${errorText}`);
  }

  return await res.json();
}


export async function deleteApiKey(provider) {
  const res = await fetch(`${BASE_URL}/settings/api-keys/${provider}`, {
    method: 'DELETE',
    credentials: 'include'
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to delete API key: ${res.status} ${errorText}`);
  }
}
export async function getAllAiModels() {
  const res = await fetch(`${BASE_URL}/ai/models`, {
    method: 'GET',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' }
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to fetch AI models: ${res.status} ${errorText}`);
  }
  const data = await res.json();
  return data.aiModels || [];
}

export async function addAiModel(ai, model, label) {
  const res = await fetch(`${BASE_URL}/ai/models`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: null, ai, model, label })
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to add AI model: ${res.status} ${errorText}`);
  }
  return await res.json();
}

export async function deleteAiModel(id) {
  const res = await fetch(`${BASE_URL}/ai/models/${id}`, {
    method: 'DELETE',
    credentials: 'include'
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to delete AI model: ${res.status} ${errorText}`);
  }

}