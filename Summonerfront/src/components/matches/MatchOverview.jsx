import {
  matchMode,
  matchDate,
  matchDuration,
  teamName,
} from "../../utils/matchFormatting.js";
import { formatStatistic as value } from "../../utils/formatStatistic.js";
import styles from "../../styles/MatchHistory.module.css";

export default function MatchOverview({ match }) {
  const arena = match.gameMode === "CHERRY";
  const winners = match.teams.filter((team) => team.win === true);
  const objectives = [
    ["tower", "Towers"],
    ["dragon", "Dragons"],
    ["baron", "Barons"],
    ["riftHerald", "Heralds"],
    ["horde", "Void grubs"],
    ["inhibitor", "Inhibitors"],
  ];
  return (
    <>
      <p>
        <strong>
          {arena
            ? "Arena results"
            : winners.length
              ? winners.map((t) => teamName(t.teamId)).join(", ") + " won"
              : "Winner unavailable"}
        </strong>
      </p>
      <p className="MutedText">
        {matchMode(match)} · {matchDuration(match.gameDuration)} · Patch{" "}
        {match.patch || "—"} · {matchDate(match.gameCreation)}
      </p>
      <div className={styles.teamGrid}>
        {match.teams.map((team) => (
          <section key={team.teamId} className={styles.team}>
            <h4>
              {teamName(team.teamId)}{" "}
              {team.placement != null
                ? `· Place ${team.placement}`
                : team.win === true
                  ? "· Victory"
                  : team.win === false
                    ? "· Defeat"
                    : ""}
            </h4>
            <dl className={styles.objectives}>
              {[
                ["Kills", team.kills],
                ["Gold", team.gold],
                ...(arena
                  ? []
                  : objectives.map(([key, name]) => [name, team.objectives[key]])),
              ].map(([name, count]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value(count, "", 0)}</dd>
                </div>
              ))}
              {!arena && (
                <div>
                  <dt>First blood</dt>
                  <dd>
                    {team.firstBlood == null ? "—" : team.firstBlood ? "Yes" : "No"}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}
