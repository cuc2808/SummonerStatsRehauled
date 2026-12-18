import { useId } from "react";
import { skinName } from "../services/championDetails";
import styles from "../styles/SkinSlider.module.css";

export default function SkinSlider({ skins, selectedSkinId, championName, onSelect }) {
    const id = useId();
    if (!skins.length) return null;
    const index = Math.max(0, skins.findIndex(skin => skin.id === selectedSkinId));
    const selected = skins[index];
    const name = skinName(selected, championName);

    return (
        <div className={styles.slider}>
            <div className={styles.heading}>
                <label htmlFor={id}>{name}</label>
                <span>{index + 1} / {skins.length}</span>
            </div>
            <div className={styles.controls}>
                <button type="button" aria-label="Previous skin" disabled={index === 0} onClick={() => onSelect(skins[index - 1])}>←</button>
                <input id={id} type="range" min="0" max={skins.length - 1} step="1" value={index}
                       disabled={skins.length === 1} aria-label="Choose skin"
                       aria-valuetext={`${index + 1} of ${skins.length}: ${name}`}
                       onChange={event => {
                           const skin = skins[Number(event.target.value)];
                           if (skin) onSelect(skin);
                       }} />
                <button type="button" aria-label="Next skin" disabled={index === skins.length - 1} onClick={() => onSelect(skins[index + 1])}>→</button>
            </div>
        </div>
    );
}
