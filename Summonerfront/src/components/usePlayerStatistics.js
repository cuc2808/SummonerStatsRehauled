import { useEffect, useState } from "react";
import { getPlayerStatistics } from "../services/StatisticsApi.js";

export default function usePlayerStatistics(puuid, queueId, limit, revision, retry) {
    const [state, setState] = useState({});
    useEffect(() => {
        const controller = new AbortController();
        if (!puuid) return () => controller.abort();
        getPlayerStatistics(puuid, { queueId, limit }, controller.signal).then(
            data => { if (!controller.signal.aborted) setState({ puuid, queueId, limit, revision, retry, data }); },
            error => { if (!controller.signal.aborted) setState({ puuid, queueId, limit, revision, retry, error: error.message }); },
        );
        return () => controller.abort();
    }, [puuid, queueId, limit, revision, retry]);
    if (!puuid) return { error: "The account identity is unavailable." };
    // Hide the previous player's/filter's data immediately, before the next effect runs.
    return state.puuid === puuid && state.queueId === queueId && state.limit === limit
        && state.revision === revision && state.retry === retry ? state : { loading: true };
}
