import { test } from "node:test";
import assert from "node:assert/strict";
import { filterTrackedAccounts } from "./trackedAccounts.js";

const accounts = [
  { gameName: "SuperCuc", tagLine: "EUW", region: "euw1" },
  { gameName: "CucTwo", tagLine: "2808", region: "eun1" },
  { gameName: "CUC", tagLine: "2808", region: "eun1" },
  { gameName: "Another Player", tagLine: "TEST", region: "na1" },
];

test("tracked searches match Riot IDs and taglines and prioritize exact names", () => {
  assert.deepEqual(
    filterTrackedAccounts(accounts, "cuc").map((account) => account.gameName),
    ["CUC", "CucTwo", "SuperCuc"],
  );
  assert.deepEqual(filterTrackedAccounts(accounts, " cuc # 2808 "), [accounts[2]]);
  assert.deepEqual(filterTrackedAccounts(accounts, "#2808"), [accounts[1], accounts[2]]);
  assert.deepEqual(filterTrackedAccounts(accounts, "another test"), [accounts[3]]);
});

test("tracked region filters combine with search, preserve the saved list and can be cleared", () => {
  const saved = structuredClone(accounts);
  assert.deepEqual(filterTrackedAccounts(accounts, "cuc", "EUW1"), [accounts[0]]);
  assert.deepEqual(filterTrackedAccounts(accounts, "", "eun1"), [
    accounts[1],
    accounts[2],
  ]);
  assert.deepEqual(filterTrackedAccounts(accounts, "missing"), []);
  assert.deepEqual(filterTrackedAccounts(accounts, "", ""), accounts);
  assert.deepEqual(accounts, saved);
});
