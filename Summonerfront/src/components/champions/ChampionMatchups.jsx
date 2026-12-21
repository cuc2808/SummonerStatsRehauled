import { Link } from "react-router-dom";
import { DATA_DRAGON_VERSION } from "../../api/championApi.js";
import { formatStatistic } from "../../utils/formatStatistic.js";
import styles from "../../styles/ChampionStatistics.module.css";

export default function ChampionMatchups({ championName, strongAgainst, weakAgainst }) {
  return (
    <section aria-label="Champion matchups">
      <h3>Champion matchups</h3>
      <p className={styles.note}>
        Observed win rates for {championName} against opponents in the same position. At
        least 20 known results per matchup.
      </p>
      <div className={styles.matchupGrid}>
        {[
          ["Strong Against", strongAgainst],
          ["Weak Against", weakAgainst],
        ].map(([heading, rows]) => (
          <section key={heading} className={styles.matchupGroup} aria-label={heading}>
            <h4>{heading}</h4>
            {rows.length ? (
              <ul className={styles.matchupList}>
                {rows.map((row) => {
                  const name = row.champion.name || "Unknown champion";
                  return (
                    <li key={row.champion.key}>
                      {row.champion.id ? (
                        <Link
                          className={styles.opponent}
                          to={`/champions/${encodeURIComponent(row.champion.id)}`}
                        >
                          <img
                            src={`https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/champion/${encodeURIComponent(row.champion.id)}.png`}
                            alt=""
                            loading="lazy"
                          />
                          {name}
                        </Link>
                      ) : (
                        <span>{name}</span>
                      )}
                      <span className={styles.matchupRate}>
                        {formatStatistic(row.winRate, "%", 1)}
                        <small>{row.gamesPlayed} games</small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={styles.note}>No qualifying matchups in this sample.</p>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
