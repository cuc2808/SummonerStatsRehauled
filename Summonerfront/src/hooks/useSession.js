import { useEffect, useState } from "react";
import { refreshSession } from "../api/authApi.js";
import {
  readStoredUser,
  saveStoredUser,
  clearStoredUser,
  isStoredSessionExpired,
} from "../utils/userSession.js";

// The server checks the HttpOnly cookie. The browser only keeps the returned access token.
export default function useSession() {
  const [user, setUser] = useState(readStoredUser);
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const response = await refreshSession();
        if (!response.ok) {
          if (response.status === 401 && active) {
            if (isStoredSessionExpired()) {
              clearStoredUser();
              setUser(null);
            }
          }
          return;
        }
        const saved = await response.json();
        if (active && saved.token && saved.username) {
          saveStoredUser(saved);
          setUser(saved);
        }
      } catch {
        /* Keep the current session during a temporary network outage. */
      }
    }
    restore();
    const interval = setInterval(restore, 10 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);
  return user;
}
