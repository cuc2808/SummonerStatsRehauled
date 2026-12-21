import { useId } from "react";
import { formatStatistic } from "../../utils/formatStatistic.js";
import styles from "../../styles/PlayerStatistics.module.css";

function durationLabel(bucket) {
  return bucket.toMinutes == null
    ? `${bucket.fromMinutes}+`
    : bucket.fromMinutes === 0
      ? `<${bucket.toMinutes}`
      : `${bucket.fromMinutes}–${bucket.toMinutes}`;
}

export default function WinrateDurationChart({ buckets }) {
  const title = useId();
  const valid = buckets.some((bucket) => Number.isFinite(bucket.winRate));
  const segments = [];
  let segment = [];
  buckets.forEach((bucket, index) => {
    if (Number.isFinite(bucket.winRate))
      segment.push(`${55 + index * 96},${135 - bucket.winRate}`);
    else {
      if (segment.length) segments.push(segment);
      segment = [];
    }
  });
  if (segment.length) segments.push(segment);
  return (
    <figure className={styles.chart}>
      <figcaption id={title}>Win rate by game duration</figcaption>
      {valid ? (
        <svg viewBox="0 0 600 180" role="img" aria-labelledby={title}>
          <desc>
            Win rates from archived games. Each point shows the number of known results.
            Missing intervals are not connected.
          </desc>
          {[0, 50, 100].map((value) => (
            <g key={value}>
              <line
                x1="45"
                x2="560"
                y1={135 - value}
                y2={135 - value}
                className={styles.gridLine}
              />
              <text x="36" y={139 - value} textAnchor="end">
                {value}%
              </text>
            </g>
          ))}
          {segments.map((points, index) => (
            <polyline
              key={index}
              points={points.join(" ")}
              fill="none"
              className={styles.chartLine}
            />
          ))}
          {buckets.map((bucket, index) => (
            <g key={bucket.fromMinutes}>
              <text x={55 + index * 96} y="161" textAnchor="middle">
                {durationLabel(bucket)}
              </text>
              {Number.isFinite(bucket.winRate) && (
                <>
                  <circle
                    cx={55 + index * 96}
                    cy={135 - bucket.winRate}
                    r="4"
                    className={styles.chartPoint}
                  >
                    <title>{`${durationLabel(bucket)} min: ${formatStatistic(bucket.winRate, "%", 1)} (${bucket.resultSamples} results)`}</title>
                  </circle>
                  <text x={55 + index * 96} y={123 - bucket.winRate} textAnchor="middle">
                    n={bucket.resultSamples}
                  </text>
                </>
              )}
            </g>
          ))}
        </svg>
      ) : (
        <p className="MutedText">No known results to plot.</p>
      )}
      <p className={styles.note}>
        Minutes · intervals include their start and exclude their end.
      </p>
      <details>
        <summary>View duration data</summary>
        <div className={styles.tableScroll}>
          <table>
            <caption className={styles.visuallyHidden}>Win rate by game duration</caption>
            <thead>
              <tr>
                <th scope="col">Minutes</th>
                <th scope="col">Games</th>
                <th scope="col">Known results</th>
                <th scope="col">Win rate</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket) => (
                <tr key={bucket.fromMinutes}>
                  <th scope="row">{durationLabel(bucket)}</th>
                  <td>{bucket.gamesPlayed}</td>
                  <td>{bucket.resultSamples}</td>
                  <td>{formatStatistic(bucket.winRate, "%", 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
