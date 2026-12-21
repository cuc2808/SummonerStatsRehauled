import { useState } from "react";
import RegionOptions from "../common/RegionOptions.jsx";
import { accountKey } from "../../utils/accountIdentity.js";
import {
  filterTrackedAccounts,
  sortTrackedAccounts,
} from "../../utils/trackedAccounts.js";
import TrackedAccountCard from "./TrackedAccountCard.jsx";
import styles from "../../styles/UserOverview.module.css";

export default function TrackedAccounts({
  accounts: trackedAccounts,
  loading: profileLoading,
  entries,
  onUpdated,
}) {
  const [trackedAccountsSearchQuery, setTrackedAccountsSearchQuery] = useState("");
  const [trackedRegion, setTrackedRegion] = useState("");
  const [trackedSort, setTrackedSort] = useState("relevance");
  const trackedAccountsSearchResults = sortTrackedAccounts(
    filterTrackedAccounts(trackedAccounts, trackedAccountsSearchQuery, trackedRegion),
    entries,
    trackedSort,
  );

  return (
    <>
      <h2>Tracked Accounts</h2>
      <p className="MutedText">Search by player name or tagline.</p>
      <form
        className={styles.trackedAccountsSearchBar}
        onSubmit={(event) => event.preventDefault()}
      >
        <input
          type="text"
          placeholder="Search tracked accounts..."
          aria-label="Search tracked accounts"
          value={trackedAccountsSearchQuery}
          onChange={(event) => setTrackedAccountsSearchQuery(event.target.value)}
          className={styles.trackedAccountsSearchInput}
        />
        <select
          id="tracked-region"
          name="region"
          aria-label="Filter tracked accounts by region"
          value={trackedRegion}
          onChange={(event) => setTrackedRegion(event.target.value)}
        >
          <option value="">All regions</option>
          <RegionOptions />
        </select>
        <select
          aria-label="Sort tracked accounts"
          value={trackedSort}
          onChange={(event) => setTrackedSort(event.target.value)}
        >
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
        {(trackedAccountsSearchQuery || trackedRegion) && (
          <button
            type="button"
            className={styles.clearTrackedSearch}
            onClick={() => {
              setTrackedAccountsSearchQuery("");
              setTrackedRegion("");
            }}
          >
            Clear filters
          </button>
        )}
      </form>
      {!profileLoading && (
        <p className="MutedText" role="status">
          Showing {trackedAccountsSearchResults.length} of {trackedAccounts.length}{" "}
          tracked accounts
        </p>
      )}
      <div className={styles.trackedAccountsResults}>
        {profileLoading ? (
          <p>Loading tracked accounts...</p>
        ) : trackedAccountsSearchResults.length > 0 ? (
          <ul className={styles.trackedAccountsList}>
            {trackedAccountsSearchResults.map((account) => (
              <TrackedAccountCard
                key={JSON.stringify([account.gameName, account.tagLine, account.region])}
                account={account}
                entry={entries[accountKey(account)]}
                onUpdated={(details) => onUpdated(account, details)}
              />
            ))}
          </ul>
        ) : (
          <p>
            {trackedAccounts.length
              ? "No accounts match your search."
              : "You aren't tracking any accounts yet."}
          </p>
        )}
      </div>
    </>
  );
}
