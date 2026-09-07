// Role predicates retained for the isolated SQLite regression services.
// Runtime identity verification lives in supabase-gateway.js and database RPCs.

export function isSenator(user) {
  return ["Senator", "Committee Chair", "Chair of Senate", "Pro Tempore"].includes(user?.role);
}

export function isChairOfSenate(user) {
  return user?.role === "Chair of Senate";
}

export function isProTempore(user) {
  return user?.role === "Pro Tempore";
}

export function isAdmin(user) {
  return user?.role === "Admin";
}

export function isPublicViewer(user) {
  return user?.role === "Public Viewer";
}
