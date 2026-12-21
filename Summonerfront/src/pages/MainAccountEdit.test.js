import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("main account edit handles guests, empty profiles and existing accounts", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: MainAccountEdit } = await server.ssrLoadModule(
      "/src/pages/MainAccountEdit.jsx",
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
            React.createElement(MainAccountEdit),
          ),
        ),
      );
    assert.match(render({ user: null }), /log in/);
    const user = { token: "token" };
    const empty = render({ user, profile: { mainAccount: null }, loading: false });
    assert.match(empty, /No main account selected/);
    assert.match(empty, /Save main account/);
    assert.doesNotMatch(empty, /Remove main account/);
    const existing = render({
      user,
      profile: {
        mainAccount: { gameName: "Name", tagLine: "123", region: "eun1" },
        mainAccountPuuid: "puuid",
      },
      loading: false,
    });

    assert.match(existing, /Name#123/);
    assert.match(existing, /Remove main account/);
    assert.match(existing, /background for your Main Account page/);
    const uncommonRegion = render({
      user,
      profile: {
        mainAccount: { gameName: "Name", tagLine: "123", region: "ph2" },
        mainAccountPuuid: "puuid",
      },
      loading: false,
    });

    assert.match(uncommonRegion, /<option value="PH2" selected="">PH2<\/option>/);
  } finally {
    await server.close();
  }
});

test("main account lookup validates Riot IDs and surfaces lookup failures", async (t) => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { riotSearchValues } = await server.ssrLoadModule(
      "/src/utils/accountIdentity.js",
    );
    const { findAccountIdentity } = await server.ssrLoadModule("/src/api/accountApi.js");
    const search = riotSearchValues(" Name # 123 ", "EUN1");
    assert.deepEqual(search, { gameName: "Name", tagLine: "123", region: "EUN1" });
    assert.throws(() => riotSearchValues("Name", "EUN1"), /name#tag/);
    const fetch = t.mock.method(globalThis, "fetch", async () => ({
      ok: false,
      status: 404,
    }));
    await assert.rejects(findAccountIdentity(search), /Account not found/);
    fetch.mock.mockImplementation(async () => ({
      ok: true,
      json: async () => ({
        accountIdentity: {
          puuid: "id",
          gameName: "Name",
          tagLine: "123",
          region: "eun1",
        },
      }),
    }));
    assert.equal((await findAccountIdentity(search)).puuid, "id");
  } finally {
    await server.close();
  }
});
