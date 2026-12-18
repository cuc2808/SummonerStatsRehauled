import { useEffect, useId, useState } from "react";
import { matchDuration, teamName } from "../services/MatchApi.js";
import { formatStatistic } from "../services/StatisticsApi.js";
import styles from "../styles/MatchHistory.module.css";

const categories = {
    all: () => true,
    kills: e => e.type === "CHAMPION_KILL",
    objectives: e => ["ELITE_MONSTER_KILL", "BUILDING_KILL"].includes(e.type),
    items: e => e.type.startsWith("ITEM_"),
    skills: e => e.type === "SKILL_LEVEL_UP",
};
const skill = slot => ({ 1: "Q", 2: "W", 3: "E", 4: "R" })[slot] || `Slot ${slot ?? "?"}`;
function playerName(data, id) {
    const player = data.participants.find(p => p.id === id);
    if (!player) return id ? `Player ${id}` : "Environment / unavailable";
    const name = player.gameName && player.tagLine ? `${player.gameName}#${player.tagLine}` : `Player ${id}`;
    return `${player.champion || "Champion unavailable"} · ${name}`;
}
function eventLabel(event, data, assets) {
    const actor = playerName(data, event.actorId);
    const item = id => assets?.items?.[id]?.name || `Item ${id ?? "?"}`;
    if (event.type === "CHAMPION_KILL") return `${actor} → ${playerName(data, event.victimId)}`;
    if (event.type === "ITEM_PURCHASED") return `${actor} purchased ${item(event.itemId)}`;
    if (event.type === "ITEM_SOLD") return `${actor} sold ${item(event.itemId)}`;
    if (event.type === "ITEM_UNDO") return `${actor} undid item change (${item(event.beforeId)} → ${item(event.afterId)})`;
    if (event.type === "SKILL_LEVEL_UP") return `${actor} levelled ${skill(event.skillSlot)} (${event.detail || "level up"})`;
    return `${event.teamId ? teamName(event.teamId) + " · " : ""}${actor} · ${event.detail || event.type}`;
}

function TimelineChart({ points, metric, time }) {
    const id = useId();
    const keys = metric === "kills" ? ["blueKills", "redKills"] : [metric];
    const max = Math.max(1, ...points.flatMap(p => keys.map(k => Math.abs(p[k] ?? 0))));
    const last = Math.max(1, points.at(-1)?.timestamp || 0);
    const x = t => 55 + t / last * 650;
    const y = value => metric === "kills" ? 205 - value / max * 175 : 115 - value / max * 90;
    function path(key) {
        let continuing = false;
        return points.map(p => {
            if (p[key] == null) { continuing = false; return ""; }
            const command = continuing ? "L" : "M";
            continuing = true;
            return `${command}${x(p.timestamp)},${y(p[key])}`;
        }).join(" ");
    }
    return <svg className={styles.timelineChart} viewBox="0 0 760 245" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
        <title id={`${id}-title`}>{metric === "kills" ? "Team kills over time" : metric === "goldDifference" ? "Gold difference over time" : "Experience difference over time"}</title>
        <desc id={`${id}-desc`}>Differences are blue minus red. Gaps indicate missing measurements. Exact frame values are available in the table below.</desc>
        <line x1="55" x2="705" y1={y(0)} y2={y(0)} className={styles.timelineGrid} />
        <text x="5" y={y(0) + 4}>0</text><text x="5" y="20">{max.toLocaleString()}</text>
        {keys.map((key, index) => <path key={key} d={path(key)} fill="none" stroke={index ? "#d98686" : "#6ea7db"} strokeWidth="3" />)}
        <line x1={x(Math.min(time, last))} x2={x(Math.min(time, last))} y1="20" y2="205" stroke="var(--accent)" strokeDasharray="4" />
        <text x="55" y="235">0:00</text><text x="655" y="235">{matchDuration(last / 1000)}</text>
    </svg>;
}

