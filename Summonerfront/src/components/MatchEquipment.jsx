import styles from "../styles/MatchHistory.module.css";

export default function MatchEquipment({ player, assets, compact = false }) {
    return <span className={styles.equipment}>
        {[["items", "Items"], ["spells", "Spells"], ["runes", "Runes"]].map(([field, label]) => <span className={styles.equipmentGroup} key={field}>
            <span className={styles.equipmentLabel}>{label}</span>
            <span className={styles.icons}>{player[field]?.length ? player[field].map((id, index) => {
                const asset = assets?.[field]?.[id];
                const name = id === 0 ? "Empty slot" : asset?.name || `${label} ${id ?? "unavailable"}`;
                return <span key={index} className={styles.slot} title={name}>
                    {asset ? <img src={asset.image} alt={name} loading="lazy" onError={event => { event.currentTarget.style.display = "none"; }} />
                        : <span aria-label={name}>{id > 0 ? (compact ? "•" : id) : "—"}</span>}
                </span>;
            }) : <span className={styles.unavailable}>—</span>}</span>
        </span>)}
    </span>;
}
