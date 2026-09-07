import { ApiError } from "./errors.js";

export function readSupabaseConfig(env = process.env) {
  const rawUrl = env.SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  if (!rawUrl || !key) throw new Error("Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY before starting the pilot. Use npm start for the isolated demonstration.");
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error("SUPABASE_URL must be a valid HTTPS URL."); }
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("SUPABASE_URL must be an HTTPS origin (HTTP is allowed only for local development).");
  }
  // Decode configuration only, never a caller identity.
  let isAnonKey = false;
  try { isAnonKey = JSON.parse(Buffer.from(key.split(".")[1], "base64url")).role === "anon"; } catch { /* Not a legacy anon key. */ }
  if (!key.startsWith("sb_publishable_") && !isAnonKey) throw new Error("Use a Supabase publishable or legacy anon key. Privileged keys are not supported by this application.");
  return { supabaseUrl: url.origin, supabasePublishableKey: key };
}

export function createSupabaseGateway(config, fetchImpl = fetch) {
  async function request(path, { token, method = "GET", body, auth = false } = {}) {
    let response;
    try {
      response = await fetchImpl(`${config.supabaseUrl}${path}`, {
        method,
        headers: { apikey: config.supabasePublishableKey, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(12000), redirect: "error",
      });
    } catch { throw new ApiError(503, "The Senate data service is unavailable. Try again shortly."); }
    let data = null;
    try { data = await response.json(); } catch { /* Logout may return no body. */ }
    if (response.ok) return data;
    if (response.status === 429) throw new ApiError(429, "Too many requests. Please wait before trying again.");
    if (response.status >= 500) throw new ApiError(503, "The Senate data service is unavailable. Try again shortly.");
    if (auth) throw new ApiError(401, "Sign-in failed or the session expired. Use your invited account and try again.");
    const code = data?.code;
    if (["PT400", "PT401", "PT403", "PT404", "PT409"].includes(code)) throw new ApiError(Number(code.slice(2)), String(data.message || "The operation was not allowed.").slice(0, 300));
    if (response.status === 401) throw new ApiError(401, "Your session expired. Sign in again.");
    if (code === "42501" || response.status === 403) throw new ApiError(403, "You do not have permission to access this record or perform this action.");
    if (["23505", "40001", "40P01"].includes(code)) throw new ApiError(409, "This record changed or the action was already recorded. Reload before continuing.");
    if (["23514", "23503", "23502", "22P02", "22023", "P0001"].includes(code)) throw new ApiError(400, "The operation does not meet the workflow requirements. Check the required fields and current bill status.");
    if (code === "P0002") throw new ApiError(404, "Record not found.");
    throw new ApiError(502, "The data service could not complete this operation.");
  }
  return {
    async verifyUser(token) {
      const user = await request("/auth/v1/user", { token, auth: true });
      if (!user?.id || !user.email_confirmed_at || user.is_anonymous === true) throw new ApiError(401, "A verified, invited account is required.");
      return { id: user.id };
    },
    async login(email, password) {
      const session = await request("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password }, auth: true });
      if (!session?.access_token) throw new ApiError(401, "Sign-in failed.");
      return { access_token: session.access_token, refresh_token: session.refresh_token, expires_in: session.expires_in };
    },
    refresh: (refresh_token) => request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token }, auth: true }),
    logout: (token) => request("/auth/v1/logout?scope=local", { token, method: "POST", auth: true }),
    setPassword: (token, password) => request("/auth/v1/user", { token, method: "PUT", body: { password }, auth: true }),
    rpc: (name, args = {}, token) => request(`/rest/v1/rpc/${name}`, { token, method: "POST", body: args }),
  };
}

export function bearerFromRequest(req) {
  const match = /^Bearer ([^\s,]+)$/i.exec(req.get("authorization") || "");
  if (!match || match[1].length > 16384) throw new ApiError(401, "Sign in with an invited Senate account.");
  return match[1];
}
