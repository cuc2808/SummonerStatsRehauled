import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("tracked accounts link to their own encoded account pages", async () => {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => null },
  });
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: UserOverview } = await server.ssrLoadModule(
      "/src/pages/UserOverview.jsx",
    );
    const { ProfileContext } = await server.ssrLoadModule(
      "/src/context/ProfileContext.js",
    );
    const render = (trackedAccounts) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            ProfileContext.Provider,
            {
              value: { profile: { trackedAccounts }, loading: false, error: "" },
            },
            React.createElement(UserOverview),
          ),
        ),
      );
    const html = render([
      { gameName: "A B", tagLine: "C#D", region: "eun1" },
      { gameName: "A B", tagLine: "C#D", region: "euw1" },
    ]);
    assert.match(html, /href="\/account\/A%20B\/C%23D\/eun1"/);
    assert.match(html, /href="\/account\/A%20B\/C%23D\/euw1"/);
    assert.equal((html.match(/>View Account<\/a>/g) || []).length, 2);
    assert.equal((html.match(/Loading account\.\.\./g) || []).length, 2);
    assert.doesNotMatch(render([]), />View Account<\/a>/);
  } finally {
    await server.close();
    if (previousStorage)
      Object.defineProperty(globalThis, "localStorage", previousStorage);
    else delete globalThis.localStorage;
  }
});

test("account summaries display ranked and unranked account details", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: AccountSummary } = await server.ssrLoadModule(
      "/src/components/accounts/AccountSummary.jsx",
    );
    const account = { gameName: "Player", tagLine: "123", region: "eun1" };
    const render = (details) =>
      renderToStaticMarkup(React.createElement(AccountSummary, { account, details }));
    const ranked = render({
      accountState: { profileIconId: 7, summonerLevel: 42 },
      accountEntries: [
        {
          queueType: "RANKED_SOLO_5x5",
          tier: "GOLD",
          rank: "II",
          leaguePoints: 0,
          wins: 3,
          losses: 2,
        },
      ],
    });
    for (const text of [
      "Player",
      "#123",
      "EUN1",
      "Level 42",
      "GOLD II",
      "0 LP",
      "60.00% win rate",
      "3W / 2L",
    ]) {
      assert.ok(ranked.includes(text), `Missing ${text}`);
    }
    assert.match(ranked, /profileicon\/7\.png/);
    const unranked = render({ accountState: null, accountEntries: [] });
    assert.match(unranked, /Unranked/);
    assert.match(unranked, /profileicon\/29\.png/);
    assert.doesNotMatch(unranked, /win rate| LP/);
  } finally {
    await server.close();
  }
});
