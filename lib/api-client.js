// Session credentials live in HttpOnly cookies, never browser storage.
export class ApiError extends Error {
  constructor(message, status = 0, code = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function createApiClient({ fetchImpl = globalThis.fetch, timeoutMs = 20000 } = {}) {
  let signedIn = false;
  let refreshing = null;

  async function request(path, { method = "GET", body, authenticated = true, retryAuth = true } = {}) {
    if (!path.startsWith("/api/") || path.includes("\\") || path.includes("..")) throw new Error("Expected a same-origin API path.");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(path, {
        method,
        headers: {
          Accept: "application/json",
          'X-Senate-Request': '1',
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        credentials: "same-origin",
        redirect: "error",
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null);
      if (response.status === 401 && authenticated && retryAuth && !path.startsWith('/api/auth/')) {
        refreshing ||= request('/api/auth/refresh', { method: 'POST', authenticated: false, retryAuth: false }).finally(() => { refreshing = null; });
        await refreshing;
        return request(path, { method, body, authenticated, retryAuth: false });
      }
      if (!response.ok) {
        const message = typeof payload?.error === "string" ? payload.error : payload?.error?.message || payload?.message;
        throw new ApiError(message || `Request failed (${response.status}).`, response.status, payload?.code);
      }
      if (!payload || typeof payload !== "object") throw new ApiError("The server returned an invalid response. Reload to try again.", response.status);
      return payload;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(method === "GET"
        ? "The portal could not reach the server. Check your connection and retry."
        : "The request could not be confirmed. Refresh the record before trying again; the server may have saved it.");
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    request,
    get signedIn() { return signedIn; },
    clearSession() { signedIn = false; },
    async activateInvite({ token, refreshToken }) {
      await request('/api/auth/invite-session', { method: 'POST', body: { token, refreshToken }, authenticated: false });
      signedIn = true;
    },
    async restoreSession() {
      try { await request('/api/me'); signedIn = true; return true; }
      catch (error) { if ([401,403].includes(error.status)) { signedIn = false; return false; } throw error; }
    },
    async login(email, password) {
      const result = await request("/api/auth/login", { method: "POST", body: { email, password }, authenticated: false });
      if (!result.user?.id) throw new ApiError("The server did not return a valid sign-in session.");
      signedIn = true;
    },
    async logout() {
      const pending = request("/api/auth/logout", { method: "POST" });
      signedIn = false;
      await pending;
    },
  };
}

export function takeInviteSession(location, history) {
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (!fragment.has("access_token") && !fragment.has("refresh_token") && !fragment.has("error_description")) return null;
  // Fragments from Supabase are one-use UI input, never a route or stored state.
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  if (fragment.has("error_description")) return { error: "This invitation or recovery link has expired or is invalid. Ask the maintainer for a new link." };
  if (!["invite", "recovery"].includes(fragment.get("type")) || !fragment.get("access_token")) return { error: "Unsupported sign-in link. Use the pilot sign-in form or request a new invitation." };
  return { token: fragment.get("access_token"), refreshToken: fragment.get('refresh_token') };
}

export async function detectPortalMode(client) {
  const config = await client.request("/api/config", { authenticated: false });
  // Both servers explicitly declare their mode. A broken pilot deployment must
  // never turn into a believable but unrelated demonstration record.
  if (config.mode !== "pilot" && config.mode !== "demo") throw new ApiError("Portal mode is not configured. Ask the maintainer to check the server.");
  return config.mode;
}
