import { useContext } from "react";
import { Link } from "react-router-dom";
import { profileIconUrl } from "../utils/imageUrls.js";
import { ProfileContext } from "../context/ProfileContext.js";
import userIcon from "../assets/icons/user.svg";
import styles from "../styles/Profile.module.css";

export default function Profile() {
  const { user, profile, loading, error } = useContext(ProfileContext);

  return (
    <div className={styles.page}>
      <p className="GoldText">YOUR ACCOUNT</p>
      <h1>Profile</h1>
      {!user?.token ? (
        <p>
          Please <Link to="/login">log in</Link> to view your profile.
        </p>
      ) : loading ? (
        <p>Loading profile...</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        profile && (
          <section className={styles.card}>
            <img
              className={styles.avatar}
              src={
                profile.profilePicId != null
                  ? profileIconUrl(profile.profilePicId)
                  : userIcon
              }
              onError={(event) => {
                event.currentTarget.src = userIcon;
              }}
              alt=""
            />
            <div className={styles.details}>
              <h2>{profile.displayName || profile.username}</h2>
              <p className="MutedText">@{profile.username}</p>
            </div>
            <Link className={styles.button} to="/profile/edit">
              Edit Profile
            </Link>
          </section>
        )
      )}
    </div>
  );
}
