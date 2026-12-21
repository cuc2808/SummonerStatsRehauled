import { test } from "node:test";
import assert from "node:assert/strict";
import { getPlayerStatistics } from "./statisticsApi.js";
import { loadOverviewAccount, loadAccountCollection } from "./overviewApi.js";
import { accountKey } from "../utils/accountIdentity.js";
import { formatStatistic } from "../utils/formatStatistic.js";
import { sortTrackedAccounts, filterTrackedAccounts } from "../utils/trackedAccounts.js";
import { statisticsFixture } from "../fixtures/StatisticsFixture.test-helper.js";

const account = { gameName: "Player", tagLine: "TAG", region: "eun1" };
const details = {
  accountIdentity: { puuid: "player-1" },
  accountEntries: [],
  accountState: null,
};
async function mocked(fetcher, action) {
  const previous = globalThis.fetch;
  globalThis.fetch = fetcher;
  try {
    await action();
  } finally {
    globalThis.fetch = previous;
  }
}
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

test("player statistics use the selected read-only sample and preserve nulls and zero values", async () => {
  const expected = statisticsFixture("A_B-123", { games: 0, queueId: 450, limit: 50 });
  const signal = new AbortController().signal;
  await mocked(
    async (url, options) => {
      assert.equal(url, "/api/account/A_B-123/statistics?queueId=450&limit=50");
      assert.equal(options.signal, signal);
      assert.equal(options.method, undefined);
      assert.equal(options.headers, undefined);
      return json(expected);
    },
    async () => {
      const data = await getPlayerStatistics(
        "A_B-123",
        { queueId: 450, limit: 50 },
        signal,
      );
      assert.equal(data.statistics.gamesPlayed, 0);
      assert.equal(data.statistics.winRate, null);
    },
  );
  assert.equal(formatStatistic(0, "%", 1), "0.0%");
  assert.equal(formatStatistic(null), "—");
  assert.equal(formatStatistic(NaN), "—");
});

test("statistics reject another account, another filter and malformed performance data", async () => {
  const wrongAccount = statisticsFixture("other-player");
  const wrongFilter = statisticsFixture("player-1", { queueId: 450 });
  const badNumber = statisticsFixture();
  badNumber.statistics.csPerMinute = -1;
  const badChampion = statisticsFixture();
  badChampion.champions[0].champion.name = {};
  const badBucket = statisticsFixture();
  badBucket.winrateByDuration[0].winRate = 101;
  for (const body of [
    null,
    {},
    wrongAccount,
    wrongFilter,
    badNumber,
    badChampion,
    badBucket,
  ]) {
    await mocked(
      async () => json(body),
      async () => {
        await assert.rejects(getPlayerStatistics("player-1"), /missing or do not match/);
      },
    );
  }
  await mocked(
    async () => json({ message: "Statistics service unavailable" }, 503),
    async () => {
      await assert.rejects(
        getPlayerStatistics("player-1"),
        /Statistics service unavailable/,
      );
    },
  );
  await mocked(
    async () => new Response("Bad gateway", { status: 502 }),
    async () => {
      await assert.rejects(getPlayerStatistics("player-1"), /HTTP 502/);
    },
  );
  await mocked(
    async () => new Response("<html>Unexpected SPA fallback</html>"),
    async () => {
      await assert.rejects(getPlayerStatistics("player-1"), /invalid response/);
    },
  );
});

test("overview keeps account details when statistics fail and validates main identity", async () => {
  let requests = 0;
  await mocked(
    async (url) => {
      requests++;
      return url.includes("/find?") ? json(details) : json({ message: "Try later" }, 503);
    },
    async () => {
      const result = await loadOverviewAccount({ account, expectedPuuid: "player-1" });
      assert.equal(result.details.accountIdentity.puuid, "player-1");
      assert.equal(result.statistics, null);
      assert.equal(result.statisticsError, "Try later");
      await assert.rejects(
        loadOverviewAccount({ account, expectedPuuid: "wrong" }),
        /does not match/,
      );
      assert.equal(requests, 3); // No statistics request for the mismatching identity.
    },
  );
});

test("overview collection deduplicates accounts and limits concurrency to two", async () => {
  let active = 0,
    maximum = 0,
    lookups = 0;
  await mocked(
    async (url) => {
      active++;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active--;
      if (url.includes("/find?")) {
        lookups++;
        const name = new URL(url, "http://test").searchParams.get("gameName");
        return json({ ...details, accountIdentity: { puuid: name } });
      }
      return json(statisticsFixture(decodeURIComponent(url.split("/")[3])));
    },
    async () => {
      const accounts = ["One", "Two", "Three", "Four"].map((gameName) => ({
        account: { ...account, gameName },
      }));
      const results = new Map();
      await loadAccountCollection(
        [...accounts, accounts[0]],
        (key, result) => results.set(key, result),
        new AbortController().signal,
      );
      assert.equal(results.size, 4);
      assert.equal(lookups, 4);
      assert.equal(maximum, 2);
      assert.ok([...results.values()].every((row) => row.details && row.statistics));
    },
  );
});

test("aborted overview requests do not publish or start queued accounts", async () => {
  const controller = new AbortController();
  let calls = 0,
    published = 0;
  await mocked(
    async () => {
      calls++;
      controller.abort();
      throw new DOMException("Aborted", "AbortError");
    },
    async () => {
      await loadAccountCollection(
        [1, 2, 3].map((n) => ({ account: { ...account, gameName: String(n) } })),
        () => published++,
        controller.signal,
      );
      assert.equal(calls, 1);
      assert.equal(published, 0);
    },
  );
});

test("a main account also tracked keeps its identity check when deduplicated", async () => {
  let lookups = 0;
  await mocked(
    async () => {
      lookups++;
      return json(details);
    },
    async () => {
      const results = [];
      await loadAccountCollection(
        [{ account, expectedPuuid: "wrong-identity" }, { account }],
        (key, result) => results.push(result),
        new AbortController().signal,
      );
      assert.equal(lookups, 1);
      assert.equal(results.length, 1);
      assert.match(results[0].error, /does not match/);
    },
  );
});

test("tracked numeric sorting is stable, puts missing samples last and preserves filtering", () => {
  const accounts = ["Cuc", "CucTwo", "Other", "CucEmpty"].map((gameName) => ({
    ...account,
    gameName,
  }));
  const entries = {};
  for (const [index, rate] of [
    [0, 0],
    [1, 80],
    [2, 80],
  ]) {
    const statistics = statisticsFixture(`player-${index}`, { rate });
    entries[accountKey(accounts[index])] = { statistics };
  }
  const original = [...accounts];
  assert.deepEqual(sortTrackedAccounts(accounts, entries, "winRate"), [
    accounts[1],
    accounts[2],
    accounts[0],
    accounts[3],
  ]);
  assert.deepEqual(
    sortTrackedAccounts(filterTrackedAccounts(accounts, "cuc"), entries, "winRate"),
    [accounts[1], accounts[0], accounts[3]],
  );
  assert.deepEqual(sortTrackedAccounts(accounts, entries, "gamesPlayed"), accounts);
  assert.deepEqual(accounts, original);
  assert.deepEqual(
    sortTrackedAccounts(accounts, entries, "name").map((a) => a.gameName),
    ["Cuc", "CucEmpty", "CucTwo", "Other"],
  );
});
