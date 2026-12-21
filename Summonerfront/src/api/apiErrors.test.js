import { test } from "node:test";
import assert from "node:assert/strict";
import { accountApiError } from "./apiErrors.js";

test("rate limit errors tell the user the server's wait time", async () => {
  const response = new Response("{}", { status: 429, headers: { "Retry-After": "116" } });
  assert.match((await accountApiError(response)).message, /116 seconds/);
});

test("rate limit errors handle missing or malformed wait headers", async () => {
  for (const header of [null, "invalid", "-3", "99999999999999999999999999"]) {
    const response = new Response("{}", {
      status: 429,
      headers: header ? { "Retry-After": header } : {},
    });
    assert.match((await accountApiError(response)).message, /Please wait/);
  }
});

test("other failures preserve backend explanations and handle proxy HTML", async () => {
  assert.match(
    (await accountApiError(new Response("", { status: 404 }))).message,
    /Account not found/,
  );
  assert.equal(
    (
      await accountApiError(
        new Response('{"message":"Riot API access was denied."}', { status: 502 }),
      )
    ).message,
    "Riot API access was denied.",
  );
  assert.match(
    (await accountApiError(new Response("<h1>Gateway timeout</h1>", { status: 504 })))
      .message,
    /HTTP 504/,
  );
});
