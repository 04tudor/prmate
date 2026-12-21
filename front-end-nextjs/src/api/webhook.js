import { handleResponse } from "@/api/handleResponse";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080";

export async function enableWebhookToken() {
  const response = await fetch(`${BASE_URL}/user/webhook-token`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return handleResponse(response, "failed to activate Webhook");
}

export async function disableWebhookToken() {
  const response = await fetch(`${BASE_URL}/user/webhook-token`, {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  await handleResponse(response, "failed to deactivate Webhook");
  return true;
}

export async function getActiveWebhookToken() {
  const response = await fetch(`${BASE_URL}/user/webhook-token`, {
    credentials: "include",
  });
  return handleResponse(response, "failed to load webhook token");
}

export function getWebhookUrl(token, provider = "bitbucket") {
  const normalizedProvider = provider === "github" ? "github" : "bitbucket";
  return `${BASE_URL}/webhook/${normalizedProvider}/${token}`;
}

export async function activateWebhookToken(token) {
  const params = new URLSearchParams({ token });
  const response = await fetch(`${BASE_URL}/user/webhook-token/activate?${params}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return handleResponse(response, "failed to activate your webhook");
}

export async function deleteAllInactiveWebhookTokens() {
  const response = await fetch(`${BASE_URL}/user/webhook-token/inactive`, {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    let errorText = "";
    try {
      const err = await response.json();
      errorText = err.message || "Server Error";
    } catch {
      errorText = (await response.text()) || "Unknown Error";
    }
    throw new Error(errorText);
  }

  const contentType = response.headers.get("content-type");
  if (response.status === 204 || !contentType?.includes("json")) {
    return { success: true, deletedCount: 0, message: "Deleted successfully" };
  }

  try {
    return await response.json();
  } catch {
    return { success: true, deletedCount: 0, message: "Deleted successfully" };
  }
}

