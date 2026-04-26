const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080";

async function fetchHtml(path, fallbackError) {
  const response = await fetch(`${backendUrl}${path}`, {
    credentials: "include",
    headers: {
      Accept: "text/html",
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || fallbackError);
  }

  return response.text();
}

export function getTermsAndConditionsHtml() {
  return fetchHtml("/terms/user", "Failed to load Terms and Conditions.");
}

export function getPrivacyPolicyHtml() {
  return fetchHtml("/terms/privacy", "Failed to load Privacy Policy.");
}

