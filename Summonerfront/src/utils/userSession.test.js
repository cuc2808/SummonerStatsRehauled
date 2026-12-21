import { test } from "node:test";
import { Buffer } from "node:buffer";
import assert from "node:assert/strict";
import {
  readStoredUser,
  saveStoredUser,
  clearStoredUser,
  isStoredSessionExpired,
} from "./userSession.js";

test("session cache handles broken data, expiry and logout", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    },
  });
  try {
    assert.equal(readStoredUser(), null);
    data.set("user", "broken-json");
    assert.equal(readStoredUser(), null);
    assert.equal(data.has("user"), false);
    const user = (exp) => ({
      username: "Example",
      token: `header.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.signature`,
    });
    saveStoredUser(user(Math.floor(Date.now() / 1000) + 3600));
    assert.equal(readStoredUser().username, "Example");
    assert.equal(isStoredSessionExpired(), false);
    saveStoredUser(user(1));
    assert.equal(isStoredSessionExpired(), true);
    saveStoredUser({ token: "invalid" });
    assert.equal(isStoredSessionExpired(), true);
    clearStoredUser();
    assert.equal(readStoredUser(), null);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
});
