import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ProfileContext } from "../components/ProfileContext";
import { SplashPreferencePicker } from "../components/SplashPicker";
import useMainAccountSplash from "../components/useMainAccountSplash";
import RegionOptions from "../components/RegionOptions";
import { findAccountIdentity, riotSearchValues } from "../services/ApiClient";
import styles from "../styles/Profile.module.css";

export default function MainAccountEdit() {
    const { user, profile, loading, error, saveMainAccount, clearMainAccount } = useContext(ProfileContext);
    const splash = useMainAccountSplash(user?.token && profile ? user.token : null);

    return (
        <div className={styles.page}>
            <p className="GoldText">YOUR ACCOUNT</p>
            <h1>Customize Main Account</h1>
            {!user?.token ? (
                <p>Please <Link to="/login">log in</Link> to edit your main account.</p>
            ) : loading ? (
                <p>Loading profile...</p>
            ) : error ? (
                <p role="alert">{error}</p>
            ) : profile && (
                <>
                    <MainAccountForm profile={profile} saveMainAccount={saveMainAccount} clearMainAccount={clearMainAccount} />
                    <SplashPreferencePicker
                        splash={splash.splash}
                        loading={splash.loading}
                        error={splash.error}
                        savedSkinId={profile.mainAccountSplashSkinId}
                        saveSplash={splash.saveSplash}
                        description="Choose the background for your Main Account page. It stays selected if you switch or remove your main account."
                    />
                </>
            )}
        </div>
    );
}

function MainAccountForm({ profile, saveMainAccount, clearMainAccount }) {
    const navigate = useNavigate();
    const account = profile.mainAccount;
    const [riotId, setRiotId] = useState(account ? `${account.gameName}#${account.tagLine}` : "");
    const [region, setRegion] = useState(account?.region?.toUpperCase() || "NA1");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setMessage("");
        let search;
        try {
            search = riotSearchValues(riotId, region);
        } catch (err) {
            setError(err.message);
            return;
        }
        setSaving(true);
        try {
            const identity = await findAccountIdentity(search);
            if (profile.mainAccountPuuid && profile.mainAccountPuuid !== identity.puuid &&
                !window.confirm("Replace your current main account?")) return;
            await saveMainAccount(identity.puuid);
            navigate("/main-account");
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleRemove() {
        if (!window.confirm("Remove your main account from this profile? Your Riot account will not be deleted.")) return;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await clearMainAccount();
            setRiotId("");
            setRegion("NA1");
            setMessage("Main account removed.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.card}>
                <div className={styles.mainAccountFields}>
                    <p className="MutedText">
                        {account ? `Current main account: ${account.gameName}#${account.tagLine} (${account.region.toUpperCase()})` : "No main account selected."}
                    </p>
                    <label htmlFor="main-riot-id">Riot ID</label>
                    <input id="main-riot-id" value={riotId} onChange={(event) => setRiotId(event.target.value)} placeholder="Name#TAG" required />
                    <label htmlFor="main-region">Region</label>
                    <select id="main-region" value={region} onChange={(event) => setRegion(event.target.value)}>
                        <RegionOptions extraRegion={account?.region?.toUpperCase()} />
                    </select>
                    <p className="MutedText">This changes your selected main account, not your Riot account details.</p>
                </div>
            </div>
            {error && <p role="alert">{error}</p>}
            {message && <p role="status">{message}</p>}
            <div className={styles.actions}>
                <button className={styles.button} disabled={saving} type="submit">{saving ? "Saving..." : "Save main account"}</button>
                {profile.mainAccountPuuid && <button className={styles.secondaryButton} disabled={saving} type="button" onClick={handleRemove}>Remove main account</button>}
                <Link to="/main-account">Cancel</Link>
            </div>
        </form>
    );
}
