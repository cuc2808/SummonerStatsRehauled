import { test } from "node:test";
import assert from "node:assert/strict";
import { getUserProfile, updateUserProfile } from "./ProfileApi.js";

test("profile requests authenticate and save the selected values", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () => ({
        ok: true,
        json: async () => ({ displayName: "Summoner", profilePicId: "29" })
    }));
    const signal = new AbortController().signal;
    await getUserProfile("token", signal);
    assert.equal(fetch.mock.calls[0].arguments[1].headers.Authorization, "Bearer token");
    assert.equal(fetch.mock.calls[0].arguments[1].signal, signal);

    const saved = await updateUserProfile("token", "Summoner", "29");
    assert.equal(fetch.mock.calls[1].arguments[1].method, "PUT");
    assert.deepEqual(JSON.parse(fetch.mock.calls[1].arguments[1].body), saved);
    await updateUserProfile("token", "Summoner", null);
    assert.equal(JSON.parse(fetch.mock.calls[2].arguments[1].body).profilePicId, null);
});

test("profile requests surface server errors", async (t) => {
    t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 401 }));
    await assert.rejects(getUserProfile("expired"), /401/);
});
