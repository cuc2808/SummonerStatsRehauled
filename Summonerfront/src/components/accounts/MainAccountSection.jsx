import { profileIconUrl } from "../../utils/imageUrls.js";
import { accountKey } from "../../utils/accountIdentity.js";
import MainAccountCard from "./MainAccountCard.jsx";
import styles from "../../styles/UserOverview.module.css";

export default function MainAccountSection({
  profile,
  loading: profileLoading,
  error: profileError,
  entries,
  onUpdated,
}) {
  const mainAccount = profile?.mainAccount || null;
  return (
    <>
      {profileLoading ? (
        <section className={styles.mainAccountCard} aria-live="polite">
          Loading main account...
        </section>
      ) : profileError ? (
        <section className={styles.mainAccountCard}>Main account unavailable.</section>
      ) : mainAccount ? (
        <MainAccountCard
          key={JSON.stringify([
            profile.mainAccountPuuid,
            mainAccount.gameName,
            mainAccount.tagLine,
            mainAccount.region,
          ])}
          account={mainAccount}
          puuid={profile.mainAccountPuuid}
          entry={entries[accountKey(mainAccount)]}
          onUpdated={(details) => onUpdated(mainAccount, details)}
        />
      ) : profile?.mainAccountPuuid ? (
        <section className={styles.mainAccountCard}>
          <p role="alert">Your saved main account could not be found.</p>
        </section>
      ) : (
        <section className={`${styles.mainAccountCard} ${styles.missingMainCard}`}>
          <img
            src={profileIconUrl(29)}
            alt=""
            aria-hidden="true"
            className={styles.mainAccountIcon}
          />
          <div className={styles.mainAccountInfo} aria-hidden="true">
            <div className={styles.mainAccountInfoText}>
              <h3 className="MutedText">Main Account</h3>
              <p className="MutedText">#TAG</p>
            </div>
            <div className={styles.mainAccountInfoText}>
              <p className="MutedText">EUW ·</p>
              <p className="MutedText">Level 999</p>
            </div>
          </div>
          <div className={styles.mainAccountRankInfo} aria-hidden="true">
            <div className={styles.mainAccountInfoText}>
              <p className={styles.queueType}>RANKED SOLO/DUO</p>
            </div>
            <div className={styles.mainAccountInfoText}>
              <h3 className={styles.mainAccountRank}>Rank unavailable</h3>
            </div>
            <div className={styles.mainAccountInfoText}>
              <p className="GoldText">N/A LP</p>
            </div>
          </div>
          <div className={styles.mainAccountRankInfo} aria-hidden="true">
            <div className={styles.mainAccountInfoText}>
              <h4>N/A win rate</h4>
            </div>
            <div className={styles.mainAccountInfoText}>
              <p className={styles.queueType}>N/A W / L</p>
            </div>
          </div>
          <div className={styles.missingMainOverlay}>
            <p>You haven't set a main account yet.</p>
          </div>
        </section>
      )}
    </>
  );
}
