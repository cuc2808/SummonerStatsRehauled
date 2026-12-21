import { teamName } from "../../utils/matchFormatting.js";
import { formatStatistic as value } from "../../utils/formatStatistic.js";
import { Champion, PlayerName } from "./MatchPlayer.jsx";
import MatchRole from "./MatchRole.jsx";
import MatchEquipment from "./MatchEquipment.jsx";
import styles from "../../styles/MatchHistory.module.css";

export default function MatchScoreboard({ match, puuid, assets }) {
  return (
    <>
      {match.teams.map((team) => (
        <section key={team.teamId}>
          <h4>
            {teamName(team.teamId)}
            {team.placement != null && ` · Place ${team.placement}`} ·{" "}
            {value(team.kills, "", 0)} kills · {value(team.gold, "", 0)} gold
          </h4>
          <div
            className={styles.tableScroll}
            tabIndex={0}
            role="region"
            aria-label={`${teamName(team.teamId)} scoreboard`}
          >
            <table>
              <caption className={styles.hidden}>
                {teamName(team.teamId)} scoreboard
              </caption>
              <thead>
                <tr>
                  {[
                    "Player / champion",
                    "Level / role",
                    "K / D / A",
                    "KDA",
                    "CS / min",
                    "Gold / min",
                    "Damage / min",
                    "Damage taken",
                    "KP",
                    "Vision / wards",
                    "Equipment",
                  ].map((label) => (
                    <th scope="col" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {match.participants
                  .filter((p) => p.teamId === team.teamId)
                  .map((p) => (
                    <tr
                      key={p.puuid}
                      className={p.puuid === puuid ? styles.focusedPlayer : undefined}
                    >
                      <th scope="row">
                        <PlayerName player={p} region={match.region} />
                        {p.puuid === puuid && (
                          <span className={styles.you}>Viewed player</span>
                        )}
                        <Champion player={p} assets={assets} />
                      </th>
                      <td>
                        {value(p.championLevel, "", 0)}
                        <small>
                          <MatchRole role={p.role} />
                        </small>
                      </td>
                      <td>
                        {value(p.kills, "", 0)} / {value(p.deaths, "", 0)} /{" "}
                        {value(p.assists, "", 0)}
                      </td>
                      <td>{value(p.kda)}</td>
                      <td>
                        {value(p.cs, "", 0)}
                        <small>{value(p.csPerMinute)} / min</small>
                      </td>
                      <td>
                        {value(p.gold, "", 0)}
                        <small>{value(p.goldPerMinute, "", 0)} / min</small>
                      </td>
                      <td>
                        {value(p.damage, "", 0)}
                        <small>{value(p.damagePerMinute, "", 0)} / min</small>
                      </td>
                      <td>{value(p.damageTaken, "", 0)}</td>
                      <td>{value(p.killParticipation, "%", 1)}</td>
                      <td>
                        {value(p.visionScore, "", 0)} vision
                        <small>
                          {value(p.wardsPlaced, "", 0)} placed /{" "}
                          {value(p.wardsDestroyed, "", 0)} cleared
                        </small>
                      </td>
                      <td>
                        <MatchEquipment player={p} assets={assets} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
