const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080";

async function parseOrThrow(response, label) {
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`${label}: ${response.status} ${errorText}`);
  }
  return response;
}

export async function getAuditLogById(id) {
  const response = await fetch(`${BASE_URL}/admin/audit/${id}`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  await parseOrThrow(response, "Audit detail API error");
  return response.json();
}

export async function getAllAuditLogs(page = 0, size = 50) {
  const response = await fetch(`${BASE_URL}/admin/audit?page=${page}&size=${size}`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  await parseOrThrow(response, "Audit API error");
  return response.json();
}

export async function filterAuditLogs(filters = {}, page = 0, size = 50) {
  const { username, status, method, path, from, to } = filters;
  const params = new URLSearchParams();
  if (username) params.append("username", username);
  if (status) params.append("status", status);
  if (method) params.append("method", method);
  if (path) params.append("path", path);
  if (from) params.append("from", from);
  if (to) params.append("to", to);
  params.append("page", String(page));
  params.append("size", String(size));

  const response = await fetch(`${BASE_URL}/admin/audit/filter?${params.toString()}`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  await parseOrThrow(response, "Audit filter API error");
  return response.json();
}

export async function cleanupAuditLogs(days = 30) {
  const response = await fetch(`${BASE_URL}/admin/audit/cleanup?days=${days}`, {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  await parseOrThrow(response, "Audit cleanup API error");
  return response.text();
}

export async function getAuditStats() {
  const response = await fetch(`${BASE_URL}/admin/audit/stats`, {
    method: "GET",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  await parseOrThrow(response, "Audit stats API error");
  return response.json();
}

