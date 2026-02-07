export async function sendChat(ai, model, history) {
  const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/chat`, {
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
  return reply;
}

export async function getUserApiKeys() {
  const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/settings/api-keys`, {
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
  const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/settings/api-keys`, {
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
  const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/settings/api-keys/${provider}`, {
    method: 'DELETE',
    credentials: 'include'
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to delete API key: ${res.status} ${errorText}`);
  }
}