import { useEffect, useState } from "react";
import ArchiveFilters from "../statistics/ArchiveFilters.jsx";
import StatisticsCards from "../statistics/StatisticsCards.jsx";
import WinrateDurationChart from "../statistics/WinrateDurationChart.jsx";
import ChampionMatchups from "./ChampionMatchups.jsx";
import { getChampionStatistics } from "../../api/championStatisticsApi.js";
import styles from "../../styles/ChampionStatistics.module.css";

export function ChampionStatisticsView({ data, championName }) {
  const { sample, statistics } = data;
  return (
    <>
      <p className={styles.note}>
        {statistics.gamesPlayed} champion games from {sample.gamesUsed} sampled matches ·{" "}
        {sample.availableGames} eligible matches in our archive.
      </p>
      {sample.truncated && (
        <p className={styles.note}>
          Limited to the latest {sample.filters.limit} qualifying archived matches.
        </p>
      )}
      {sample.lowSample && statistics.gamesPlayed > 0 && (
        <p className={styles.warning}>
          Small sample: fewer than 20 champion games. Results may change considerably.
        </p>
      )}
      {statistics.gamesPlayed === 0 && (
        <p>
          No appearances for {championName} in this sample. Pick and ban rates use the
          available match pool below.
        </p>
      )}
      <StatisticsCards
        statistics={statistics}
        additionalMetrics={[
          {
            key: "pickRate",
            label: "Pick rate",
            value: data.pickRate,
            suffix: "%",
            decimals: 1,
            sample: `${data.pickedGames} / ${data.totalRelevantGames} sampled matches`,
          },
          {
            key: "banRate",
            label: "Ban rate",
            value: data.banRate,
            suffix: "%",
            decimals: 1,
            sample: `${data.bannedGames} / ${data.gamesWithBans} matches with known bans`,
          },
        ]}
      />
      {statistics.gamesPlayed > 0 && (
        <div className={styles.breakdown}>
          <ChampionMatchups
            championName={championName}
            strongAgainst={data.strongAgainst}
            weakAgainst={data.weakAgainst}
          />
          <WinrateDurationChart buckets={data.winrateByDuration} />
        </div>
      )}
    </>
  );
}

export default function ChampionStatistics({ championId, championName }) {
  const [filters, setFilters] = useState({});
  const filterKey = JSON.stringify(filters);
  const [limit, setLimit] = useState(1000);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    getChampionStatistics(
      championId,
      { ...JSON.parse(filterKey), limit },
      controller.signal,
    ).then(
      (data) => {
        if (!controller.signal.aborted)
          setState({ championId, limit, attempt, filterKey, data });
      },
      (error) => {
        if (!controller.signal.aborted)
          setState({ championId, limit, attempt, filterKey, error: error.message });
      },
    );
    return () => controller.abort();
  }, [championId, limit, attempt, filterKey]);
  const current =
    state.championId === championId &&
    state.filterKey === filterKey &&
    state.limit === limit &&
    state.attempt === attempt
      ? state
      : null;
  return (
    <section
      className={styles.section}
      id="match-statistics"
      aria-label="Champion match statistics"
    >
      <div className={styles.heading}>
        <div>
          <p className="GoldText">FROM OUR MATCH ARCHIVE</p>
          <h2>Champion match statistics</h2>
        </div>
        <div className={styles.filters}>
          <label>
            Sample limit
            <select
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
            >
              {[100, 500, 1000].map((value) => (
                <option key={value} value={value}>
                  {value} matches
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <ArchiveFilters onApply={setFilters} />
      <p className={styles.note}>
        Ranked Solo/Duo · selected archive filters · across all players in our collected
        matches. These are sample observations, not global League of Legends statistics.
        Remakes are excluded.
      </p>
      {!current ? (
        <p role="status">Loading champion statistics...</p>
      ) : current.error ? (
        <div role="alert">
          <p>{current.error}</p>
          <button
            className={styles.retry}
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Retry champion statistics
          </button>
        </div>
      ) : (
        <ChampionStatisticsView data={current.data} championName={championName} />
      )}
    </section>
  );
}
