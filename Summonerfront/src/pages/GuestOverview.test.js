import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("guests can search and discover registration before the dashboard preview", async () => {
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
    const { default: GuestOverview } = await server.ssrLoadModule(
      "/src/pages/GuestOverview.jsx",
    );
    const { ProfileContext } = await server.ssrLoadModule(
      "/src/context/ProfileContext.js",
    );
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(
          ProfileContext.Provider,
          { value: { user: null } },
          React.createElement(GuestOverview),
        ),
      ),
    );
    assert.match(html, /Find your League account/);
    assert.match(html, /placeholder="Name#TAG"/);
    assert.match(html, /href="\/register"/);
    assert.match(html, /href="#dashboard-preview"/);
    assert.ok(html.indexOf('href="/register"') < html.indexOf('id="dashboard-preview"'));
    assert.doesNotMatch(
      html,
      /Look up your League of Legends account to view your stats and progress/,
    );
  } finally {
    await server.close();
    if (previousStorage)
      Object.defineProperty(globalThis, "localStorage", previousStorage);
    else delete globalThis.localStorage;
  }
});