export function MatchTimelineView({ data, puuid, assets }) {
    const [metric, setMetric] = useState("goldDifference");
    const [at, setAt] = useState(null);
    const [category, setCategory] = useState("all");
    const [selected, setSelected] = useState(null);
    const [page, setPage] = useState({});
    const maximum = Math.max(data.points.at(-1)?.timestamp || 0, data.events.at(-1)?.timestamp || 0);
    const time = Math.min(at ?? maximum, maximum);
    const focused = selected ?? data.participants.find(p => p.puuid === puuid)?.id ?? data.participants[0]?.id;
    const point = data.points.findLast(p => p.timestamp <= time);
    const personal = category === "items" || category === "skills";
    const events = data.events.filter(e => e.timestamp <= time && categories[category](e) && (!personal || e.actorId === focused)).toReversed();
    const scope = `${category}:${focused}:${time}`;
    const count = page.scope === scope ? page.count : 50;
    const skills = data.events.filter(e => e.type === "SKILL_LEVEL_UP" && e.detail !== "EVOLVE" && e.actorId === focused && e.timestamp <= time);
    return <section aria-label="Match timeline">
        <p className="MutedText">Frame samples, not continuous measurements. Differences mean blue minus red; missing measurements remain unavailable.</p>
        <label className={styles.metricSelect}>Timeline metric<select value={metric} onChange={e => setMetric(e.target.value)}>
            <option value="goldDifference">Gold difference</option><option value="xpDifference">Experience difference</option><option value="kills">Team kills</option>
        </select></label>
        <TimelineChart points={data.points} metric={metric} time={time} />
        {metric === "kills" && <p className="MutedText">Blue line: blue team · Red line: red team</p>}
        <label className={styles.timeControl}>Match time: {matchDuration(time / 1000)}
            <input aria-label="Match time" type="range" min="0" max={maximum} step="1" value={time} onChange={e => setAt(Number(e.target.value))} />
        </label>
        <p role="status">Frame {point ? matchDuration(point.timestamp / 1000) : "unavailable"} · Gold Δ {formatStatistic(point?.goldDifference, "", 0)} · XP Δ {formatStatistic(point?.xpDifference, "", 0)} · Kills {point?.blueKills ?? "—"} – {point?.redKills ?? "—"}</p>
        <p>First blood: {data.firstBlood ? `${matchDuration(data.firstBlood.timestamp / 1000)} · ${playerName(data, data.firstBlood.actorId)}` : "Unavailable"}</p>
        <label className={styles.metricSelect}>Player for items and skills<select value={focused ?? ""} onChange={e => setSelected(Number(e.target.value))}>
            {data.participants.map(p => <option key={p.id} value={p.id}>{playerName(data, p.id)} · {teamName(p.teamId)}{p.puuid === puuid ? " · Viewed player" : ""}</option>)}
        </select></label>
        <h4>Skill level-up order</h4>
        {skills.length ? <ol className={styles.skillOrder}>{skills.map((e, index) => <li key={index} title={`${matchDuration(e.timestamp / 1000)} · ${e.detail}`}>
            <span>{index + 1}</span><strong>{skill(e.skillSlot)}</strong>
        </li>)}</ol> : <p>No recorded skill level-ups for this player before the selected time.</p>}
        <label className={styles.metricSelect}>Events<select value={category} onChange={e => setCategory(e.target.value)}>
            <option value="all">All events</option><option value="kills">Champion kills</option><option value="objectives">Objectives</option><option value="items">Selected player's items</option><option value="skills">Selected player's skills</option>
        </select></label>
        <p className="MutedText">{events.length} recorded events through {matchDuration(time / 1000)}. Latest first; item undos are retained.</p>
        <ol className={styles.timelineEvents}>{events.slice(0, count).map((e, index) => <li key={index}>
            <time>{matchDuration(e.timestamp / 1000)}</time><span>{eventLabel(e, data, assets)}</span>
        </li>)}</ol>
        {!events.length && <p>No recorded events for this selection.</p>}
        {events.length > count && <button type="button" className={styles.loadMore} onClick={() => setPage({ scope, count: count + 50 })}>Show more events</button>}
        <details><summary>Exact frame values</summary><div className={styles.tableScroll} role="region" tabIndex={0} aria-label="Timeline frame values">
            <table><caption>Blue minus red; — means unavailable</caption><thead><tr>{["Time", "Blue gold", "Red gold", "Gold Δ", "Blue XP", "Red XP", "XP Δ", "Blue kills", "Red kills"].map(v => <th key={v} scope="col">{v}</th>)}</tr></thead>
                <tbody>{data.points.map(p => <tr key={p.timestamp}><th scope="row">{matchDuration(p.timestamp / 1000)}</th>
                    {["blueGold", "redGold", "goldDifference", "blueXp", "redXp", "xpDifference", "blueKills", "redKills"].map(k => <td key={k}>{formatStatistic(p[k], "", 0)}</td>)}
                </tr>)}</tbody>
            </table>
        </div></details>
    </section>;
}

export default function MatchTimeline({ match, puuid, assets, loader }) {
    const [state, setState] = useState({});
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        loader.load(match).then(
            data => { if (active) setState({ id: match.matchId, attempt, data }); },
            error => { if (active) setState({ id: match.matchId, attempt, error: error.message }); },
        );
        return () => { active = false; };
    }, [loader, match, attempt]);
    const current = state.id === match.matchId && state.attempt === attempt ? state : null;
    return !current ? <p role="status">Loading match timeline...</p> : current.error ? <div role="alert">
        <p>{current.error}</p><p className="MutedText">Older matches may no longer have a timeline available from Riot.</p>
        <button type="button" className={styles.loadMore} onClick={() => setAttempt(n => n + 1)}>Retry timeline</button>
    </div> : <MatchTimelineView data={current.data} puuid={puuid} assets={assets} />;
}
