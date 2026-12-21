import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import { statisticsFixture } from "../fixtures/StatisticsFixture.test-helper.js";

test("shared player statistics show honest samples, champion links and accessible duration data", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { PlayerStatisticsView, CompactPlayerStatistics } = await server.ssrLoadModule(
      "/src/components/statistics/PlayerStatistics.jsx",
    );
    const render = (component, props) =>
      renderToStaticMarkup(
        React.createElement(MemoryRouter, null, React.createElement(component, props)),
      );
    const data = statisticsFixture();
    const html = render(PlayerStatisticsView, { data });
    for (const text of [
      "Games played",
      "Win rate",
      "Average KDA",
      "CS / min",
      "Gold / min",
      "Damage / min",
      "Kill participation",
      "valid games",
      "archived games",
      "Most played champions",
      "Win rate by game duration",
      "View duration data",
    ])
      assert.ok(html.includes(text), text);
    assert.match(html, /href="\/champions\/Ahri"/);
    assert.match(html, /<svg/);
    assert.match(html, /<table/);
    assert.equal((html.match(/<circle/g) || []).length, 1); // Empty buckets do not become zero points.
    const empty = render(PlayerStatisticsView, {
      data: statisticsFixture("player-1", { games: 0 }),
    });
    assert.match(empty, /No qualifying matches/);
    assert.match(empty, /Not available/);
    assert.doesNotMatch(empty, /<svg/);
    const small = statisticsFixture("player-1", { games: 2 });
    assert.match(render(PlayerStatisticsView, { data: small }), /Small sample/);
    assert.match(render(CompactPlayerStatistics, { data }), /latest 20 archived games/);
    assert.match(
      render(CompactPlayerStatistics, { loading: true }),
      /Loading match statistics/,
    );
    const error = render(CompactPlayerStatistics, { error: "Offline", onRetry() {} });
    assert.match(error, /role="alert"/);
    assert.match(error, /Retry statistics/);
  } finally {
    await server.close();
  }
});
