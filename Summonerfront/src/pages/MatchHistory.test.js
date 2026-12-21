import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("match history initially renders collapsed accessible cards without fetching details", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = () => {
      throw new Error("Collapsed cards must not fetch details");
    };
    const { default: MatchHistory } = await server.ssrLoadModule(
      "/src/components/matches/MatchHistory.jsx",
    );
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MatchHistory, {
          puuid: "player-1",
          revision: 1,
          initialMatches: [
            {
              matchId: "EUN1_1",
              championId: "Ahri",
              win: true,
              kills: 7,
              deaths: 2,
              assists: 8,
              gameCreation: 1000,
              gameDuration: 1800,
            },
          ],
        }),
      ),
    );
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, /Ahri/);
    assert.match(html, /Victory/);
    assert.doesNotMatch(html, /role="tabpanel"/);
  } finally {
    globalThis.fetch = previous;
    await server.close();
  }
});
