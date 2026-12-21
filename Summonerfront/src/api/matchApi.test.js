import { test } from "node:test";
import assert from "node:assert/strict";
import { createMatchLoader } from "../utils/matchLoader.js";
import { getMatchDetails, getMatchPage } from "./matchApi.js";
import { mergeMatchCards, savedMatchCards } from "../utils/matchHistory.js";
import { matchFixture, matchCard } from "../fixtures/MatchFixture.test-helper.js";

test("match reads use their real platform, validate identity and preserve Riot wait errors", async () => {
  const previous = globalThis.fetch;
  try {
    const signal = new AbortController().signal;
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "/api/match/EUN1_1/details?region=eun1");
      assert.equal(options.signal, signal);
      return Response.json(matchFixture());
    };
    assert.equal(
      (await getMatchDetails({ matchId: "EUN1_1", region: "na1" }, signal)).participants
        .length,
      10,
    );
    globalThis.fetch = async () => Response.json(matchFixture(2));
    await assert.rejects(getMatchDetails(matchCard()), /invalid/);
    globalThis.fetch = async () =>
      Response.json({}, { status: 429, headers: { "Retry-After": "12" } });
    await assert.rejects(getMatchDetails(matchCard()), /12 seconds/);
    globalThis.fetch = async (url) => {
      assert.equal(url, "/api/account/player-1/matches?offset=20&limit=20");
      return Response.json({
        matches: [matchCard()],
        offset: 20,
        limit: 20,
        hasMore: false,
      });
    };
    assert.equal((await getMatchPage("player-1", 20)).matches.length, 1);
    globalThis.fetch = async () =>
      Response.json({ matches: [matchCard()], offset: 20, limit: 20, hasMore: false });
    await assert.rejects(getMatchPage("other-player", 20), /does not match/);
  } finally {
    globalThis.fetch = previous;
  }
});

test("detail loader is lazy, coalesces reopenings and allows retry after an error", async () => {
  let downloads = 0;
  const loader = createMatchLoader(async () => {
    downloads++;
    return matchFixture();
  });
  assert.equal(downloads, 0);
  const first = loader.load(matchCard());
  assert.equal(first, loader.load(matchCard()));
  await first;
  await loader.load(matchCard());
  assert.equal(downloads, 1);
  let attempts = 0;
  const failing = createMatchLoader(async () => {
    if (++attempts === 1) throw new Error("Temporary failure");
    return matchFixture();
  });
  await assert.rejects(failing.load(matchCard()), /Temporary failure/);
  assert.equal((await failing.load(matchCard())).matchId, "EUN1_1");
  assert.equal(attempts, 2);
});

test("saved previews and pages merge without duplicate games or fabricated missing statistics", () => {
  const saved = savedMatchCards(
    [
      {
        matchId: "EUN1_1",
        championId: "Ahri",
        kills: 7,
        deaths: 2,
        assists: 8,
        gameCreation: 1,
      },
    ],
    "player-1",
  );
  assert.equal(saved[0].player.csPerMinute, undefined);
  assert.equal(saved[0].player.kda, undefined);
  const merged = mergeMatchCards(saved, [matchCard(1), matchCard(2)]);
  assert.deepEqual(
    merged.map((m) => m.matchId),
    ["EUN1_2", "EUN1_1"],
  );
  assert.equal(merged[1].player.kda, 7.5);
});
