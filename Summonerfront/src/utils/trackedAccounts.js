import { accountKey } from "./accountIdentity.js";

function normalize(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s*#\s*/g, "#");
}

export function filterTrackedAccounts(accounts, query = "", region = "") {
  const term = normalize(query);
  const tokens = term.split(/\s+/).filter(Boolean);
  const selectedRegion = normalize(region);
  return accounts
    .map((account, position) => {
      const name = normalize(account.gameName);
      const tag = normalize(account.tagLine);
      const riotId = `${name}#${tag}`;
      const searchable = `${riotId} ${name} ${tag}`;
      const matches =
        (!selectedRegion || normalize(account.region) === selectedRegion) &&
        tokens.every((token) => searchable.includes(token));
      const score = [name, tag, riotId].includes(term)
        ? 0
        : [name, tag, riotId].some((value) => value.startsWith(term))
          ? 1
          : 2;
      return { account, position, matches, score };
    })
    .filter((result) => result.matches)
    .sort((a, b) =>
      term ? a.score - b.score || a.position - b.position : a.position - b.position,
    )
    .map((result) => result.account);
}

/** Missing samples sort last; ties preserve saved order or the existing search relevance. */
export function sortTrackedAccounts(accounts, entries, field = "relevance") {
  if (field === "relevance") return accounts;
  return accounts
    .map((account, position) => ({ account, position }))
    .sort((a, b) => {
      if (field === "name")
        return (
          a.account.gameName.localeCompare(b.account.gameName, "en", {
            sensitivity: "base",
          }) || a.position - b.position
        );
      const left = entries[accountKey(a.account)]?.statistics?.statistics?.[field];
      const right = entries[accountKey(b.account)]?.statistics?.statistics?.[field];
      const hasLeft = Number.isFinite(left),
        hasRight = Number.isFinite(right);
      if (hasLeft !== hasRight) return hasLeft ? -1 : 1;
      return (hasLeft ? right - left : 0) || a.position - b.position;
    })
    .map((result) => result.account);
}
