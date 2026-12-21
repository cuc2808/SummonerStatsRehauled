import styles from "../../styles/ChampionDetail.module.css";
import { championText, rankValues } from "../../utils/championDetails.js";

export default function AbilityDetails({ ability, resource }) {
  const values = [
    ["Cooldown", rankValues(ability.cooldown, " s")],
    ["Cost", rankValues(ability.cost, resource ? ` ${resource}` : "")],
    ["Range", rankValues(ability.range)],
  ].filter(([, value]) => value !== null);
  return (
    <div className={styles.abilityDetails} aria-live="polite">
      <p className={styles.eyebrow}>
        {ability.slot === "PASSIVE" ? "PASSIVE" : `${ability.slot} ABILITY`}
      </p>
      <h3>{ability.name}</h3>
      <p className={styles.prose}>{championText(ability.description)}</p>
      {!!values.length && (
        <dl className={styles.abilityValues}>
          {values.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {Number.isInteger(ability.maxRank) && (
        <p className={styles.muted}>{ability.maxRank} ability ranks</p>
      )}
    </div>
  );
}
