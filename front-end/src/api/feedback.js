import {handleResponse} from "./handleResponse";
const BASE_URL = process.env.REACT_APP_BACKEND_URL;


export async function retryFailedFeedback(feedbackId) {
    const response = await fetch(
        `${BASE_URL}/feedbacks/${feedbackId}/retry`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    return handleResponse(response, `failed to retry feedback #${feedbackId}`);
}