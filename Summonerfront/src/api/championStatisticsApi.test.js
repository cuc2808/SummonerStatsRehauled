import { test } from "node:test";
import assert from "node:assert/strict";
import { getChampionStatistics } from "./championStatisticsApi.js";
import { championStatisticsFixture } from "../fixtures/ChampionStatisticsFixture.test-helper.js";

test("champion statistics use read-only filters and validate the returned champion and sample", async () => {
  const previous = globalThis.fetch;
  try {
    const signal = new AbortController().signal;
    globalThis.fetch = async (url, options) => {
      assert.equal(
        url,
        "/api/champion/Ahri/statistics?queueId=420&limit=100&role=MIDDLE&region=eun1",
      );
      assert.equal(options.signal, signal);
      assert.equal(options.method, undefined);
      return Response.json(
        championStatisticsFixture("Ahri", { role: "MIDDLE", region: "eun1", limit: 100 }),
      );
    };
    const data = await getChampionStatistics(
      "Ahri",
      { role: "middle", region: "EUN1", limit: 100 },
      signal,
    );
    assert.equal(data.pickedGames, 40);
    assert.equal(data.totalRelevantGames, 100);
    assert.equal(data.gamesWithBans, 80);
    assert.equal(data.bannedGames, 20);
  } finally {
    globalThis.fetch = previous;
  }
});

test("champion statistics reject mixed identities, bad denominators, small matchups and proxy failures", async () => {
  const previous = globalThis.fetch;
  try {
    const wrongFilter = championStatisticsFixture();
    wrongFilter.sample.filters.role = "TOP";
    const denominator = championStatisticsFixture();
    denominator.bannedGames = denominator.gamesWithBans + 1;
    const smallMatchup = championStatisticsFixture();
    smallMatchup.strongAgainst[0].gamesPlayed = 19;
    const corruptMetrics = championStatisticsFixture();
    corruptMetrics.statistics.goldPerMinute = -1;
    for (const body of [
      null,
      {},
      championStatisticsFixture("Lux"),
      wrongFilter,
      denominator,
      smallMatchup,
      corruptMetrics,
    ]) {
      globalThis.fetch = async () => Response.json(body);
      await assert.rejects(getChampionStatistics("Ahri"), /do not match/);
    }
    globalThis.fetch = async () =>
      Response.json({ message: "Statistics temporarily unavailable" }, { status: 503 });
    await assert.rejects(getChampionStatistics("Ahri"), /temporarily unavailable/);
    globalThis.fetch = async () => new Response("<html>Wrong proxy response</html>");
    await assert.rejects(getChampionStatistics("Ahri"), /invalid response/);
    globalThis.fetch = async () =>
      Response.json(championStatisticsFixture("Ahri", { appearances: 0, pool: 0 }));
    assert.equal((await getChampionStatistics("Ahri")).banRate, null);
  } finally {
    globalThis.fetch = previous;
  }
});
