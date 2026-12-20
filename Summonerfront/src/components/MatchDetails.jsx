import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { formatStatistic as value } from "../services/StatisticsApi.js";
import { matchMode, matchDate, matchDuration, teamName } from "../services/MatchApi.js";
import MatchTimeline from "./MatchTimeline";
import MatchRole from "./MatchRole";
import MatchEquipment from "./MatchEquipment";
import styles from "../styles/MatchHistory.module.css";

function Champion({ player, assets }) {
    const content = <>{player.championId && assets?.version && <img className={styles.championIcon} src={`https://ddragon.leagueoflegends.com/cdn/${assets.version}/img/champion/${encodeURIComponent(player.championId)}.png`} alt="" loading="lazy" />}{player.championName || "Champion unavailable"}</>;
    return player.championId ? <Link className={styles.championLink} to={`/champions/${encodeURIComponent(player.championId)}`}>{content}</Link> : content;
}
function PlayerName({ player, region }) {
    return player.gameName && player.tagLine ? <Link to={`/account/${encodeURIComponent(player.gameName)}/${encodeURIComponent(player.tagLine)}/${encodeURIComponent(region)}`}>{player.gameName}#{player.tagLine}</Link> : "Riot ID unavailable";
}
function Overview({ match }) {
    const arena = match.gameMode === "CHERRY";
    const winners = match.teams.filter(team => team.win === true);
    const objectives = [["tower", "Towers"], ["dragon", "Dragons"], ["baron", "Barons"], ["riftHerald", "Heralds"], ["horde", "Void grubs"], ["inhibitor", "Inhibitors"]];
    return <>
        <p><strong>{arena ? "Arena results" : winners.length ? winners.map(t => teamName(t.teamId)).join(", ") + " won" : "Winner unavailable"}</strong></p>
        <p className="MutedText">{matchMode(match)} · {matchDuration(match.gameDuration)} · Patch {match.patch || "—"} · {matchDate(match.gameCreation)}</p>
        <div className={styles.teamGrid}>{match.teams.map(team => <section key={team.teamId} className={styles.team}>
            <h4>{teamName(team.teamId)} {team.placement != null ? `· Place ${team.placement}` : team.win === true ? "· Victory" : team.win === false ? "· Defeat" : ""}</h4>
            <dl className={styles.objectives}>
                {[["Kills", team.kills], ["Gold", team.gold], ...(arena ? [] : objectives.map(([key, name]) => [name, team.objectives[key]]))].map(([name, count]) => <div key={name}><dt>{name}</dt><dd>{value(count, "", 0)}</dd></div>)}
                {!arena && <div><dt>First blood</dt><dd>{team.firstBlood == null ? "—" : team.firstBlood ? "Yes" : "No"}</dd></div>}
            </dl>
        </section>)}</div>
    </>;
}
function Scoreboard({ match, puuid, assets }) {
    return <>{match.teams.map(team => <section key={team.teamId}>
        <h4>{teamName(team.teamId)}{team.placement != null && ` · Place ${team.placement}`} · {value(team.kills, "", 0)} kills · {value(team.gold, "", 0)} gold</h4>
        <div className={styles.tableScroll} tabIndex={0} role="region" aria-label={`${teamName(team.teamId)} scoreboard`}>
            <table><caption className={styles.hidden}>{teamName(team.teamId)} scoreboard</caption>
                <thead><tr>{["Player / champion", "Level / role", "K / D / A", "KDA", "CS / min", "Gold / min", "Damage / min", "Damage taken", "KP", "Vision / wards", "Equipment"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                <tbody>{match.participants.filter(p => p.teamId === team.teamId).map(p => <tr key={p.puuid} className={p.puuid === puuid ? styles.focusedPlayer : undefined}>
                    <th scope="row"><PlayerName player={p} region={match.region} />{p.puuid === puuid && <span className={styles.you}>Viewed player</span>}<Champion player={p} assets={assets} /></th>
                    <td>{value(p.championLevel, "", 0)}<small><MatchRole role={p.role} /></small></td>
                    <td>{value(p.kills, "", 0)} / {value(p.deaths, "", 0)} / {value(p.assists, "", 0)}</td><td>{value(p.kda)}</td>
                    <td>{value(p.cs, "", 0)}<small>{value(p.csPerMinute)} / min</small></td>
                    <td>{value(p.gold, "", 0)}<small>{value(p.goldPerMinute, "", 0)} / min</small></td>
                    <td>{value(p.damage, "", 0)}<small>{value(p.damagePerMinute, "", 0)} / min</small></td>
                    <td>{value(p.damageTaken, "", 0)}</td><td>{value(p.killParticipation, "%", 1)}</td>
                    <td>{value(p.visionScore, "", 0)} vision<small>{value(p.wardsPlaced, "", 0)} placed / {value(p.wardsDestroyed, "", 0)} cleared</small></td>
                    <td><MatchEquipment player={p} assets={assets} /></td>
                </tr>)}</tbody>
            </table>
        </div>
    </section>)}</>;
}
function Performance({ match, puuid }) {
    const [metric, setMetric] = useState("damage");
    const metrics = [["damage", "Damage to champions"], ["damageTaken", "Damage taken"], ["gold", "Gold earned"], ["killParticipation", "Kill participation"], ["visionScore", "Vision score"], ["cs", "CS"]];
    const maximum = Math.max(0, ...match.participants.map(p => p[metric] ?? 0));
    return <>
        <label className={styles.metricSelect}>Compare<select value={metric} onChange={event => setMetric(event.target.value)} aria-label="Performance metric">{metrics.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        <p className="MutedText">Bars are relative to the highest value in this match. Missing measurements are shown as —.</p>
        <ul className={styles.bars}>{match.participants.map(p => <li key={p.puuid} className={p.puuid === puuid ? styles.focusedBar : undefined}>
            <span>{p.gameName || p.championName || "Player"}<small>{teamName(p.teamId)} · {p.championName}</small></span>
            <span className={styles.barTrack} aria-hidden="true"><span className={p.teamId === 100 ? styles.blueBar : styles.redBar} style={{ width: `${maximum > 0 && p[metric] != null ? p[metric] / maximum * 100 : 0}%` }} /></span>
            <strong>{value(p[metric], metric === "killParticipation" ? "%" : "", metric === "killParticipation" ? 1 : 0)}</strong>
        </li>)}</ul>
    </>;
}
export default function MatchDetails({ match, puuid, assets, timelineLoader }) {
    const [tab, setTab] = useState(0);
    const id = useId();
    const arena = match.gameMode === "CHERRY";
    const tabs = arena ? ["Overview", "Scoreboard", "Performance"] : ["Overview", "Scoreboard", "Performance", "Timeline"];
    function keyboard(event, index) {
        let next;
        if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        if (next != null) { event.preventDefault(); setTab(next); event.currentTarget.parentElement.children[next].focus(); }
    }
    return <div className={styles.details}>
        {arena && <p className="MutedText">Timeline is not available for Arena matches.</p>}
        <div className={styles.tabs} role="tablist" aria-label="Match detail sections">{tabs.map((name, index) => <button key={name} type="button" role="tab" id={`${id}-tab-${index}`} aria-controls={`${id}-panel`} aria-selected={tab === index} tabIndex={tab === index ? 0 : -1} onClick={() => setTab(index)} onKeyDown={event => keyboard(event, index)}>{name}</button>)}</div>
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} tabIndex={0}>
            {tab === 0 ? <Overview match={match} /> : tab === 1 ? <Scoreboard match={match} puuid={puuid} assets={assets} /> : tab === 2 ? <Performance match={match} puuid={puuid} /> : <MatchTimeline match={match} puuid={puuid} assets={assets} loader={timelineLoader} />}
        </div>
    </div>;
}
