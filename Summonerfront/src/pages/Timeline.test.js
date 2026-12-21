import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";
import { archiveQuery, filterDates, sortChampionRows } from "../utils/archiveFilters.js";
import { getMatchPage, getMatchTimeline } from "../api/matchApi.js";
import { orderMatchCards } from "../utils/matchHistory.js";
import { createMatchLoader } from "../utils/matchLoader.js";
import { matchMode } from "../utils/matchFormatting.js";
import { getPlayerStatistics } from "../api/statisticsApi.js";
import { statisticsFixture } from "../fixtures/StatisticsFixture.test-helper.js";
import { matchFixture, matchCard } from "../fixtures/MatchFixture.test-helper.js";
import { timelineFixture } from "../fixtures/TimelineFixture.test-helper.js";

test("archive filters use UTC-inclusive end dates, normalized values and exact echoed samples", async () => {
  const dates = filterDates("2026-12-01", "2026-12-01");
  assert.deepEqual(dates, {
    from: "2026-12-01T00:00:00.000Z",
    to: "2026-12-02T00:00:00.000Z",
  });
  assert.throws(() => filterDates("2026-12-02", "2026-12-01"), /date range/);
  const filters = {
    queueId: 420,
    limit: 20,
    role: "middle",
    region: "EUN1",
    patch: "16.24",
    champion: "Ahri",
    ...dates,
  };
  assert.equal(archiveQuery(filters).get("region"), "eun1");
  assert.equal(archiveQuery(filters).get("role"), "MIDDLE");
  const previous = globalThis.fetch;
  try {
    const data = statisticsFixture();
    Object.assign(data.sample.filters, {
      role: "MIDDLE",
      region: "eun1",
      patch: "16.24",
      champion: "Ahri",
      from: Date.parse(dates.from),
      to: Date.parse(dates.to),
    });
    globalThis.fetch = async (url) => {
      const query = new URL(url, "http://local").searchParams;
      assert.equal(query.get("patch"), "16.24");
      assert.equal(query.get("champion"), "Ahri");
      return Response.json(data);
    };
    assert.equal((await getPlayerStatistics("player-1", filters)).sample.gamesUsed, 20);
    data.sample.filters.patch = "16.23";
    await assert.rejects(getPlayerStatistics("player-1", filters), /do not match/);
  } finally {
    globalThis.fetch = previous;
  }
});

test("filtered history requests include server-side sort; null statistics sort last", async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      const q = new URL(url, "http://local").searchParams;
      assert.equal(q.get("sort"), "kills");
      assert.equal(q.get("region"), "eun1");
      assert.equal(q.get("offset"), "20");
      return Response.json({
        matches: [matchCard()],
        offset: 20,
        limit: 20,
        hasMore: false,
      });
    };
    await getMatchPage("player-1", 20, undefined, { sort: "kills", region: "EUN1" });
  } finally {
    globalThis.fetch = previous;
  }
  const a = matchCard(1),
    b = matchCard(2),
    unknown = matchCard(3);
  a.player.kills = 20;
  b.player.kills = 5;
  unknown.player.kills = null;
  assert.deepEqual(
    orderMatchCards([unknown, b, a], "kills").map((m) => m.matchId),
    ["EUN1_1", "EUN1_2", "EUN1_3"],
  );
  assert.deepEqual(
    orderMatchCards([b, a], "oldest").map((m) => m.matchId),
    ["EUN1_1", "EUN1_2"],
  );
  const rows = [
    { champion: { key: 1 }, statistics: { winRate: null } },
    { champion: { key: 2 }, statistics: { winRate: 60 } },
  ];
  assert.deepEqual(
    sortChampionRows(rows, "winRate").map((r) => r.champion.key),
    [2, 1],
  );
});

test("timeline validates identity and shares successful calls while permitting retry after 429", async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async (url) => {
      calls++;
      assert.equal(url, "/api/match/EUN1_1/timeline?region=eun1");
      if (calls === 1)
        return Response.json({}, { status: 429, headers: { "Retry-After": "12" } });
      return Response.json(timelineFixture());
    };
    const loader = createMatchLoader(getMatchTimeline, 2);
    await assert.rejects(loader.load(matchCard()), /12 seconds/);
    const first = loader.load(matchCard());
    assert.equal(first, loader.load(matchCard()));
    await first;
    await loader.load(matchCard());
    assert.equal(calls, 2);
    globalThis.fetch = async () =>
      Response.json({ ...timelineFixture(), matchId: "EUW1_1" });
    await assert.rejects(getMatchTimeline(matchCard()), /invalid/);
  } finally {
    globalThis.fetch = previous;
  }
});

test("timeline is lazy and provides accessible curves, controls, item undo and exact nullable values", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = () => {
      throw new Error("Timeline must not load before selecting its tab");
    };
    const { default: MatchDetails } = await server.ssrLoadModule(
      "/src/components/matches/MatchDetails.jsx",
    );
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MatchDetails, { match: matchFixture(), puuid: "player-1" }),
      ),
    );
    assert.match(html, /role="tab"[^>]*>Timeline/);
    assert.doesNotMatch(html, /aria-label="Match timeline"/);
    const { default: MatchTimelineView } = await server.ssrLoadModule(
      "/src/components/matches/MatchTimelineView.jsx",
    );
    const timeline = renderToStaticMarkup(
      React.createElement(MatchTimelineView, {
        data: timelineFixture(),
        puuid: "player-1",
      }),
    );
    assert.match(timeline, /Gold difference over time/);
    assert.match(timeline, /aria-label="Match time"/);
    assert.match(timeline, /Skill level-up order/);
    assert.match(timeline, /undid item change/);
    assert.match(timeline, /DRAGON/);
    assert.match(timeline, /Exact frame values/);
    assert.match(timeline, /—/);
  } finally {
    globalThis.fetch = previous;
    await server.close();
  }
});

test("Arena displays six real subteams and placements without blue/red objectives or timeline requests", async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    appType: "custom",
  });
  try {
    const { default: MatchDetails } = await server.ssrLoadModule(
      "/src/components/matches/MatchDetails.jsx",
    );
    const match = matchFixture();
    Object.assign(match, {
      gameMode: "CHERRY",
      queueId: 1740,
      teams: Array.from({ length: 6 }, (_, index) => ({
        teamId: index + 1,
        placement: index + 1,
        kills: 21,
        gold: 36000,
        objectives: {},
      })),
    });
    assert.equal(matchMode(match), "Arena");
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(MatchDetails, { match, puuid: "player-1" }),
      ),
    );
    assert.match(html, /Arena results/);
    for (let id = 1; id <= 6; id++)
      assert.match(html, new RegExp(`Team ${id} · Place ${id}`));
    assert.doesNotMatch(
      html,
      /role="tab"[^>]*>Timeline|First blood|Dragons|Blue team|Red team/,
    );
    assert.match(html, /Timeline is not available for Arena/);
  } finally {
    await server.close();
  }
});

test("archive dates reject impossible dates and localized formats", () => {
  for (const invalid of [
    "2026-02-29",
    "2026-02-31",
    "2026-13-01",
    "20/12/2026",
    "2026-2-1",
  ])
    assert.throws(() => filterDates(invalid, ""), /YYYY-MM-DD/);
  assert.equal(filterDates("2024-02-29", "2024-02-29").to, "2024-03-01T00:00:00.000Z");
});
