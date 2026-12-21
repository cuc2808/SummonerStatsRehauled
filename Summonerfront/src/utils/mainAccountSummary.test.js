import { test } from "node:test";
import assert from "node:assert/strict";
import { getSoloQueueSummary } from "./mainAccountSummary.js";

test("uses solo queue data and preserves zero LP and zero wins", () => {
  const summary = getSoloQueueSummary([
    { queueType: "RANKED_FLEX_SR", tier: "EMERALD", wins: 3, losses: 1 },
    {
      queueType: "RANKED_SOLO_5x5",
      tier: "DIAMOND",
      rank: "IV",
      leaguePoints: 0,
      wins: 0,
      losses: 4,
    },
  ]);
  assert.equal(summary.rank, "DIAMOND IV");
  assert.equal(summary.leaguePoints, 0);
  assert.equal(summary.winRate, "0.00");
  assert.equal(summary.wins, 0);
});

test("hides win rate without games and distinguishes an unranked account", () => {
  assert.equal(getSoloQueueSummary([{ queueType: "RANKED_FLEX_SR" }]), null);
  const summary = getSoloQueueSummary([
    { queueType: "RANKED_SOLO_5x5", wins: 0, losses: 0 },
  ]);
  assert.equal(summary.winRate, null);
  assert.equal(summary.hasRecord, true);
});

test("calculates the win rate from solo queue wins and losses", () => {
  const summary = getSoloQueueSummary([
    { queueType: "RANKED_SOLO_5x5", wins: 290, losses: 296 },
  ]);
  assert.equal(summary.winRate, "49.49");
});
