import { useId } from "react";
import { matchDuration } from "../../utils/matchFormatting.js";
import styles from "../../styles/MatchHistory.module.css";

export default function TimelineChart({ points, metric, time }) {
  const id = useId();
  const keys = metric === "kills" ? ["blueKills", "redKills"] : [metric];
  const max = Math.max(1, ...points.flatMap((p) => keys.map((k) => Math.abs(p[k] ?? 0))));
  const last = Math.max(1, points.at(-1)?.timestamp || 0);
  const x = (t) => 55 + (t / last) * 650;
  const y = (value) =>
    metric === "kills" ? 205 - (value / max) * 175 : 115 - (value / max) * 90;
  function path(key) {
    let continuing = false;
    return points
      .map((p) => {
        if (p[key] == null) {
          continuing = false;
          return "";
        }
        const command = continuing ? "L" : "M";
        continuing = true;
        return `${command}${x(p.timestamp)},${y(p[key])}`;
      })
      .join(" ");
  }
  return (
    <svg
      className={styles.timelineChart}
      viewBox="0 0 760 245"
      role="img"
      aria-labelledby={`${id}-title ${id}-desc`}
    >
      <title id={`${id}-title`}>
        {metric === "kills"
          ? "Team kills over time"
          : metric === "goldDifference"
            ? "Gold difference over time"
            : "Experience difference over time"}
      </title>
      <desc id={`${id}-desc`}>
        Differences are blue minus red. Gaps indicate missing measurements. Exact frame
        values are available in the table below.
      </desc>
      <line x1="55" x2="705" y1={y(0)} y2={y(0)} className={styles.timelineGrid} />
      <text x="5" y={y(0) + 4}>
        0
      </text>
      <text x="5" y="20">
        {max.toLocaleString()}
      </text>
      {keys.map((key, index) => (
        <path
          key={key}
          d={path(key)}
          fill="none"
          stroke={index ? "#d98686" : "#6ea7db"}
          strokeWidth="3"
        />
      ))}
      <line
        x1={x(Math.min(time, last))}
        x2={x(Math.min(time, last))}
        y1="20"
        y2="205"
        stroke="var(--accent)"
        strokeDasharray="4"
      />
      <text x="55" y="235">
        0:00
      </text>
      <text x="655" y="235">
        {matchDuration(last / 1000)}
      </text>
    </svg>
  );
}
