import { useState } from "react";
import { sortChampionRows } from "../../utils/archiveFilters.js";
import { Link } from "react-router-dom";
import { DATA_DRAGON_VERSION } from "../../api/championApi.js";
import { formatStatistic } from "../../utils/formatStatistic.js";
import styles from "../../styles/PlayerStatistics.module.css";

export default function ChampionPerformanceTable({ champions }) {
  const [sort, setSort] = useState("games");
  return (
    <section className={styles.subsection} aria-label="Most played champions">
      <h3>Most played champions</h3>
      <label>
        Sort champions{" "}
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="games">Most played</option>
          <option value="winRate">Win rate</option>
          <option value="kda">Average KDA</option>
          <option value="name">Champion name</option>
        </select>
      </label>
      {champions.length ? (
        <div
          className={styles.tableScroll}
          tabIndex={0}
          role="region"
          aria-label="Champion performance table"
        >
          <table>
            <caption className={styles.visuallyHidden}>
              Champion performance in the selected match sample
            </caption>
            <thead>
              <tr>
                <th scope="col">Champion</th>
                <th scope="col">Games</th>
                <th scope="col">Win rate</th>
                <th scope="col">Average KDA</th>
              </tr>
            </thead>
            <tbody>
              {sortChampionRows(champions, sort).map(({ champion, statistics }) => {
                const name = champion.name || "Unknown champion";
                return (
                  <tr key={champion.key}>
                    <th scope="row">
                      {champion.id ? (
                        <Link
                          className={styles.champion}
                          to={`/champions/${encodeURIComponent(champion.id)}`}
                        >
                          <img
                            src={`https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/champion/${encodeURIComponent(champion.id)}.png`}
                            alt=""
                            loading="lazy"
                          />
                          {name}
                        </Link>
                      ) : (
                        name
                      )}
                    </th>
                    <td>{statistics.gamesPlayed}</td>
                    <td>{formatStatistic(statistics.winRate, "%", 1)}</td>
                    <td>{formatStatistic(statistics.averageKda)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="MutedText">No champion performance is available for this sample.</p>
      )}
    </section>
  );
}
