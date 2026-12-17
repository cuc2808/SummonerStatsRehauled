import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ProfileContext, profileIconUrl } from "../components/ProfileContext";
import userIcon from "../assets/icons/user.svg";
import styles from "../styles/Profile.module.css";
import SplashPicker from "../components/SplashPicker";

const iconIds = Array.from({ length: 30 }, (_, index) => String(index));

export default function EditProfile() {
    const { user, profile, loading, error, saveProfile } = useContext(ProfileContext);

    return (
        <div className={styles.page}>
            <p className="GoldText">YOUR ACCOUNT</p>
            <h1>Edit Profile</h1>
            {!user?.token ? (
                <p>Please <Link to="/login">log in</Link> to edit your profile.</p>
            ) : loading ? (
                <p>Loading profile...</p>
            ) : error ? (
                <p role="alert">{error}</p>
            ) : profile && (
                <>
                    <ProfileForm profile={profile} saveProfile={saveProfile} />
                    <SplashPicker />
                </>
            )}
        </div>
    );
}

function ProfileForm({ profile, saveProfile }) {
    const navigate = useNavigate();
    const [displayName, setDisplayName] = useState(profile.displayName || profile.username);
    const [selectedIcon, setSelectedIcon] = useState(profile.profilePicId);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const icons = selectedIcon != null && !iconIds.includes(selectedIcon)
        ? [selectedIcon, ...iconIds] : iconIds;

    async function handleSubmit(event) {
        event.preventDefault();
        if (!displayName.trim()) {
            setError("Please enter a display name.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            await saveProfile(displayName.trim(), selectedIcon);
            navigate("/profile");
        } catch (err) {
            setError(err.message);
            setSaving(false);
        }
    }

    return (
        <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.card}>
                <img className={styles.avatar} src={selectedIcon != null ? profileIconUrl(selectedIcon) : userIcon} onError={(event) => { event.currentTarget.src = userIcon; }} alt="" />
                <div className={styles.details}>
                    <label htmlFor="displayName">Display name</label>
                    <input id="displayName" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={32} required />
                    <p className="MutedText">Your login username stays the same.</p>
                </div>
            </div>
            <fieldset className={styles.iconPicker}>
                <legend>Choose a Riot profile icon</legend>
                <div className={styles.iconGrid}>
                    <label className={styles.iconOption}>
                        <input type="radio" name="profileIcon" checked={selectedIcon === null} onChange={() => setSelectedIcon(null)} />
                        <img src={userIcon} alt="Default icon" />
                    </label>
                    {icons.map((id) => (
                        <label className={styles.iconOption} key={id}>
                            <input type="radio" name="profileIcon" checked={selectedIcon === id} onChange={() => setSelectedIcon(id)} />
                            <img src={profileIconUrl(id)} alt={`Riot icon ${id}`} />
                        </label>
                    ))}
                </div>
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <div className={styles.actions}>
                <button className={styles.button} disabled={saving} type="submit">{saving ? "Saving..." : "Save changes"}</button>
                <Link to="/profile">Cancel</Link>
            </div>
        </form>
    );
}
