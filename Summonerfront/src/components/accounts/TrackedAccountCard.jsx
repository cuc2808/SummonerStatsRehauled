import { Link } from "react-router-dom";
import AccountSummary from "./AccountSummary.jsx";
import AccountRefreshControl from "./AccountRefreshControl.jsx";
import { CompactPlayerStatistics } from "../statistics/PlayerStatistics.jsx";
import styles from "../../styles/UserOverview.module.css";

export default function TrackedAccountCard({ account, entry = {}, onUpdated }) {
  const { details, error } = entry;

  return (
    <li className={styles.trackedAccountItem}>
      {details ? (
        <AccountSummary account={account} details={details} />
      ) : (
        <div className={styles.trackedAccountStatus}>
          <strong>
            {account.gameName}#{account.tagLine}
          </strong>{" "}
          ({account.region.toUpperCase()})
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <p aria-live="polite">Loading account...</p>
          )}
        </div>
      )}
      <div className={styles.accountActions}>
        {(details || error) && (
          <AccountRefreshControl
            account={account}
            expectedPuuid={details?.accountIdentity?.puuid}
            onUpdated={onUpdated}
          />
        )}
        <Link
          className={styles.trackedAccountLink}
          to={`/account/${encodeURIComponent(account.gameName)}/${encodeURIComponent(account.tagLine)}/${encodeURIComponent(account.region)}`}
          aria-label={`View ${account.gameName}#${account.tagLine} (${account.region.toUpperCase()})`}
        >
          View Account
        </Link>
      </div>
      {details && (
        <CompactPlayerStatistics
          data={entry.statistics}
          loading={entry.statisticsLoading}
          error={entry.statisticsError}
          onRetry={() => onUpdated(details)}
        />
      )}
    </li>
  );
}
