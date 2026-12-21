import { test } from "node:test";
import assert from "node:assert/strict";
import { refreshAccount } from "./accountApi.js";

const account = { gameName: "Player", tagLine: "123", region: "eun1" };

test("refresh posts the selected account to the update route and returns fresh data", async (t) => {
  const data = { accountIdentity: { puuid: "player-puuid" }, accountEntries: [] };
  const fetch = t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => data,
  }));
  const signal = new AbortController().signal;
  assert.deepEqual(await refreshAccount(account, "player-puuid", signal), data);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, "/api/account/update");
  assert.equal(options.method, "POST");
  assert.equal(options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(options.body), account);
  assert.equal(options.signal, signal);
});

test("refresh reports Riot wait times and rejects data from a different player", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => ({
    ok: false,
    status: 429,
    headers: new Headers({ "Retry-After": "45" }),
  }));
  await assert.rejects(refreshAccount(account), /45 seconds/);
  fetch.mock.mockImplementation(async () => ({
    ok: true,
    json: async () => ({
      accountIdentity: { puuid: "other-player" },
      accountEntries: [],
    }),
  }));
  await assert.rejects(refreshAccount(account, "player-puuid"), /does not match/);
});
