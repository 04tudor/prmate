const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080";

async function parseOrThrow(res, label) {
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`${label}: ${res.status} ${errorText}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export async function getAllPrompts() {
  const res = await fetch(`${BASE_URL}/admin/prompts`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return parseOrThrow(res, "Failed to fetch prompts");
}

export async function getPromptsByKey(promptKey) {
  const res = await fetch(`${BASE_URL}/admin/prompts/by-key/${promptKey}`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return parseOrThrow(res, "Failed to fetch prompts by key");
}

export async function getPromptById(id) {
  const res = await fetch(`${BASE_URL}/admin/prompts/${id}`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return parseOrThrow(res, "Failed to fetch prompt");
}

export async function createPrompt(data) {
  const res = await fetch(`${BASE_URL}/admin/prompts`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return parseOrThrow(res, "Failed to create prompt");
}

export async function updatePrompt(id, data) {
  const res = await fetch(`${BASE_URL}/admin/prompts/${id}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return parseOrThrow(res, "Failed to update prompt");
}

export async function activatePrompt(id) {
  const res = await fetch(`${BASE_URL}/admin/prompts/${id}/activate`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return parseOrThrow(res, "Failed to activate prompt");
}

export async function deletePrompt(id) {
  const res = await fetch(`${BASE_URL}/admin/prompts/${id}`, {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  return parseOrThrow(res, "Failed to delete prompt");
}

