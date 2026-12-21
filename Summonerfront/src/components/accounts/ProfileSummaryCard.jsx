import { profileIconUrl } from "../../utils/imageUrls.js";
import useFitText from "../../hooks/useFitText.js";
import styles from "../../styles/UserOverview.module.css";

export default function ProfileSummaryCard({
  profile,
  username,
  loading: profileLoading,
  error: profileError,
}) {
  const displayName = profile?.displayName || "";
  const userIcon =
    profile?.profilePicId != null ? profileIconUrl(profile.profilePicId) : "";
  const mainAccountName = profile?.mainAccount?.gameName || null;
  const trackedAccounts = profile?.trackedAccounts || [];
  const nameRef = useFitText(displayName || username);
  return (
    <section className={styles.profileCard} aria-label="User profile">
      <div className={styles.userInfo}>
        <div className={styles.profileAvatar} aria-hidden="true">
          {userIcon ? <img src={userIcon} alt="" /> : username.charAt(0).toUpperCase()}
        </div>
        <div>
          <h2 ref={nameRef}>{displayName || username}</h2>
          <p className="MutedText">Stat profile · {username}</p>
        </div>
      </div>
      <div className={styles.accountColumns}>
        <div className={styles.accountColumn}>
          <p className="GoldText">MAIN ACCOUNT</p>
          <p>
            {profileLoading
              ? "Loading..."
              : profileError
                ? "Unavailable"
                : mainAccountName || (profile?.mainAccountPuuid ? "Unavailable" : "None")}
          </p>
        </div>
        <div className={styles.accountColumn}>
          <p className="MutedText">TRACKED ACCOUNTS</p>
          <p>
            {profileLoading
              ? "Loading..."
              : profileError
                ? "Unavailable"
                : trackedAccounts.length}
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
  );
}
