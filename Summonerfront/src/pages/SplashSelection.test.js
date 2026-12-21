import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("saved splash art is used on overview and account search", async () => {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) =>
        key === "user"
          ? '{"username":"User","token":"token"}'
          : key === "user.selectedWallpaper"
            ? "Legacy_0"
            : null,
    },
  });
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: Overview } = await server.ssrLoadModule("/src/pages/Overview.jsx");
    const { default: AccountSearch } = await server.ssrLoadModule(
      "/src/pages/AccountSearch.jsx",
    );
    const { default: SplashPicker } = await server.ssrLoadModule(
      "/src/components/profile/SplashPicker.jsx",
    );
    const { ProfileContext } = await server.ssrLoadModule(
      "/src/context/ProfileContext.js",
    );
    const render = (Component, value) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            ProfileContext.Provider,
            { value },
            React.createElement(Component),
          ),
        ),
      );
    const context = {
      user: { token: "token" },
      profile: { trackedAccounts: [] },
      splash: { id: "103001", championId: "Ahri", num: 1, name: "Midnight Ahri" },
    };
    const overview = render(Overview, context);
    assert.match(overview, /champion\/splash\/Ahri_1\.jpg/);
    assert.match(
      overview,
      /class="layer-back"[^>]*--layer-back-height:\d+(?:\.\d+)?vh;--layer-back-top:-?\d+(?:\.\d+)?vh/,
    );
    assert.match(render(AccountSearch, context), /champion\/splash\/Ahri_1\.jpg/);
    assert.match(render(SplashPicker, context), /Midnight Ahri/);
    assert.match(
      render(Overview, { ...context, splash: null }),
      /champion\/splash\/Legacy_0\.jpg/,
    );
    assert.match(
      render(SplashPicker, { ...context, splashError: "Loading failed" }),
      /Loading failed/,
    );
  } finally {
    await server.close();
    if (previousStorage)
      Object.defineProperty(globalThis, "localStorage", previousStorage);
    else delete globalThis.localStorage;
  }
});
