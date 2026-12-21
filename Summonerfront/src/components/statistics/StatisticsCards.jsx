import { formatStatistic } from "../../utils/formatStatistic.js";
import styles from "../../styles/PlayerStatistics.module.css";

const metrics = [
  ["gamesPlayed", "Games played", "", 0],
  ["winRate", "Win rate", "%", 1],
  ["averageKda", "Average KDA", "", 2],
  ["csPerMinute", "CS / min", "", 2],
  ["goldPerMinute", "Gold / min", "", 0],
  ["damagePerMinute", "Damage / min", "", 0],
  ["killParticipation", "Kill participation", "%", 1],
];

export default function StatisticsCards({
  statistics,
  compact = false,
  additionalMetrics = [],
}) {
  const cards = metrics
    .slice(0, compact ? 4 : metrics.length)
    .map(([field, label, suffix, decimals]) => ({
      key: field,
      label,
      suffix,
      decimals,
      value: statistics[field],
      sample:
        !compact && field !== "gamesPlayed"
          ? `${statistics.metricSamples[field]} valid games`
          : null,
    }));
  if (!compact) cards.splice(2, 0, ...additionalMetrics);
  return (
    <dl className={compact ? styles.compactCards : styles.cards}>
      {cards.map(({ key, label, suffix, decimals, value, sample }) => (
        <div className={styles.card} key={key}>
          <dt>{label}</dt>
          <dd aria-label={Number.isFinite(value) ? undefined : "Not available"}>
            {formatStatistic(value, suffix, decimals)}
          </dd>
          {sample && <small>{sample}</small>}
        </div>
      ))}
    </dl>
  );
}
