import { useState } from "react";
import { teamName } from "../../utils/matchFormatting.js";
import { formatStatistic as value } from "../../utils/formatStatistic.js";
import styles from "../../styles/MatchHistory.module.css";

export default function MatchPerformance({ match, puuid }) {
  const [metric, setMetric] = useState("damage");
  const metrics = [
    ["damage", "Damage to champions"],
    ["damageTaken", "Damage taken"],
    ["gold", "Gold earned"],
    ["killParticipation", "Kill participation"],
    ["visionScore", "Vision score"],
    ["cs", "CS"],
  ];
  const maximum = Math.max(0, ...match.participants.map((p) => p[metric] ?? 0));
  return (
    <>
      <label className={styles.metricSelect}>
        Compare
        <select
          value={metric}
          onChange={(event) => setMetric(event.target.value)}
          aria-label="Performance metric"
        >
          {metrics.map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p className="MutedText">
        Bars are relative to the highest value in this match. Missing measurements are
        shown as —.
      </p>
      <ul className={styles.bars}>
        {match.participants.map((p) => (
          <li key={p.puuid} className={p.puuid === puuid ? styles.focusedBar : undefined}>
            <span>
              {p.gameName || p.championName || "Player"}
              <small>
                {teamName(p.teamId)} · {p.championName}
              </small>
            </span>
            <span className={styles.barTrack} aria-hidden="true">
              <span
                className={p.teamId === 100 ? styles.blueBar : styles.redBar}
                style={{
                  width: `${maximum > 0 && p[metric] != null ? (p[metric] / maximum) * 100 : 0}%`,
                }}
              />
            </span>
            <strong>
              {value(
                p[metric],
                metric === "killParticipation" ? "%" : "",
                metric === "killParticipation" ? 1 : 0,
              )}
            </strong>
          </li>
        ))}
      </ul>
    </>
  );
}
