import { useState } from "react";
import styles from "../../styles/MatchHistory.module.css";

function EquipmentIcon({ asset, name, id, compact }) {
  const [failed, setFailed] = useState(null);
  return asset && failed !== asset.image ? (
    <img
      src={asset.image}
      alt={name}
      loading="lazy"
      onError={() => setFailed(asset.image)}
    />
  ) : (
    <span aria-label={name}>
      {id > 0 ? (asset ? asset.name.slice(0, 2) : compact ? "?" : id) : "—"}
    </span>
  );
}

export default function MatchEquipment({ player, assets, compact = false }) {
  return (
    <span className={styles.equipment}>
      {[
        ["items", "Items"],
        ["spells", "Spells"],
        ["runes", "Runes"],
      ].map(([field, label]) => (
        <span className={styles.equipmentGroup} key={field}>
          <span className={styles.equipmentLabel}>{label}</span>
          <span className={styles.icons}>
            {player[field]?.some(
              (id) => field !== "runes" || (Number.isInteger(id) && id > 0),
            ) ? (
              player[field]
                .filter((id) => field !== "runes" || (Number.isInteger(id) && id > 0))
                .map((id, index) => {
                  const asset = assets?.[field]?.[id];
                  const name =
                    id === 0
                      ? "Empty slot"
                      : asset?.name || `${label} ${id ?? "unavailable"}`;
                  return (
                    <span key={index} className={styles.slot} title={name}>
                      <EquipmentIcon
                        asset={asset}
                        name={name}
                        id={id}
                        compact={compact}
                      />
                    </span>
                  );
                })
            ) : (
              <span className={styles.unavailable}>—</span>
            )}
          </span>
        </span>
      ))}
    </span>
  );
}
