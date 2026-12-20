import { test } from "node:test";
import assert from "node:assert/strict";
import { RegisterApi, LoginApi } from "./ApiClient.js";

test("registration persists the returned session and failed login preserves it", async () => {
    const previousFetch = globalThis.fetch, previousStorage = globalThis.localStorage;
    const stored = new Map();
    globalThis.localStorage = { setItem: (key, value) => stored.set(key, value) };
    try {
        globalThis.fetch = async () => Response.json({ username: "new-player", token: "token", roles: ["USER"] });
        await RegisterApi("new-player", "password");
        assert.equal(JSON.parse(stored.get("user")).token, "token");
        globalThis.fetch = async () => Response.json({ message: "Invalid login" }, { status: 401 });
        await LoginApi("wrong", "wrong");
        assert.equal(JSON.parse(stored.get("user")).username, "new-player");
    } finally { globalThis.fetch = previousFetch; globalThis.localStorage = previousStorage; }
});
