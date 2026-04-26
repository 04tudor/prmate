const STORAGE_KEY = "pendingLoginConversionMethod";

export function rememberPendingLoginConversion(method) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(STORAGE_KEY, method);
}

export function trackPendingLoginConversion() {
  if (typeof window === "undefined") return;

  const method = sessionStorage.getItem(STORAGE_KEY);
  if (!method) return;

  sessionStorage.removeItem(STORAGE_KEY);
  window.dataLayer?.push({
    event: "login",
    method,
  });
}

