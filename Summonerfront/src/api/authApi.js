import { saveStoredUser } from "../utils/userSession.js";

async function authenticate(path, username, password) {
  const response = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (response.ok && response.status !== 226) {
    const user = await response.clone().json();
    if (!user.token || !user.username)
      throw new Error("Login response is incomplete. Please try logging in.");
    saveStoredUser(user);
  }
  return response;
}

export function register(username, password) {
  return authenticate("register", username, password);
}

export function login(username, password) {
  return authenticate("login", username, password);
}

export function refreshSession() {
  return fetch("/api/auth/refresh", { method: "POST" });
}
export function logout() {
  return fetch("/api/auth/logout", { method: "POST" });
}
