import { useContext, useLayoutEffect, useRef } from "react";
import RegionOptions from "../components/RegionOptions";
import styles from "../styles/UserOverview.module.css";
import { ProfileContext, profileIconUrl } from "../components/ProfileContext";

export default function UserOverview() {
  const nameRef = useRef(null);
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const { profile, error: profileError } = useContext(ProfileContext);
  const username = user.username || "User";
  const displayName = profile?.displayName || "";
  const userIcon = profile?.profilePicId != null ? profileIconUrl(profile.profilePicId) : "";
  const mainAccount = profile?.mainAccount || null;
  const hasMainAccount = Boolean(mainAccount);
  const unknownUserIcon =
    "https://ddragon.leagueoflegends.com/cdn/16.23.1/img/profileicon/29.png";
    const mainAccountName = mainAccount?.gameName || null;
  const mainAccountIcon =
    mainAccount?.profileIconId != null
      ? `https://ddragon.leagueoflegends.com/cdn/16.23.1/img/profileicon/${mainAccount.profileIconId}.png`
      : unknownUserIcon;
  const trackedAccounts = profile?.trackedAccounts || [];
  const mainAccountRank = mainAccount?.rank || null;
  const mainAccountDivision = mainAccount?.division || null;
  const mainAccountLeaguePoints = mainAccount?.leaguePoints || null;
  const mainAccountWR = mainAccount?.winRate || null;
  const mainAccountWins = mainAccount?.wins || null;
  const mainAccountLosses = mainAccount?.losses || null;
  const trackedAccountsSearchQuery = "";
  const trackedAccountsSearchResults = trackedAccounts.filter((account) =>
    `${account.gameName}#${account.tagLine}`.toLowerCase().includes(trackedAccountsSearchQuery.toLowerCase()),
  );

  useLayoutEffect(() => {
    const name = nameRef.current;
    const updateNameSize = () => {
      name.style.removeProperty("font-size");
      name.style.whiteSpace = "nowrap";

      const defaultSize = parseFloat(getComputedStyle(name).fontSize);
      const minSize = defaultSize * 0.65;
      const text = document.createRange();
      text.selectNodeContents(name);
      let size = defaultSize;
      while (
        text.getBoundingClientRect().width > name.getBoundingClientRect().width &&
        size > minSize
      ) {
        size = Math.max(minSize, size - 1);
        name.style.fontSize = `${size}px`;
      }

      name.style.removeProperty("white-space");
    };

    const observer = new ResizeObserver(updateNameSize);
    observer.observe(name.parentElement);
    observer.observe(name.closest("section"));
    document.fonts.addEventListener("loadingdone", updateNameSize);
    updateNameSize();

    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", updateNameSize);
    };
  }, [displayName, username]);

  return (
    <div className="layer-front">
      <div className={styles.accountSearchPage}>
        <p className="GoldText">OVERVIEW</p>
        <h1>Welcome {displayName || username}</h1>
        <p className="MutedText">
          Scout your progress and manage your profile, main account, and tracked
          accounts.
        </p>
        {profileError && <p role="alert">{profileError}</p>}
        <section className={styles.profileCard} aria-label="User profile">
          <div className={styles.userInfo}>
            <div className={styles.profileAvatar} aria-hidden="true">
              {userIcon ? (
                <img src={userIcon} alt="" />
              ) : (
                username.charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <h2 ref={nameRef}>{displayName || username}</h2>
              <p className="MutedText">Stat profile · {username}</p>
            </div>
          </div>
          <div className={styles.accountColumns}>
            <div className={styles.accountColumn}>
              <p className="GoldText">MAIN ACCOUNT</p>
              <p>{mainAccountName || "None"}</p>
            </div>
            <div className={styles.accountColumn}>
              <p className="MutedText">TRACKED ACCOUNTS</p>
              <p>
                {trackedAccounts.length > 0
                  ? trackedAccounts.map((account) => `${account.gameName}#${account.tagLine}`).join(", ")
                  : "None"}
              </p>
            </div>
          </div>
          <button
            className={styles.editProfileButton}
            type="button"
            onClick={() => (window.location.href = "/profile/edit")}
          >
            Edit Profile
          </button>
        </section>
        <br />
        <p className="GoldText">MAIN ACCOUNT</p>
        <br />
        <section
          className={`${styles.mainAccountCard} ${!mainAccount ? styles.missingMainCard : ""}`}
        >
          <img
            src={mainAccountIcon}
            alt={mainAccountName ? `${mainAccountName} icon` : "User icon"}
            className={styles.mainAccountIcon}
            aria-hidden={!hasMainAccount}
          />
          <div className={styles.mainAccountInfo} aria-hidden={!hasMainAccount}>
            <div className={styles.mainAccountInfoText}>
              <h3 className="MutedText">{mainAccountName || "Main Account"}</h3>
              {hasMainAccount ? (
                mainAccount.tagLine && (
                  <p className="MutedText">#{mainAccount.tagLine}</p>
                )
              ) : (
                <p className="MutedText">#TAG</p>
              )}
            </div>
            <div className={styles.mainAccountInfoText}>
              {hasMainAccount ? (
                <>
                  {mainAccount.region && (
                    <p className="MutedText">{mainAccount.region} ·</p>
                  )}
                  {mainAccount.summonerLevel != null && (
                    <p className="MutedText">
                      Level {mainAccount.summonerLevel}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="MutedText">EUW ·</p>
                  <p className="MutedText">Level 999</p>
                </>
              )}
            </div>
          </div>
          <div
            className={styles.mainAccountRankInfo}
            aria-hidden={!hasMainAccount}
          >
            <div className={styles.mainAccountInfoText}>
              <p className={styles.queueType}>RANKED SOLO/DUO</p>
            </div>
            <div className={styles.mainAccountInfoText}>
              <h3 className={styles.mainAccountRank}>
                {mainAccountRank ? `${mainAccountRank} ${mainAccountDivision || ""}` : "Rank unavailable"}
              </h3>
            </div>
            <div className={styles.mainAccountInfoText}>
              <p className="GoldText">
                {mainAccountLeaguePoints != null
                  ? `${mainAccountLeaguePoints} LP`
                  : "N/A LP"}
              </p>
            </div>
          </div>
          <div
            className={styles.mainAccountRankInfo}
            aria-hidden={!hasMainAccount}
          >
            <div className={styles.mainAccountInfoText}>
              <h4>
                {mainAccountWR != null
                  ? `${mainAccountWR}% win rate`
                  : "N/A win rate"}
              </h4>
            </div>
            <div className={styles.mainAccountInfoText}>
              <p className={styles.queueType}>
                {mainAccountWins != null && mainAccountLosses != null
                  ? `${mainAccountWins}W / ${mainAccountLosses}L`
                  : "N/A W / L"}
              </p>
            </div>
          </div>
          {hasMainAccount && (
            <button
              className={styles.MainAccountButton}
              type="button"
              onClick={() =>
                (window.location.href = `/account/${encodeURIComponent(mainAccount.gameName)}/${encodeURIComponent(mainAccount.tagLine)}/${encodeURIComponent(mainAccount.region)}`)
              }
            >
              View Main
            </button>
          )}
          {!hasMainAccount && (
            <div className={styles.missingMainOverlay}>
              <p>You haven't set a main account yet.</p>
            </div>
          )}
        </section>
        <h2>Tracked Accounts</h2>
        <p className="MutedText">
          Here are the accounts you are currently tracking.
        </p>
        <form className={styles.trackedAccountsSearchBar}>
          <input
            type="text"
            placeholder="Search tracked accounts..."
            className={styles.trackedAccountsSearchInput}
          />
          <select id="region" name="region" aria-label="Region">
            <RegionOptions />
          </select>
          <button type="submit" className={styles.trackedAccountsSearchButton}>
            Search
          </button>
        </form>
        <div className={styles.trackedAccountsResults}>
          {trackedAccountsSearchResults.length > 0 ? (
            <ul>
              {trackedAccountsSearchResults.map((account) => (
                <li key={`${account.gameName}#${account.tagLine}-${account.region}`}>
                  {account.gameName}#{account.tagLine} ({account.region.toUpperCase()})
                </li>
              ))}
            </ul>
          ) : (
            <p>No tracked accounts found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
