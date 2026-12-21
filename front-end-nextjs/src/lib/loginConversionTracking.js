const STORAGE_METHOD_KEY = "pendingLoginConversionMethod";
const STORAGE_EVENT_KEY = "pendingLoginConversionEvent";
const AUTH_EVENT_PARAM = "auth_event";
const AUTH_METHOD_PARAM = "auth_method";

function pushAuthEvent(event, method) {
  if (typeof window === "undefined" || !event || !method) return;
  window.dataLayer?.push({ event, method });
}

function clearPendingTracking() {
  sessionStorage.removeItem(STORAGE_METHOD_KEY);
  sessionStorage.removeItem(STORAGE_EVENT_KEY);
}

export function rememberPendingLoginConversion(method, event = "login") {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(STORAGE_METHOD_KEY, method);
  sessionStorage.setItem(STORAGE_EVENT_KEY, event);
}

export function trackPendingLoginConversion() {
  if (typeof window === "undefined") return;

  const method = sessionStorage.getItem(STORAGE_METHOD_KEY);
  if (!method) return;

  const event = sessionStorage.getItem(STORAGE_EVENT_KEY) || "login";
  clearPendingTracking();
  pushAuthEvent(event, method);
}

export function trackAuthEventFromUrl() {
  if (typeof window === "undefined") return false;

  const url = new URL(window.location.href);
  const authEvent = url.searchParams.get(AUTH_EVENT_PARAM);
  const authMethod = url.searchParams.get(AUTH_METHOD_PARAM);

  if (!authEvent || !authMethod) {
    return false;
  }

  pushAuthEvent(authEvent, authMethod);
  clearPendingTracking();

  url.searchParams.delete(AUTH_EVENT_PARAM);
  url.searchParams.delete(AUTH_METHOD_PARAM);
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
  return true;
}
