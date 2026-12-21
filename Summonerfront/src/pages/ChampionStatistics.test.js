import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import { championStatisticsFixture } from "../fixtures/ChampionStatisticsFixture.test-helper.js";

test("champion statistics show sample denominators, linked matchups and the shared duration chart", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { ChampionStatisticsView } = await server.ssrLoadModule(
      "/src/components/champions/ChampionStatistics.jsx",
    );
    const render = (data) =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(ChampionStatisticsView, {
            data,
            championName: "Ahri",
          }),
        ),
      );
    const html = render(championStatisticsFixture());
    for (const text of [
      "40 champion games",
      "1000 sampled matches",
      "Pick rate",
      "Ban rate",
      "40 / 1000 sampled matches",
      "20 / 800 matches with known bans",
      "Strong Against",
      "Weak Against",
      "20 games",
      "same position",
      "Win rate by game duration",
    ])
      assert.ok(html.includes(text), text);
    assert.match(html, /href="\/champions\/Lux"/);
    assert.match(html, /href="\/champions\/Garen"/);
    assert.match(html, /80\.0%/);
    assert.match(html, /30\.0%/);
    assert.match(html, /<svg/);
    const empty = render(championStatisticsFixture("Ahri", { appearances: 0, pool: 0 }));
    assert.match(empty, /No appearances for Ahri/);
    assert.match(empty, /Not available/);
    assert.doesNotMatch(empty, /<svg/);
    const small = render(championStatisticsFixture("Ahri", { appearances: 2 }));
    assert.match(small, /Small sample/);
    assert.equal((small.match(/No qualifying matchups/g) || []).length, 2);
  } finally {
    await server.close();
  }
});
