import { formatStatistic } from "../services/StatisticsApi.js";
import styles from "../styles/PlayerStatistics.module.css";

const metrics = [
    ["gamesPlayed", "Games played", "", 0], ["winRate", "Win rate", "%", 1],
    ["averageKda", "Average KDA", "", 2], ["csPerMinute", "CS / min", "", 2],
    ["goldPerMinute", "Gold / min", "", 0], ["damagePerMinute", "Damage / min", "", 0],
    ["killParticipation", "Kill participation", "%", 1],
];

export default function StatisticsCards({ statistics, compact = false }) {
    return <dl className={compact ? styles.compactCards : styles.cards}>
        {metrics.slice(0, compact ? 4 : metrics.length).map(([field, label, suffix, decimals]) => (
            <div className={styles.card} key={field}>
                <dt>{label}</dt>
                <dd aria-label={Number.isFinite(statistics[field]) ? undefined : "Not available"}>
                    {formatStatistic(statistics[field], suffix, decimals)}
                </dd>
                {!compact && field !== "gamesPlayed" && <small>{statistics.metricSamples[field]} valid games</small>}
            </div>
        ))}
    </dl>;
}
