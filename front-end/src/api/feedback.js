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

export async function exportFeedbackPdf(feedbackId) {
    const response = await fetch(
        `${BASE_URL}/feedbacks/${feedbackId}/export-pdf`,
        {
            method: 'GET',
            credentials: 'include',
        }
    );

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to export PDF for feedback #${feedbackId}: ${errorText}`);
    }

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/pdf')) {
        const text = await response.text();
        throw new Error(`Unexpected response type: ${contentType}. Body: ${text}`);
    }

    const blob = await response.blob();
    const contentDisposition = response.headers.get('content-disposition') || '';
    const filename = getFilenameFromDisposition(contentDisposition, `feedback-${feedbackId}.pdf`);

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
}

function getFilenameFromDisposition(contentDisposition, fallback) {
    if (!contentDisposition) return fallback;

    const starMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (starMatch?.[1]) return decodeURIComponent(starMatch[1].trim());

    const plainMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
    if (plainMatch?.[1]) return plainMatch[1].trim();

    return fallback;
}

export async function getFeedbackSummary(page = 0, size = 10, filters = {}) {
    const params = new URLSearchParams({
        page: page.toString(),
        size: size.toString()
    });

    if (filters.repository && filters.repository !== 'all') {
        params.append('repository', filters.repository);
    }
    if (filters.author) {
        params.append('author', filters.author);
    }
    if (filters.type && filters.type !== 'all') {
        params.append('type', filters.type);
    }
    if (filters.prId) {
        params.append('prId', filters.prId);
    }

    const response = await fetch(
        `${BASE_URL}/feedbacks?${params}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load feedback summary');
}

export async function getFeedbackDetails(id) {
    const response = await fetch(
        `${BASE_URL}/feedbacks/${id}`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, `failed to load feedback details for #${id}`);
}

export async function getAllFeedbacksMetadata() {
    const response = await fetch(
        `${BASE_URL}/feedbacks/metadata`,
        {
            credentials: 'include'
        }
    );
    return handleResponse(response, 'failed to load user Feedback Metadata');
}