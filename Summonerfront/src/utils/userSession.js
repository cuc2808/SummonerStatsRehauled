export function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    clearStoredUser();
    return null;
  }
}
export function saveStoredUser(user) {
  localStorage.setItem("user", JSON.stringify(user));
}
export function clearStoredUser() {
  localStorage.removeItem("user");
}

// Expiry is only a UI hint; authentication and roles are always checked by the backend.
export function isStoredSessionExpired() {
  try {
    const user = readStoredUser();
    if (!user?.token) return true;
    const payload = user.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    return !exp || exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
