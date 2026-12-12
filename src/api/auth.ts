import { API_BASE } from "./client";

async function authUnavailableCode(response: Response): Promise<string> {
  if (response.status === 503) {
    const payload = await response.json().catch(() => null);
    if (
      payload?.detail === "username_auth_missing_config" ||
      payload?.detail === "username_auth_migration_missing" ||
      payload?.detail === "username_auth_permission_denied"
    ) {
      return payload.detail;
    }
  }
  return "username_auth_unavailable";
}

export async function signInByUsername(username: string, password: string): Promise<string | null> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    cache: "no-store",
  });
  if (response.status === 400 || response.status === 401) return "invalid_credentials";
  if (response.status === 429) return "over_request_rate_limit";
  if (!response.ok) return authUnavailableCode(response);
  const result = await response.json().catch(() => null);
  if (typeof result?.access_token !== "string" || !result.access_token) {
    return "username_auth_unavailable";
  }
  localStorage.setItem("sentineliot_session", result.access_token);
  window.dispatchEvent(new Event("sentineliot-auth-change"));
  return null;
}
