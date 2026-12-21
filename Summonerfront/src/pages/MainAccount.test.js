import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("main account uses the account view and handles missing profiles", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: MainAccount } = await server.ssrLoadModule(
      "/src/pages/MainAccount.jsx",
    );
    const { ProfileContext } = await server.ssrLoadModule(
      "/src/context/ProfileContext.js",
    );
    const render = (value) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(
            ProfileContext.Provider,
            { value },
            React.createElement(MainAccount),
          ),
        ),
      );
    const user = { token: "test" };

    assert.match(render({ user: null }), /log in/);
    assert.match(render({ user, loading: true }), /Loading main account/);
    assert.match(
      render({ user, profile: { mainAccount: null }, loading: false }),
      /No main account selected/,
    );
    assert.match(
      render({
        user,
        profile: { mainAccount: null, mainAccountPuuid: "missing" },
        loading: false,
      }),
      /could not be found/,
    );
    assert.match(
      render({
        user,
        loading: false,
        profile: {
          mainAccount: { gameName: "Name", tagLine: "123", region: "eun1" },
          mainAccountPuuid: "puuid",
        },
      }),
      /Loading main account/,
    );
  } finally {
    await server.close();
  }
});
