import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import { matchMode } from "../utils/matchFormatting.js";

test("runes omit unused slots, roles have names and unfinished pages offer working navigation", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: Equipment } = await server.ssrLoadModule(
      "/src/components/matches/MatchEquipment.jsx",
    );
    const html = renderToStaticMarkup(
      React.createElement(Equipment, {
        player: { runes: [8005, 0, null] },
        assets: { runes: { 8005: { name: "Press the Attack", image: "/rune.png" } } },
      }),
    );
    assert.match(html, /Press the Attack/);
    assert.doesNotMatch(html, /Empty slot|Runes unavailable/);
    assert.equal((html.match(/<img /g) || []).length, 1);
    const { default: Role } = await server.ssrLoadModule(
      "/src/components/matches/MatchRole.jsx",
    );
    assert.match(
      renderToStaticMarkup(React.createElement(Role, { role: "UTILITY" })),
      /Support/,
    );
    const { default: Page } = await server.ssrLoadModule("/src/pages/Community.jsx");
    const page = renderToStaticMarkup(
      React.createElement(MemoryRouter, null, React.createElement(Page)),
    );
    assert.match(page, /COMING SOON/);
    assert.match(page, /href="\/champions"/);
    assert.equal(matchMode({ queueId: 710, gameMode: "CLASSIC" }), "Ranked 5s");
  } finally {
    await server.close();
  }
});

test("guest account navigation never exposes recent search or main-account controls; dates stay English", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  const previousWindow = globalThis.window,
    previousStorage = globalThis.localStorage;
  try {
    globalThis.window = { matchMedia: () => ({ matches: false }) };
    globalThis.localStorage = {
      getItem: (key) => (key === "recentSearch" ? "/account/Player/TAG/euw1" : null),
    };
    const { default: Menu } = await server.ssrLoadModule(
      "/src/components/layout/BurgerMenu.jsx",
    );
    const { ProfileContext } = await server.ssrLoadModule(
      "/src/context/ProfileContext.js",
    );
    const render = (pathname, user) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            ProfileContext.Provider,
            { value: { user } },
            React.createElement(Menu, { location: { pathname } }),
          ),
        ),
      );
    for (const path of [
      "/",
      "/account/Player/TAG/euw1",
      "/account-search",
      "/main-account",
    ]) {
      const html = render(path, null);
      assert.doesNotMatch(html, /Recent Search|Main Account/);
      assert.match(html, /Login/);
    }
    assert.match(render("/", { token: "test-session" }), /Recent Search/);
    const { default: Filters } = await server.ssrLoadModule(
      "/src/components/statistics/ArchiveFilters.jsx",
    );
    const filters = renderToStaticMarkup(
      React.createElement(Filters, { onApply: () => {} }),
    );
    assert.match(filters, /YYYY-MM-DD/);
    assert.doesNotMatch(filters, /type="date"|Match region|All regions/);
  } finally {
    globalThis.window = previousWindow;
    globalThis.localStorage = previousStorage;
    await server.close();
  }
});
