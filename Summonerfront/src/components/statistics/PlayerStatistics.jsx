import { useState } from "react";
import ArchiveFilters from "./ArchiveFilters.jsx";
import StatisticsCards from "./StatisticsCards.jsx";
import ChampionPerformanceTable from "./ChampionPerformanceTable.jsx";
import WinrateDurationChart from "./WinrateDurationChart.jsx";
import usePlayerStatistics from "../../hooks/usePlayerStatistics.js";
import styles from "../../styles/PlayerStatistics.module.css";

export function PlayerStatisticsView({ data }) {
  const { sample, statistics } = data;
  return (
    <>
      <p className={styles.note}>
        {sample.gamesUsed} of {sample.availableGames} qualifying archived games · selected
        filters · remakes excluded.
      </p>
      {sample.truncated && (
        <p className={styles.note}>
          Showing the latest {sample.filters.limit} qualifying games in our archive.
        </p>
      )}
      {sample.lowSample && statistics.gamesPlayed > 0 && (
        <p className={styles.sampleWarning}>
          Small sample: fewer than 20 games. Results may change considerably.
        </p>
      )}
      {statistics.gamesPlayed === 0 && (
        <p>
          No qualifying matches in our archive for this selection. Refresh account data to
          check for recent matches.
        </p>
      )}
      <p>
        {statistics.wins} wins · {statistics.losses} losses
        {statistics.gamesPlayed > statistics.wins + statistics.losses
          ? ` · ${statistics.gamesPlayed - statistics.wins - statistics.losses} results unavailable`
          : ""}
      </p>
      <StatisticsCards statistics={statistics} />
      {statistics.gamesPlayed > 0 && (
        <div className={styles.breakdown}>
          <ChampionPerformanceTable champions={data.champions} />
          <WinrateDurationChart buckets={data.winrateByDuration} />
        </div>
      )}
    </>
  );
}

export function CompactPlayerStatistics({ data, loading, error, onRetry }) {
  return (
    <div className={styles.compact} aria-label="Recent match statistics">
      {loading || (!data && !error) ? (
        <p className="MutedText" role="status">
          Loading match statistics...
        </p>
      ) : error ? (
        <div role="alert">
          <p>Match statistics unavailable: {error}</p>
          {onRetry && (
            <button type="button" className={styles.retry} onClick={onRetry}>
              Retry statistics
            </button>
          )}
        </div>
      ) : (
        <>
          <p className={styles.note}>
            Ranked Solo/Duo · latest 20 archived games
            {data.sample.lowSample ? " · small sample" : ""}
          </p>
          {data.statistics.gamesPlayed === 0 && (
            <p className={styles.note}>No qualifying matches in our archive.</p>
          )}
          <StatisticsCards statistics={data.statistics} compact />
        </>
      )}
    </div>
  );
}

export default function PlayerStatistics({ puuid, revision }) {
  const [filters, setFilters] = useState({});
  const [queueId, setQueueId] = useState(420);
  const [limit, setLimit] = useState(20);
  const [retry, setRetry] = useState(0);
  const state = usePlayerStatistics(puuid, queueId, limit, revision, retry, filters);
  return (
    <section className={styles.section} aria-label="Recent match statistics">
      <div className={styles.heading}>
        <div>
          <p className="GoldText">MATCH PERFORMANCE</p>
          <h2>Recent match statistics</h2>
        </div>
        <div className={styles.filters}>
          <label>
            Queue
            <select
              value={queueId}
              onChange={(event) => setQueueId(Number(event.target.value))}
            >
              <option value={420}>Ranked Solo/Duo</option>
              <option value={440}>Ranked Flex</option>
              <option value={450}>ARAM</option>
              <option value={710}>Ranked 5s</option>
              <option value={400}>Normal Draft</option>
              <option value={490}>Quickplay</option>
              <option value={480}>Swiftplay</option>
            </select>
          </label>
          <label>
            Recent games
            <select
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
            >
              {[20, 50, 100].map((value) => (
                <option key={value} value={value}>
                  {value} games
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <ArchiveFilters player onApply={setFilters} />
      <p className={styles.note}>
        Based on games stored by SummonerStats. This is separate from your ranked season
        record.
      </p>
      {state.loading ? (
        <p role="status">Loading match statistics...</p>
      ) : state.error ? (
        <div role="alert">
          <p>{state.error}</p>
          <button
            type="button"
            className={styles.retry}
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry statistics
          </button>
        </div>
      ) : (
        <PlayerStatisticsView data={state.data} />
      )}
    </section>
  );
}
