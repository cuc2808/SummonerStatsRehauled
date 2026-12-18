import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { findAccountApi } from "../services/ApiClient";
import { accountApiError } from "../services/ApiErrors.js";
import styles from "../styles/AccountPage.module.css";
import Background from "../components/Background";
import AccountRefreshControl from "../components/AccountRefreshControl";
import PlayerStatistics from "../components/PlayerStatistics";

const winrateLabels = [
    ["soloDuoWinrate", "Solo/Duo", "RANKED_SOLO_5x5"],
    ["flexWinrate", "Flex", "RANKED_FLEX_SR"],
    ["ranked5Winrate", "Ranked 5v5", "RANKED_5x5"],
    ["normalWinrate", "Normal", "NORMAL"],
    ["overallWinrate", "Overall", null],
];

function formatDate(timestamp) {
    if (!Number.isFinite(timestamp) || Number.isNaN(new Date(timestamp).getTime())) {
        return "Not available";
    }
    return new Date(timestamp).toLocaleString();
}

function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "Not available";
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function formatWinrate(value) {
    return Number.isFinite(value) ? `${value.toFixed(2)}%` : "Not available";
}

function formatFlag(value) {
    return typeof value === "boolean" ? (value ? "Yes" : "No") : "Not available";
}

function mostPlayedChampion(matchHistory) {
    const counts = {};

    for (const match of matchHistory ?? []) {
        if (match.championId) {
            counts[match.championId] = (counts[match.championId] ?? 0) + 1;
        }
    }

    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
        ?? "Heimerdinger";
}

export default function AccountPage({ mainAccount, mainAccountPuuid, mainSplash }) {
    const params = useParams();
    const { pathname } = useLocation();
    const summonerName = mainAccount?.gameName ?? params.summonerName;
    const summonerTag = mainAccount?.tagLine ?? params.summonerTag;
    const summonerRegion = mainAccount?.region ?? params.summonerRegion;
    const recentSearchPath = mainAccount ? null : pathname;

    return (
        <AccountContent
            key={JSON.stringify([summonerName, summonerTag, summonerRegion, mainAccountPuuid, recentSearchPath])}
            summonerName={summonerName}
            summonerTag={summonerTag}
            summonerRegion={summonerRegion}
            recentSearchPath={recentSearchPath}
            expectedPuuid={mainAccountPuuid}
            mainSplash={mainSplash}
        />
    );
}

