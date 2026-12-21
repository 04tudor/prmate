import { handleResponse } from "@/api/handleResponse";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080";

export async function getFeedbackSummary(page = 0, size = 10, filters = {}) {
  const params = new URLSearchParams({ page: page.toString(), size: size.toString() });

  if (filters.repository && filters.repository !== "all") params.append("repository", filters.repository);
  if (filters.author) params.append("author", filters.author);
  if (filters.type && filters.type !== "all") params.append("type", filters.type);
  if (filters.prId) params.append("prId", filters.prId);

  const response = await fetch(`${BASE_URL}/feedbacks?${params.toString()}`, { credentials: "include" });
  return handleResponse(response, "failed to load feedback summary");
}

export async function getFeedbackDetails(feedbackId) {
  const response = await fetch(`${BASE_URL}/feedbacks/${feedbackId}`, { credentials: "include" });
  return handleResponse(response, "Failed to load feedback details");
}

export async function getAllFeedbacksMetadata() {
  const response = await fetch(`${BASE_URL}/feedbacks/metadata`, { credentials: "include" });
  return handleResponse(response, "failed to load user Feedback Metadata");
}

export async function retryFailedFeedback(feedbackId) {
  const response = await fetch(`${BASE_URL}/feedbacks/${feedbackId}/retry`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return handleResponse(response, "Failed to retry feedback");
}

export async function getFeedbackRepositories() {
  const metadata = await getAllFeedbacksMetadata();
  return metadata?.repositories || [];
}

export async function getFeedbackAuthors() {
  const metadata = await getAllFeedbacksMetadata();
  return metadata?.authors || [];
}

export async function exportFeedbackPdf(feedbackId) {
  const response = await fetch(`${BASE_URL}/feedbacks/${feedbackId}/export-pdf`, {
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error("Failed to export feedback as PDF");
  }
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `feedback-${feedbackId}.pdf`;
  link.click();
  window.URL.revokeObjectURL(url);
}

