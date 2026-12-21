import { useContext } from "react";
import { ProfileContext } from "../context/ProfileContext.js";
import useOverviewAccounts from "../hooks/useOverviewAccounts.js";
import ProfileSummaryCard from "../components/accounts/ProfileSummaryCard.jsx";
import MainAccountSection from "../components/accounts/MainAccountSection.jsx";
import TrackedAccounts from "../components/accounts/TrackedAccounts.jsx";
import styles from "../styles/UserOverview.module.css";

export default function UserOverview() {
  const { user, profile, loading, error, splashError } = useContext(ProfileContext);
  const username = user?.username || "User";
  const mainAccount = profile?.mainAccount;
  const trackedAccounts = profile?.trackedAccounts || [];
  const accounts = trackedAccounts.map((account) => ({ account }));
  if (mainAccount)
    accounts.unshift({ account: mainAccount, expectedPuuid: profile.mainAccountPuuid });
  const { entries, updateAccount } = useOverviewAccounts(accounts, user?.username);

  return (
    <div className="layer-front">
      <div className={styles.accountSearchPage}>
        <p className="GoldText">OVERVIEW</p>
        <h1>Welcome {profile?.displayName || username}</h1>
        <p className="MutedText">
          Scout your progress and manage your profile, main account, and tracked accounts.
        </p>
        {error && <p role="alert">{error}</p>}
        {splashError && <p role="alert">{splashError}</p>}
        <ProfileSummaryCard
          profile={profile}
          username={username}
          loading={loading}
          error={error}
        />
        <br />
        <p className="GoldText">MAIN ACCOUNT</p>
        <br />
        <MainAccountSection
          profile={profile}
          loading={loading}
          error={error}
          entries={entries}
          onUpdated={updateAccount}
        />
        <TrackedAccounts
          accounts={trackedAccounts}
          loading={loading}
          entries={entries}
          onUpdated={updateAccount}
        />
      </div>
    </div>
  );
}
