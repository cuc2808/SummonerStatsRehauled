import { useState } from "react";
import { matchDuration, teamName } from "../../utils/matchFormatting.js";
import { formatStatistic } from "../../utils/formatStatistic.js";
import { eventLabel, playerName, skill } from "../../utils/timelinePresentation.js";
import TimelineChart from "./TimelineChart.jsx";
import styles from "../../styles/MatchHistory.module.css";

const categories = {
  all: () => true,
  kills: (e) => e.type === "CHAMPION_KILL",
  objectives: (e) => ["ELITE_MONSTER_KILL", "BUILDING_KILL"].includes(e.type),
  items: (e) => e.type.startsWith("ITEM_"),
  skills: (e) => e.type === "SKILL_LEVEL_UP",
};

export default function MatchTimelineView({ data, puuid, assets }) {
  const [metric, setMetric] = useState("goldDifference");
  const [at, setAt] = useState(null);
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState({});
  const maximum = Math.max(
    data.points.at(-1)?.timestamp || 0,
    data.events.at(-1)?.timestamp || 0,
  );
  const time = Math.min(at ?? maximum, maximum);
  const focused =
    selected ??
    data.participants.find((p) => p.puuid === puuid)?.id ??
    data.participants[0]?.id;
  const point = data.points.findLast((p) => p.timestamp <= time);
  const personal = category === "items" || category === "skills";
  const events = data.events
    .filter(
      (e) =>
        e.timestamp <= time &&
        categories[category](e) &&
        (!personal || e.actorId === focused),
    )
    .toReversed();
  const scope = `${category}:${focused}:${time}`;
  const count = page.scope === scope ? page.count : 50;
  const skills = data.events.filter(
    (e) =>
      e.type === "SKILL_LEVEL_UP" &&
      e.detail !== "EVOLVE" &&
      e.actorId === focused &&
      e.timestamp <= time,
  );
  return (
    <section aria-label="Match timeline">
      <p className="MutedText">
        Frame samples, not continuous measurements. Differences mean blue minus red;
        missing measurements remain unavailable.
      </p>
      <label className={styles.metricSelect}>
        Timeline metric
        <select value={metric} onChange={(e) => setMetric(e.target.value)}>
          <option value="goldDifference">Gold difference</option>
          <option value="xpDifference">Experience difference</option>
          <option value="kills">Team kills</option>
        </select>
      </label>
      <TimelineChart points={data.points} metric={metric} time={time} />
      {metric === "kills" && (
        <p className="MutedText">Blue line: blue team · Red line: red team</p>
      )}
      <label className={styles.timeControl}>
        Match time: {matchDuration(time / 1000)}
        <input
          aria-label="Match time"
          type="range"
          min="0"
          max={maximum}
          step="1"
          value={time}
          onChange={(e) => setAt(Number(e.target.value))}
        />
      </label>
      <p role="status">
        Frame {point ? matchDuration(point.timestamp / 1000) : "unavailable"} · Gold Δ{" "}
        {formatStatistic(point?.goldDifference, "", 0)} · XP Δ{" "}
        {formatStatistic(point?.xpDifference, "", 0)} · Kills {point?.blueKills ?? "—"} –{" "}
        {point?.redKills ?? "—"}
      </p>
      <p>
        First blood:{" "}
        {data.firstBlood
          ? `${matchDuration(data.firstBlood.timestamp / 1000)} · ${playerName(data, data.firstBlood.actorId)}`
          : "Unavailable"}
      </p>
      <label className={styles.metricSelect}>
        Player for items and skills
        <select
          value={focused ?? ""}
          onChange={(e) => setSelected(Number(e.target.value))}
        >
          {data.participants.map((p) => (
            <option key={p.id} value={p.id}>
              {playerName(data, p.id)} · {teamName(p.teamId)}
              {p.puuid === puuid ? " · Viewed player" : ""}
            </option>
          ))}
        </select>
      </label>
      <h4>Skill level-up order</h4>
      {skills.length ? (
        <ol className={styles.skillOrder}>
          {skills.map((e, index) => (
            <li key={index} title={`${matchDuration(e.timestamp / 1000)} · ${e.detail}`}>
              <span>{index + 1}</span>
              <strong>{skill(e.skillSlot)}</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p>No recorded skill level-ups for this player before the selected time.</p>
      )}
      <label className={styles.metricSelect}>
        Events
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All events</option>
          <option value="kills">Champion kills</option>
          <option value="objectives">Objectives</option>
          <option value="items">Selected player's items</option>
          <option value="skills">Selected player's skills</option>
        </select>
      </label>
      <p className="MutedText">
        {events.length} recorded events through {matchDuration(time / 1000)}. Latest
        first; item undos are retained.
      </p>
      <ol className={styles.timelineEvents}>
        {events.slice(0, count).map((e, index) => (
          <li key={index}>
            <time>{matchDuration(e.timestamp / 1000)}</time>
            <span>{eventLabel(e, data, assets)}</span>
          </li>
        ))}
      </ol>
      {!events.length && <p>No recorded events for this selection.</p>}
      {events.length > count && (
        <button
          type="button"
          className={styles.loadMore}
          onClick={() => setPage({ scope, count: count + 50 })}
        >
          Show more events
        </button>
      )}
      <details>
        <summary>Exact frame values</summary>
        <div
          className={styles.tableScroll}
          role="region"
          tabIndex={0}
          aria-label="Timeline frame values"
        >
          <table>
            <caption>Blue minus red; — means unavailable</caption>
            <thead>
              <tr>
                {[
                  "Time",
                  "Blue gold",
                  "Red gold",
                  "Gold Δ",
                  "Blue XP",
                  "Red XP",
                  "XP Δ",
                  "Blue kills",
                  "Red kills",
                ].map((v) => (
                  <th key={v} scope="col">
                    {v}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.points.map((p) => (
                <tr key={p.timestamp}>
                  <th scope="row">{matchDuration(p.timestamp / 1000)}</th>
                  {[
                    "blueGold",
                    "redGold",
                    "goldDifference",
                    "blueXp",
                    "redXp",
                    "xpDifference",
                    "blueKills",
                    "redKills",
                  ].map((k) => (
                    <td key={k}>{formatStatistic(p[k], "", 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
