import { profileIconUrl } from "../../utils/imageUrls.js";
import { getSoloQueueSummary } from "../../utils/mainAccountSummary.js";
import styles from "../../styles/UserOverview.module.css";

export default function AccountSummary({ account, details }) {
  const solo = getSoloQueueSummary(details.accountEntries);
  const accountState = details.accountState;
  const icon =
    accountState?.profileIconId != null
      ? profileIconUrl(accountState.profileIconId)
      : profileIconUrl(29);

  return (
    <>
      <img
        src={icon}
        alt={`${account.gameName} profile icon`}
        className={styles.mainAccountIcon}
      />
      <div className={styles.mainAccountInfo}>
        <div className={styles.mainAccountInfoText}>
          <h3 className="MutedText">{account.gameName}</h3>
          <p className="MutedText">#{account.tagLine}</p>
        </div>
        <div className={styles.mainAccountInfoText}>
          <p className="MutedText">{account.region.toUpperCase()}</p>
          {accountState?.summonerLevel != null && (
            <p className="MutedText">Level {accountState.summonerLevel}</p>
          )}
        </div>
      </div>
      <div className={styles.mainAccountRankInfo}>
        <div className={styles.mainAccountInfoText}>
          <p className={styles.queueType}>RANKED SOLO/DUO</p>
        </div>
        <div className={styles.mainAccountInfoText}>
          <h3 className={styles.mainAccountRank}>{solo ? solo.rank : "Unranked"}</h3>
        </div>
        <div className={styles.mainAccountInfoText}>
          {solo?.leaguePoints != null && (
            <p className="GoldText">{solo.leaguePoints} LP</p>
          )}
        </div>
      </div>
      {solo && (
        <div className={styles.mainAccountRankInfo}>
          <div className={styles.mainAccountInfoText}>
            {solo.winRate !== null && <h4>{solo.winRate}% win rate</h4>}
          </div>
          <div className={styles.mainAccountInfoText}>
            {solo.hasRecord && (
              <p className={styles.queueType}>
                {solo.wins}W / {solo.losses}L
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
