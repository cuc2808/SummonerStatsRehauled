import { getMatchDetails } from "../api/matchApi.js";

export function createMatchLoader(download = getMatchDetails, maximumEntries = 32) {
  const cache = new Map(),
    pending = new Map();
  return {
    load(match) {
      if (cache.has(match.matchId)) return cache.get(match.matchId);
      const controller = new AbortController();
      pending.set(match.matchId, controller);
      const promise = Promise.resolve()
        .then(() => download(match, controller.signal))
        .catch((error) => {
          cache.delete(match.matchId);
          throw error;
        })
        .finally(() => {
          pending.delete(match.matchId);
          for (const key of cache.keys()) {
            if (cache.size <= maximumEntries) break;
            if (!pending.has(key)) cache.delete(key);
          }
        });
      cache.set(match.matchId, promise);
      return promise;
    },
    abortAll() {
      pending.forEach((controller) => controller.abort());
    },
  };
}
