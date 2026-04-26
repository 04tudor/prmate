import { handleResponse } from "@/api/handleResponse";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080";

export async function getUserStats(username) {
  const response = await fetch(`${BASE_URL}/statistics/user/${username}`, { credentials: "include" });
  return handleResponse(response, "Failed to load user statistics");
}

export async function getCostStats(params = {}) {
  const queryString = new URLSearchParams(params).toString();
  const url = `${BASE_URL}/statistics/cost${queryString ? `?${queryString}` : ""}`;
  const response = await fetch(url, { credentials: "include" });
  return handleResponse(response, "Failed to load cost statistics");
}

export async function getDistinctReposByUsername(username) {
  const response = await fetch(`${BASE_URL}/statistics/user/${username}/repos`, { credentials: "include" });
  return handleResponse(response, "Failed to load repositories");
}

