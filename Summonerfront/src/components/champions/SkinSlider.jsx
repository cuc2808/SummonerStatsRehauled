import { useEffect, useRef } from "react";
import { skinName, championArt } from "../../utils/championDetails.js";
import styles from "../../styles/SkinSlider.module.css";

export default function SkinSlider({
  skins,
  selectedSkinId,
  championId,
  championName,
  onSelect,
}) {
  const rail = useRef(null);
  const thumbnails = useRef([]);
  const index = Math.max(
    0,
    skins.findIndex((skin) => skin.id === selectedSkinId),
  );

  useEffect(() => {
    const container = rail.current;
    const selected = thumbnails.current[index];
    if (!container || !selected) return;
    // Move only the thumbnail rail; choosing a skin must not scroll the page.
    const box = container.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    container.scrollLeft +=
      item.left - box.left - (container.clientWidth - item.width) / 2;
  }, [index, skins.length]);

  if (!skins.length) return null;
  const selected = skins[index];
  const name = skinName(selected, championName);

  function chooseWithKeyboard(event, currentIndex) {
    let next;
    if (event.key === "ArrowRight") next = Math.min(skins.length - 1, currentIndex + 1);
    if (event.key === "ArrowLeft") next = Math.max(0, currentIndex - 1);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = skins.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    onSelect(skins[next]);
    thumbnails.current[next]?.focus({ preventScroll: true });
  }

  return (
    <div className={styles.slider}>
      <div className={styles.heading}>
        <div className={styles.caption}>
          <p>{name}</p>
          <span>
            {index + 1} / {skins.length}
          </span>
        </div>
        <div className={styles.controls}>
          <button
            type="button"
            aria-label="Previous skin"
            disabled={index === 0}
            onClick={() => onSelect(skins[index - 1])}
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Next skin"
            disabled={index === skins.length - 1}
            onClick={() => onSelect(skins[index + 1])}
          >
            →
          </button>
        </div>
      </div>
      <div className={styles.rail} ref={rail} aria-label="Choose a skin">
        {skins.map((skin, position) => {
          const label = skinName(skin, championName);
          return (
            <button
              key={skin.id}
              type="button"
              ref={(element) => {
                thumbnails.current[position] = element;
              }}
              aria-pressed={position === index}
              aria-label={label}
              title={label}
              onClick={() => onSelect(skin)}
              onKeyDown={(event) => chooseWithKeyboard(event, position)}
            >
              <img
                src={championArt(championId, skin.num, "loading")}
                alt=""
                loading="lazy"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
