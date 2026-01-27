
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


export async function getUserInfo() {
  const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/user`, {
    credentials: 'include'
  });
  return handleResponse(response, 'Nu s-au putut obține datele utilizatorului');
}

export async function updateAiPreference(ai, model) {
  const params = new URLSearchParams({ ai, model });
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/api/user/ai?${params}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      }
  );
  return handleResponse(response, 'Nu s-a putut actualiza preferința AI');
}


export async function getMyFeedbacks() {
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/api/user/feedbacks`,
      {
        credentials: 'include'
      }
  );
  return handleResponse(response, 'Nu s-au putut încărca feedback-urile tale');
}


export async function getMyRepositories() {
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/api/user/repositories`,
      {
        credentials: 'include'
      }
  );
  return handleResponse(response, 'Nu s-au putut încărca repository-urile tale');
}


export async function getMyFeedbacksByRepo(repoFullName) {
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/api/user/my-feedbacks/repo/${encodeURIComponent(repoFullName)}`,
      {
        credentials: 'include'
      }
  );
  return handleResponse(
      response,
      `Nu s-au putut încărca feedback-urile pentru ${repoFullName}`
  );
}


export async function enableWebhookToken() {
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/api/user/webhook-token`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      }
  );
  const data = await handleResponse(response, 'Nu s-a putut activa webhook-ul');
  console.log('Webhook token activat:', data);
  return data;
}


export async function disableWebhookToken() {
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/api/user/webhook-token`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      }
  );
  await handleResponse(response, 'Nu s-a putut dezactiva webhook-ul');
  console.log('Webhook token dezactivat cu succes');
  return true;
}
export async function getActiveWebhookToken() {
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/api/user/webhook-token`,
      {
        credentials: 'include'
      }
  );
  return handleResponse(response, 'Nu s-a putut obține webhook token-ul');
}

export async function logoutUser() {
    const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });

    return handleResponse(response, 'Nu s-a putut deconecta utilizatorul');
}
