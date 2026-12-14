import { test } from "node:test";
import assert from "node:assert/strict";
import { getUserProfile, updateUserProfile, setMainAccount, trackAccount } from "./ProfileApi.js";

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

test("account selections use the authenticated profile routes", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({}) }));
    await setMainAccount("token", "puuid");
    assert.equal(fetch.mock.calls[0].arguments[0], "http://localhost:7070/user/me/main-account");
    assert.equal(fetch.mock.calls[0].arguments[1].method, "PUT");
    assert.equal(fetch.mock.calls[0].arguments[1].headers.Authorization, "Bearer token");
    assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1].body), { puuid: "puuid" });

    const account = { gameName: "Name", tagLine: "123", region: "eun1" };
    await trackAccount("token", account);
    assert.equal(fetch.mock.calls[1].arguments[0], "http://localhost:7070/user/me/tracked-accounts");
    assert.equal(fetch.mock.calls[1].arguments[1].method, "POST");
    assert.deepEqual(JSON.parse(fetch.mock.calls[1].arguments[1].body), account);
});
