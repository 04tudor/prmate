import {handleResponse} from "./handleResponse";


export async function retryFailedFeedback(feedbackId) {
    const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/feedbacks/${feedbackId}/retry`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        }
    );
    return handleResponse(response, `failed to retry feedback #${feedbackId}`);
}