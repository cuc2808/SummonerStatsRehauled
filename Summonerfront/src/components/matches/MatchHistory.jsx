import { useEffect, useRef, useState } from "react";
import { createMatchLoader } from "../../utils/matchLoader.js";
import { getMatchPage, getMatchTimeline } from "../../api/matchApi.js";
import {
  mergeMatchCards,
  savedMatchCards,
  orderMatchCards,
} from "../../utils/matchHistory.js";
import ArchiveFilters from "../statistics/ArchiveFilters.jsx";
import MatchCard from "./MatchCard.jsx";
import styles from "../../styles/MatchHistory.module.css";

export default function MatchHistory({ puuid, initialMatches, revision }) {
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState("newest");
  const filterKey = JSON.stringify({ ...filters, sort });
  const [timelineLoader] = useState(() => createMatchLoader(getMatchTimeline, 16));
  const [page, setPage] = useState({});
  const [openId, setOpenId] = useState(null);
  const [details, setDetails] = useState({});
  const [loader] = useState(createMatchLoader);
  const [retry, setRetry] = useState(0);
  const active = useRef(null);
  useEffect(() => {
    if (!puuid) return;
    const scope = { controller: new AbortController(), more: false };
    active.current = scope;
    getMatchPage(puuid, 0, scope.controller.signal, JSON.parse(filterKey)).then(
      (result) => {
        if (!scope.controller.signal.aborted)
          setPage({ puuid, filterKey, revision, attempt: retry, ...result });
      },
      (error) => {
        if (!scope.controller.signal.aborted)
          setPage({
            puuid,
            filterKey,
            revision,
            attempt: retry,
            error: error.message,
            matches: [],
          });
      },
    );
    return () => {
      scope.controller.abort();
      if (active.current === scope) active.current = null;
    };
  }, [puuid, revision, retry, filterKey]);
  useEffect(
    () => () => {
      loader.abortAll();
      timelineLoader.abortAll();
    },
    [loader, timelineLoader],
  );

  function loadDetails(match) {
    setDetails((previous) => ({ ...previous, [match.matchId]: { loading: true } }));
    loader.load(match).then(
      (data) => setDetails((previous) => ({ ...previous, [match.matchId]: { data } })),
      (error) => {
        if (error.name !== "AbortError")
          setDetails((previous) => ({
            ...previous,
            [match.matchId]: { error: error.message },
          }));
      },
    );
  }
  function toggle(match) {
    if (openId === match.matchId) {
      setOpenId(null);
      return;
    }
    setOpenId(match.matchId);
    if (
      !details[match.matchId]?.data &&
      !details[match.matchId]?.loading &&
      !details[match.matchId]?.error
    )
      loadDetails(match);
  }
  async function more() {
    const scope = active.current;
    if (!scope || scope.more) return;
    scope.more = true;
    setPage((previous) => ({ ...previous, loadingMore: true, moreError: "" }));
    try {
      const result = await getMatchPage(
        puuid,
        page.offset + page.limit,
        scope.controller.signal,
        JSON.parse(filterKey),
      );
      if (!scope.controller.signal.aborted)
        setPage((previous) => ({
          puuid,
          filterKey,
          revision,
          attempt: retry,
          ...result,
          matches: mergeMatchCards(previous.matches, result.matches),
        }));
    } catch (error) {
      if (!scope.controller.signal.aborted)
        setPage((previous) => ({
          ...previous,
          loadingMore: false,
          moreError: error.message,
        }));
    } finally {
      scope.more = false;
    }
  }
  const current =
    page.puuid === puuid &&
    page.filterKey === filterKey &&
    page.revision === revision &&
    page.attempt === retry
      ? page
      : null;
  const previews =
    Object.values(filters).every((value) => !value) && sort === "newest"
      ? savedMatchCards(initialMatches, puuid)
      : [];
  const matches = orderMatchCards(
    mergeMatchCards(previews, current?.matches || []),
    sort,
  );
  if (!puuid) return <p>Match history is unavailable without an account identity.</p>;
  return (
    <section className={styles.section} aria-label="Match history">
      <h2>Match history</h2>
      <ArchiveFilters
        player
        history
        onApply={(values) => {
          setFilters(values);
          setOpenId(null);
        }}
      />
      <label className={styles.metricSelect}>
        Sort matches
        <select
          value={sort}
          onChange={(event) => {
            setSort(event.target.value);
            setOpenId(null);
          }}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="duration">Longest first</option>
          <option value="kills">Most kills</option>
        </select>
      </label>
      <p className="MutedText">
        Open a match for the scoreboard and performance. Older saved previews are
        completed when opened.
      </p>
      {!current && <p role="status">Loading archived match history...</p>}
      {current?.error && (
        <div role="alert">
          <p>{current.error}</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Retry match history
          </button>
        </div>
      )}
      {matches.length ? (
        <ul className={styles.list}>
          {matches.map((match) => (
            <MatchCard
              key={match.matchId}
              match={match}
              puuid={puuid}
              open={openId === match.matchId}
              onToggle={() => toggle(match)}
              state={details[match.matchId]}
              retry={() => loadDetails(match)}
              timelineLoader={timelineLoader}
            />
          ))}
        </ul>
      ) : (
        current && !current.error && <p className="MutedText">No matches found.</p>
      )}
      {current?.moreError && <p role="alert">{current.moreError}</p>}
      {current?.hasMore && (
        <button
          className={styles.loadMore}
          type="button"
          disabled={current.loadingMore}
          onClick={more}
        >
          {current.loadingMore ? "Loading matches..." : "Load more matches"}
        </button>
      )}
    </section>
  );
}
