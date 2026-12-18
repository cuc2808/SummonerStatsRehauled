import { useContext, useLayoutEffect, useRef, useState } from "react";
import RegionOptions from "../components/RegionOptions";
import styles from "../styles/UserOverview.module.css";
import { ProfileContext, profileIconUrl } from "../components/ProfileContext";
import { accountKey } from "../services/StatisticsApi.js";
import useOverviewAccounts from "../components/useOverviewAccounts";
import { CompactPlayerStatistics } from "../components/PlayerStatistics";
import AccountSummary from "../components/AccountSummary";
import AccountRefreshControl from "../components/AccountRefreshControl";
import { filterTrackedAccounts, sortTrackedAccounts } from "../services/trackedAccounts";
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
  const [trackedAccountsSearchQuery, setTrackedAccountsSearchQuery] = useState("");
  const [trackedRegion, setTrackedRegion] = useState("");
  const [trackedSort, setTrackedSort] = useState("relevance");
  const descriptors = mainAccount ? [{ account: mainAccount, expectedPuuid: profile.mainAccountPuuid }] : [];
  descriptors.push(...trackedAccounts.map(account => ({ account })));
  const { entries, updateAccount } = useOverviewAccounts(descriptors, user.username);
  const trackedAccountsSearchResults = sortTrackedAccounts(
    filterTrackedAccounts(trackedAccounts, trackedAccountsSearchQuery, trackedRegion), entries, trackedSort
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
            entry={entries[accountKey(mainAccount)]}
            onUpdated={details => updateAccount(mainAccount, details)}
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
          Search by player name or tagline.
        </p>
        <form className={styles.trackedAccountsSearchBar} onSubmit={event => event.preventDefault()}>
          <input
            type="text"
            placeholder="Search tracked accounts..."
            aria-label="Search tracked accounts"
            value={trackedAccountsSearchQuery}
            onChange={event => setTrackedAccountsSearchQuery(event.target.value)}
            className={styles.trackedAccountsSearchInput}
          />
          <select id="tracked-region" name="region" aria-label="Filter tracked accounts by region"
                  value={trackedRegion} onChange={event => setTrackedRegion(event.target.value)}>
            <option value="">All regions</option>
            <RegionOptions />
          </select>
          <select aria-label="Sort tracked accounts" value={trackedSort} onChange={event => setTrackedSort(event.target.value)}>
            <option value="relevance">Saved order / search relevance</option>
            <option value="name">Player name (A–Z)</option>
            <option value="gamesPlayed">Games played (highest)</option>
            <option value="winRate">Win rate (highest)</option>
            <option value="averageKda">Average KDA (highest)</option>
            <option value="csPerMinute">CS / min (highest)</option>
          </select>
          <button type="submit" className={styles.trackedAccountsSearchButton}>
            Search
          </button>
          {(trackedAccountsSearchQuery || trackedRegion) && <button type="button" className={styles.clearTrackedSearch} onClick={() => {
            setTrackedAccountsSearchQuery("");
            setTrackedRegion("");
          }}>Clear filters</button>}
        </form>
        {!profileLoading && <p className="MutedText" role="status">Showing {trackedAccountsSearchResults.length} of {trackedAccounts.length} tracked accounts</p>}
        <div className={styles.trackedAccountsResults}>
          {profileLoading ? <p>Loading tracked accounts...</p> : trackedAccountsSearchResults.length > 0 ? (
            <ul className={styles.trackedAccountsList}>
              {trackedAccountsSearchResults.map((account) => (
                <TrackedAccountCard
                  key={JSON.stringify([account.gameName, account.tagLine, account.region])}
                  account={account}
                  entry={entries[accountKey(account)]}
                  onUpdated={details => updateAccount(account, details)}
                />
              ))}
            </ul>
          ) : (
            <p>{trackedAccounts.length ? "No accounts match your search." : "You aren't tracking any accounts yet."}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function MainAccountCard({ account, puuid, entry = {}, onUpdated }) {
  const { details, error } = entry;

  if (!details && !error) return <section className={styles.mainAccountCard} aria-live="polite">Loading main account...</section>;

  return (
    <section className={styles.mainAccountCard}>
      {details ? <AccountSummary account={account} details={details} /> : <p role="alert">{error}</p>}
      <div className={styles.accountActions}>
        <AccountRefreshControl account={account} expectedPuuid={puuid} onUpdated={onUpdated} />
        <Link className={styles.MainAccountButton} to="/main-account">View Main</Link>
      </div>
      {details && <CompactPlayerStatistics data={entry.statistics} loading={entry.statisticsLoading} error={entry.statisticsError} onRetry={() => onUpdated(details)} />}
    </section>
  );
}

function TrackedAccountCard({ account, entry = {}, onUpdated }) {
  const { details, error } = entry;

  return (
    <li className={styles.trackedAccountItem}>
      {details ? (
        <AccountSummary account={account} details={details} />
      ) : (
        <div className={styles.trackedAccountStatus}>
          <strong>{account.gameName}#{account.tagLine}</strong> ({account.region.toUpperCase()})
          {error ? <p role="alert">{error}</p> : <p aria-live="polite">Loading account...</p>}
        </div>
      )}
      <div className={styles.accountActions}>
        {(details || error) && <AccountRefreshControl account={account} expectedPuuid={details?.accountIdentity?.puuid} onUpdated={onUpdated} />}
        <Link
          className={styles.trackedAccountLink}
          to={`/account/${encodeURIComponent(account.gameName)}/${encodeURIComponent(account.tagLine)}/${encodeURIComponent(account.region)}`}
          aria-label={`View ${account.gameName}#${account.tagLine} (${account.region.toUpperCase()})`}
        >
          View Account
        </Link>
      </div>
      {details && <CompactPlayerStatistics data={entry.statistics} loading={entry.statisticsLoading} error={entry.statisticsError} onRetry={() => onUpdated(details)} />}
    </li>
  );
}
