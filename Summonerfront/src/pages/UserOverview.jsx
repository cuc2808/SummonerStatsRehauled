import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import RegionOptions from "../components/RegionOptions";
import styles from "../styles/UserOverview.module.css";
import { ProfileContext, profileIconUrl } from "../components/ProfileContext";
import { findAccountApi } from "../services/ApiClient";
import { getSoloQueueSummary } from "../services/mainAccountSummary";
import { Link } from "react-router-dom";

export default function UserOverview() {
  const nameRef = useRef(null);
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const { profile, loading: profileLoading, error: profileError, splashError } = useContext(ProfileContext);
  const username = user.username || "User";
  const displayName = profile?.displayName || "";
  const userIcon = profile?.profilePicId != null ? profileIconUrl(profile.profilePicId) : "";
  const mainAccount = profile?.mainAccount || null;
  const mainAccountName = mainAccount?.gameName || null;
  const trackedAccounts = profile?.trackedAccounts || [];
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
        {splashError && <p role="alert">{splashError}</p>}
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
              <p>{profileLoading ? "Loading..." : profileError ? "Unavailable" : mainAccountName || (profile?.mainAccountPuuid ? "Unavailable" : "None")}</p>
            </div>
            <div className={styles.accountColumn}>
              <p className="MutedText">TRACKED ACCOUNTS</p>
              <p>
                {profileLoading ? "Loading..." : profileError ? "Unavailable" : trackedAccounts.length}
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
        {profileLoading ? (
          <section className={styles.mainAccountCard} aria-live="polite">Loading main account...</section>
        ) : profileError ? (
          <section className={styles.mainAccountCard}>Main account unavailable.</section>
        ) : mainAccount ? (
          <MainAccountCard
            key={JSON.stringify([profile.mainAccountPuuid, mainAccount.gameName, mainAccount.tagLine, mainAccount.region])}
            account={mainAccount}
            puuid={profile.mainAccountPuuid}
          />
        ) : profile?.mainAccountPuuid ? (
          <section className={styles.mainAccountCard}><p role="alert">Your saved main account could not be found.</p></section>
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
            <ul className={styles.trackedAccountsList}>
              {trackedAccountsSearchResults.map((account) => (
                <li className={styles.trackedAccountItem} key={`${account.gameName}#${account.tagLine}-${account.region}`}>
                  <span>{account.gameName}#{account.tagLine} ({account.region.toUpperCase()})</span>
                  <Link
                    className={styles.trackedAccountLink}
                    to={`/account/${encodeURIComponent(account.gameName)}/${encodeURIComponent(account.tagLine)}/${encodeURIComponent(account.region)}`}
                    aria-label={`View ${account.gameName}#${account.tagLine} (${account.region.toUpperCase()})`}
                  >
                    View Account
                  </Link>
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

function MainAccountCard({ account, puuid }) {
  const [details, setDetails] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadAccount() {
      try {
        const response = await findAccountApi(account.gameName, account.tagLine, account.region, controller.signal);
        if (!response.ok) throw new Error(`Could not load main account (HTTP ${response.status}).`);
        const data = await response.json();
        if (!data.accountIdentity || data.accountIdentity.puuid !== puuid) {
          throw new Error("The returned account does not match your main account.");
        }
        if (!Array.isArray(data.accountEntries)) throw new Error("Main account ranked data is unavailable.");
        if (!controller.signal.aborted) setDetails(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      }
    }
    loadAccount();
    return () => controller.abort();
  }, [account.gameName, account.tagLine, account.region, puuid]);

  if (error) return <section className={styles.mainAccountCard}><p role="alert">{error}</p></section>;
  if (!details) return <section className={styles.mainAccountCard} aria-live="polite">Loading main account...</section>;

  const solo = getSoloQueueSummary(details.accountEntries);
  const accountState = details.accountState;
  const icon = accountState?.profileIconId != null ? profileIconUrl(accountState.profileIconId) : profileIconUrl(29);

  return (
    <section className={styles.mainAccountCard}>
      <img src={icon} alt={`${account.gameName} profile icon`} className={styles.mainAccountIcon} />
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
          {solo?.leaguePoints != null && <p className="GoldText">{solo.leaguePoints} LP</p>}
        </div>
      </div>
      {solo && <div className={styles.mainAccountRankInfo}>
        <div className={styles.mainAccountInfoText}>
          {solo.winRate !== null && <h4>{solo.winRate}% win rate</h4>}
        </div>
        <div className={styles.mainAccountInfoText}>
          {solo.hasRecord && <p className={styles.queueType}>{solo.wins}W / {solo.losses}L</p>}
        </div>
      </div>}
      <button
        className={styles.MainAccountButton}
        type="button"
        onClick={() =>
          (window.location.href = `/account/${encodeURIComponent(account.gameName)}/${encodeURIComponent(account.tagLine)}/${encodeURIComponent(account.region)}`)
        }
      >
        View Main
      </button>
    </section>
  );
}
