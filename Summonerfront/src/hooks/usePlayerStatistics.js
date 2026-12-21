import { useEffect, useState } from "react";
import { getPlayerStatistics } from "../api/statisticsApi.js";

export default function usePlayerStatistics(
  puuid,
  queueId,
  limit,
  revision,
  retry,
  filters = {},
) {
  const filterKey = JSON.stringify(filters);
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    if (!puuid) return () => controller.abort();
    getPlayerStatistics(
      puuid,
      { ...JSON.parse(filterKey), queueId, limit },
      controller.signal,
    ).then(
      (data) => {
        if (!controller.signal.aborted)
          setState({ puuid, queueId, limit, revision, retry, filterKey, data });
      },
      (error) => {
        if (!controller.signal.aborted)
          setState({
            puuid,
            queueId,
            limit,
            revision,
            retry,
            filterKey,
            error: error.message,
          });
      },
    );
    return () => controller.abort();
  }, [puuid, queueId, limit, revision, retry, filterKey]);
  if (!puuid) return { error: "The account identity is unavailable." };
  // Hide the previous player's/filter's data immediately, before the next effect runs.
  return state.puuid === puuid &&
    state.queueId === queueId &&
    state.limit === limit &&
    state.filterKey === filterKey &&
    state.revision === revision &&
    state.retry === retry
    ? state
    : { loading: true };
}
