import { Link } from "react-router-dom";
import styles from "../../styles/MatchHistory.module.css";

export function Champion({ player, assets }) {
  const content = (
    <>
      {player.championId && assets?.version && (
        <img
          className={styles.championIcon}
          src={`https://ddragon.leagueoflegends.com/cdn/${assets.version}/img/champion/${encodeURIComponent(player.championId)}.png`}
          alt=""
          loading="lazy"
        />
      )}
      {player.championName || "Champion unavailable"}
    </>
  );
  return player.championId ? (
    <Link
      className={styles.championLink}
      to={`/champions/${encodeURIComponent(player.championId)}`}
    >
      {content}
    </Link>
  ) : (
    content
  );
}
export function PlayerName({ player, region }) {
  return player.gameName && player.tagLine ? (
    <Link
      to={`/account/${encodeURIComponent(player.gameName)}/${encodeURIComponent(player.tagLine)}/${encodeURIComponent(region)}`}
    >
      {player.gameName}#{player.tagLine}
    </Link>
  ) : (
    "Riot ID unavailable"
  );
}
