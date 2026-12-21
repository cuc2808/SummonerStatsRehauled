import useAccount from "../../hooks/useAccount.js";
import {
  winrateLabels,
  formatDate,
  formatWinrate,
  formatFlag,
  mostPlayedChampion,
} from "../../utils/accountPresentation.js";
import Background from "../common/Background.jsx";
import AccountRefreshControl from "./AccountRefreshControl.jsx";
import PlayerStatistics from "../statistics/PlayerStatistics.jsx";
import MatchHistory from "../matches/MatchHistory.jsx";
import styles from "../../styles/AccountPage.module.css";

export default function AccountOverview({
  summonerName,
  summonerTag,
  summonerRegion,
  recentSearchPath,
  expectedPuuid,
  mainSplash,
}) {
  const { account, setAccount, error } = useAccount({
    summonerName,
    summonerTag,
    summonerRegion,
    expectedPuuid,
    recentSearchPath,
  });

  if (error) return <p role="alert">{error}</p>;
  if (!account) return <p>Loading account...</p>;

  const identity = account.accountIdentity;
  const accountState = account.accountState;
  const entries = account.accountEntries;
  const matches = account.matchHistory;
  const matchIds = account.matchHistoryIds;
  const statistics = account.accountStatisticsDTO;
  const backgroundChampion =
    expectedPuuid && mainSplash
      ? `${mainSplash.championId}_${mainSplash.num}`
      : `${mostPlayedChampion(matches)}_0`;

  const availableWinrates =
    statistics && Array.isArray(entries)
      ? winrateLabels.filter(
          ([key, , queueType]) =>
            Number.isFinite(statistics[key]) &&
            entries.some(
              (entry) =>
                (queueType === null || entry.queueType === queueType) &&
                Number.isFinite(entry.wins) &&
                Number.isFinite(entry.losses) &&
                entry.wins + entry.losses > 0,
            ),
        )
      : [];

  return (
    <div className="layer-container">
      <div className={`layer-back ${styles.background}`}>
        <Background
          imageName={backgroundChampion}
          positionTop="1%"
          positionLeft="45%"
          width="60%"
          height="auto"
          opacity="0.9"
          gradientType="linear-gradient(to right, transparent, black 20%, black 80%, transparent), linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)"
        />
      </div>

      <div className="layer-front">
        <div className={styles.page}>
          <header className={styles.profile}>
            {accountState?.profileIconId != null && (
              <img
                className={styles.profileIcon}
                src={`https://ddragon.leagueoflegends.com/cdn/16.23.1/img/profileicon/${accountState.profileIconId}.png`}
                alt=""
              />
            )}
            <div>
              <p className="GoldText">
                {expectedPuuid ? "MAIN ACCOUNT" : "ACCOUNT OVERVIEW"}
              </p>
              <h1>
                {identity
                  ? `${identity.gameName}#${identity.tagLine}`
                  : "Account identity unavailable"}
              </h1>
              <p className="MutedText">
                Region: {identity?.region ?? "Not available"} · Level:{" "}
                {accountState?.summonerLevel ?? "Not available"}
              </p>
              <p className="MutedText">
                Profile updated: {formatDate(accountState?.revisionDate)}
              </p>
              <AccountRefreshControl
                account={{
                  gameName: summonerName,
                  tagLine: summonerTag,
                  region: summonerRegion,
                }}
                expectedPuuid={expectedPuuid || identity?.puuid}
                onUpdated={setAccount}
              />
            </div>
          </header>

          <section className={styles.section} aria-labelledby="ranked-heading">
            <h2 id="ranked-heading">Ranked</h2>
            {Array.isArray(entries) && entries.length > 0 ? (
              <div className={styles.rankGrid}>
                {entries.map((entry, index) => (
                  <article
                    className={styles.card}
                    key={entry.id ?? `${entry.queueType}-${index}`}
                  >
                    <h3>
                      {{
                        RANKED_PREMADE_5x5: "Ranked 5s",
                        RANKED_FLEX_SR: "Ranked Flex",
                        RANKED_SOLO_5x5: "Ranked Solo/Duo",
                      }[entry.queueType] ||
                        entry.queueType?.replaceAll("_", " ") ||
                        "Queue unavailable"}
                    </h3>
                    <p className={styles.rank}>
                      {entry.tier ?? "Unranked"} {entry.rank ?? ""}
                    </p>
                    <p>{entry.leaguePoints ?? "Not available"} LP</p>
                    <p>
                      {entry.wins ?? "?"} wins · {entry.losses ?? "?"} losses
                    </p>
                    <dl className={styles.flags}>
                      <div>
                        <dt>Hot streak</dt>
                        <dd>{formatFlag(entry.hotStreak)}</dd>
                      </div>
                      <div>
                        <dt>Veteran</dt>
                        <dd>{formatFlag(entry.veteran)}</dd>
                      </div>
                      <div>
                        <dt>Fresh blood</dt>
                        <dd>{formatFlag(entry.freshBlood)}</dd>
                      </div>
                      <div>
                        <dt>Inactive</dt>
                        <dd>{formatFlag(entry.inactive)}</dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            ) : (
              <p className="MutedText">
                {Array.isArray(entries)
                  ? "No ranked entries found."
                  : "Ranked information is not available."}
              </p>
            )}
          </section>

          <section className={styles.section} aria-labelledby="statistics-heading">
            <h2 id="statistics-heading">Ranked season win rates</h2>
            {availableWinrates.length > 0 ? (
              <dl className={styles.statistics}>
                {availableWinrates.map(([key, label]) => (
                  <div className={styles.statistic} key={key}>
                    <dt>{label}</dt>
                    <dd>{formatWinrate(statistics[key])}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="MutedText">Win rates are not available.</p>
            )}
          </section>

          <PlayerStatistics
            key={`statistics-${identity?.puuid}`}
            puuid={identity?.puuid}
            revision={account}
          />

          <MatchHistory
            key={`matches-${identity?.puuid}`}
            puuid={identity?.puuid}
            initialMatches={matches}
            revision={account}
          />

          <details className={styles.details}>
            <summary>
              Match history IDs (
              {Array.isArray(matchIds) ? matchIds.length : "unavailable"})
            </summary>
            {Array.isArray(matchIds) ? (
              matchIds.length > 0 ? (
                <ul>
                  {matchIds.map((id) => (
                    <li key={id}>{id}</li>
                  ))}
                </ul>
              ) : (
                <p>No match IDs found.</p>
              )
            ) : (
              <p>Match IDs are not available.</p>
            )}
          </details>
          <details className={styles.details}>
            <summary>Complete account data (JSON)</summary>
            <pre>{JSON.stringify(account, null, 2)}</pre>
          </details>
        </div>
      </div>
    </div>
  );
}
