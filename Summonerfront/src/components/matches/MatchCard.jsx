import { useEffect, useId, useState } from "react";
import { matchMode, matchDate, matchDuration } from "../../utils/matchFormatting.js";
import { getMatchAssets } from "../../api/matchAssets.js";
import { formatStatistic as value } from "../../utils/formatStatistic.js";
import MatchDetails from "./MatchDetails.jsx";
import MatchRole from "./MatchRole.jsx";
import MatchEquipment from "./MatchEquipment.jsx";
import styles from "../../styles/MatchHistory.module.css";

export default function MatchCard({
  match,
  puuid,
  open,
  onToggle,
  state,
  retry,
  timelineLoader,
}) {
  const id = useId();
  const [icons, setIcons] = useState({});
  const patch = state?.data?.patch || match.patch;
  useEffect(() => {
    let active = true;
    getMatchAssets(patch).then(
      (assets) => {
        if (active) setIcons({ patch, assets });
      },
      () => {
        if (active) setIcons({ patch, assets: null });
      },
    );
    return () => {
      active = false;
    };
  }, [patch]);
  const assets = icons.patch === patch ? icons.assets : null;
  const full = state?.data;
  const p = full?.participants.find((player) => player.puuid === puuid) || match.player;
  const metadata = full || match;
  const result =
    p.win === true ? "Victory" : p.win === false ? "Defeat" : "Result unavailable";
  return (
    <li className={styles.card}>
      <button
        type="button"
        className={styles.header}
        aria-expanded={open}
        aria-controls={`${id}-details`}
        onClick={onToggle}
      >
        <span className={styles.identity}>
          {p.championId && assets?.version && (
            <img
              className={styles.largeIcon}
              src={`https://ddragon.leagueoflegends.com/cdn/${assets.version}/img/champion/${encodeURIComponent(p.championId)}.png`}
              alt=""
              loading="lazy"
            />
          )}
          <span>
            <strong>{p.championName || "Champion unavailable"}</strong>
            <span className={p.win === true ? styles.victory : styles.defeat}>
              {result}
            </span>
            <small>
              <MatchRole role={p.role} />
            </small>
            <small>
              {matchMode(metadata)} · {matchDuration(metadata.gameDuration)}
            </small>
          </span>
        </span>
        <span className={styles.kda}>
          <strong>
            {value(p.kills, "", 0)} / {value(p.deaths, "", 0)} / {value(p.assists, "", 0)}
          </strong>
          <small>
            {value(p.kda)} KDA · {value(p.cs, "", 0)} CS · {value(p.csPerMinute)} / min
          </small>
          <small>{matchDate(metadata.gameCreation)}</small>
        </span>
        <MatchEquipment player={p} assets={assets} compact />
        <span className={styles.chevron} aria-hidden="true">
          {open ? "▴" : "▾"}
        </span>
      </button>
      {open && (
        <div id={`${id}-details`}>
          {state?.data ? (
            <MatchDetails
              match={state.data}
              puuid={puuid}
              assets={assets}
              timelineLoader={timelineLoader}
            />
          ) : state?.error ? (
            <div className={styles.message} role="alert">
              <p>{state.error}</p>
              <button type="button" onClick={retry}>
                Retry match details
              </button>
            </div>
          ) : (
            <p className={styles.message} role="status">
              Loading match details...
            </p>
          )}
        </div>
      )}
    </li>
  );
}
