import {handleResponse} from "../hooks/handleResponse";


export async function getUserInfo() {
  const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/user`, {
    credentials: 'include'
  });
  return handleResponse(response, 'failed to load user Data');
}

export async function updateAiPreference(ai, model) {
  const params = new URLSearchParams({ ai, model });
  const response = await fetch(
      `${process.env.REACT_APP_BACKEND_URL}/user/ai?${params}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      }
  );
  return handleResponse(response, 'failed to load user Ai Preference');
}




export async function getMyFeedbacks(page = 0, size = 10) {
    const params = new URLSearchParams({
        page: page.toString(),
        size: size.toString()
    });

    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/user/feedbacks?${params}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load your feedbacks');
}

export async function getAllFeedbacksMetadata() {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/user/feedbacks/metadata`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load user Feedback Metadata');
}


export async function logoutUser() {
    const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
    });

    return handleResponse(response, 'failed to log out user');
}