function AccountContent({ summonerName, summonerTag, summonerRegion, recentSearchPath, expectedPuuid, mainSplash }) {
    const [account, setAccount] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        async function loadAccount() {
            try {
                const response = await findAccountApi(
                    summonerName, summonerTag, summonerRegion, controller.signal
                );

                if (!response.ok) {
                    throw await accountApiError(response);
                }

                const data = await response.json();
                if (expectedPuuid && data.accountIdentity?.puuid !== expectedPuuid) {
                    throw new Error("The returned account does not match your main account.");
                }
                if (!controller.signal.aborted) {
                    setAccount(data);
                    if (recentSearchPath) {
                        try {
                            localStorage.setItem("recentSearch", recentSearchPath);
                        } catch (error) {
                            if (!(error instanceof DOMException)) throw error;
                            console.error("Could not save recent search:", error);
                        }
                    }
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setError(error.message);
                }
            }
        }

        loadAccount();
        return () => controller.abort();
    }, [summonerName, summonerTag, summonerRegion, recentSearchPath, expectedPuuid]);

    if (error) return <p role="alert">{error}</p>;
    if (!account) return <p>Loading account...</p>;

    const identity = account.accountIdentity;
    const accountState = account.accountState;
    const entries = account.accountEntries;
    const matches = account.matchHistory;
    const matchIds = account.matchHistoryIds;
    const statistics = account.accountStatisticsDTO;
    const backgroundChampion = expectedPuuid && mainSplash
        ? `${mainSplash.championId}_${mainSplash.num}`
        : `${mostPlayedChampion(matches)}_0`;

    const availableWinrates = statistics && Array.isArray(entries)
        ? winrateLabels.filter(([key, , queueType]) =>
            Number.isFinite(statistics[key]) && entries.some((entry) =>
                (queueType === null || entry.queueType === queueType)
                && Number.isFinite(entry.wins)
                && Number.isFinite(entry.losses)
                && entry.wins + entry.losses > 0
            )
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
                    <p className="GoldText">{expectedPuuid ? "MAIN ACCOUNT" : "ACCOUNT OVERVIEW"}</p>
                    <h1>
                        {identity ? `${identity.gameName}#${identity.tagLine}` : "Account identity unavailable"}
                    </h1>
                    <p className="MutedText">
                        Region: {identity?.region ?? "Not available"} · Level: {accountState?.summonerLevel ?? "Not available"}
                    </p>
                    <p className="MutedText">Profile updated: {formatDate(accountState?.revisionDate)}</p>
                    <AccountRefreshControl
                        account={{ gameName: summonerName, tagLine: summonerTag, region: summonerRegion }}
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
                            <article className={styles.card} key={entry.id ?? `${entry.queueType}-${index}`}>
                                <h3>{entry.queueType?.replaceAll("_", " ") ?? "Queue unavailable"}</h3>
                                <p className={styles.rank}>
                                    {entry.tier ?? "Unranked"} {entry.rank ?? ""}
                                </p>
                                <p>{entry.leaguePoints ?? "Not available"} LP</p>
                                <p>{entry.wins ?? "?"} wins · {entry.losses ?? "?"} losses</p>
                                <dl className={styles.flags}>
                                    <div><dt>Hot streak</dt><dd>{formatFlag(entry.hotStreak)}</dd></div>
                                    <div><dt>Veteran</dt><dd>{formatFlag(entry.veteran)}</dd></div>
                                    <div><dt>Fresh blood</dt><dd>{formatFlag(entry.freshBlood)}</dd></div>
                                    <div><dt>Inactive</dt><dd>{formatFlag(entry.inactive)}</dd></div>
                                </dl>
                            </article>
                        ))}
                    </div>
                ) : (
                    <p className="MutedText">
                        {Array.isArray(entries) ? "No ranked entries found." : "Ranked information is not available."}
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
                ) : <p className="MutedText">Win rates are not available.</p>}
            </section>

            <PlayerStatistics key={identity?.puuid} puuid={identity?.puuid} revision={account} />

            <section className={styles.section} aria-labelledby="matches-heading">
                <h2 id="matches-heading">Match history</h2>
                {Array.isArray(matches) && matches.length > 0 ? (
                    <ul className={styles.matches}>
                        {[...matches]
                            .sort((a, b) => (b.gameCreation ?? 0) - (a.gameCreation ?? 0))
                            .map((match, index) => (
                                <li className={styles.match} key={match.matchId ?? index}>
                                    <div>
                                        <p className={match.win === true ? styles.victory : match.win === false ? styles.defeat : undefined}>
                                            {match.win === true ? "Victory" : match.win === false ? "Defeat" : "Result unavailable"}
                                        </p>
                                        <h3>{match.championId ?? "Champion unavailable"}</h3>
                                        <p className="MutedText">{formatDate(match.gameCreation)}</p>
                                    </div>
                                    <div>
                                        <p className={styles.kda}>
                                            {match.kills ?? "?"} / {match.deaths ?? "?"} / {match.assists ?? "?"}
                                        </p>
                                        <p className="MutedText">Kills / Deaths / Assists</p>
                                    </div>
                                    <div>
                                        <p>Duration: {formatDuration(match.gameDuration)}</p>
                                        <p className="MutedText">Region: {match.region ?? "Not available"}</p>
                                        <p className="MutedText">Match ID: {match.matchId ?? "Not available"}</p>
                                    </div>
                                </li>
                            ))}
                    </ul>
                ) : (
                    <p className="MutedText">
                        {Array.isArray(matches) ? "No matches found." : "Match history is not available."}
                    </p>
                )}
            </section>

            <details className={styles.details}>
                <summary>Match history IDs ({Array.isArray(matchIds) ? matchIds.length : "unavailable"})</summary>
                {Array.isArray(matchIds) ? (
                    matchIds.length > 0 ? <ul>{matchIds.map((id) => <li key={id}>{id}</li>)}</ul> : <p>No match IDs found.</p>
                ) : <p>Match IDs are not available.</p>}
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
