import { Link } from "react-router-dom";
import AccountSummary from "./AccountSummary.jsx";
import AccountRefreshControl from "./AccountRefreshControl.jsx";
import { CompactPlayerStatistics } from "../statistics/PlayerStatistics.jsx";
import styles from "../../styles/UserOverview.module.css";

export default function MainAccountCard({ account, puuid, entry = {}, onUpdated }) {
  const { details, error } = entry;

  if (!details && !error)
    return (
      <section className={styles.mainAccountCard} aria-live="polite">
        Loading main account...
      </section>
    );

  return (
    <section className={styles.mainAccountCard}>
      {details ? (
        <AccountSummary account={account} details={details} />
      ) : (
        <p role="alert">{error}</p>
      )}
      <div className={styles.accountActions}>
        <AccountRefreshControl
          account={account}
          expectedPuuid={puuid}
          onUpdated={onUpdated}
        />
        <Link className={styles.MainAccountButton} to="/main-account">
          View Main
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
    </section>
  );
}
