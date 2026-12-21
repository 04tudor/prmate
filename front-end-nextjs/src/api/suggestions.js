import { handleResponse } from "@/api/handleResponse";
import { SuggestionDto } from "@/dto/SuggestionDto";

const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080";

export async function getSuggestions(page = 0, size = 10) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  const response = await fetch(`${BASE_URL}/suggestions?${params.toString()}`, { credentials: "include" });

  const data = await handleResponse(response, "Failed to load suggestions");
  return {
    ...data,
    content: (data.content || []).map(SuggestionDto.fromApiResponse),
  };
}

export async function createSuggestion(payload) {
  const response = await fetch(`${BASE_URL}/suggestions`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await handleResponse(response, "Failed to create suggestion");
  return SuggestionDto.fromApiResponse(data);
}

export async function voteSuggestion(id, voteType) {
  const params = new URLSearchParams({ voteType });
  const response = await fetch(`${BASE_URL}/suggestions/${id}/vote?${params.toString()}`, {
    method: "POST",
    credentials: "include",
  });

  const data = await handleResponse(response, "Failed to vote on suggestion");
  return SuggestionDto.fromApiResponse(data);
}

