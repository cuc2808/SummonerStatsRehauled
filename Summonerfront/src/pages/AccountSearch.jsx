import styles from "../styles/AccountSearch.module.css";
import searchIcon from "../assets/icons/search.svg";
import Background from "../components/Background";
import RegionOptions from "../components/RegionOptions";
import { useContext, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProfileContext } from "../components/ProfileContext";
import { findAccountApi } from "../services/ApiClient";

export default function AccountSearch() {
    const localStorageWallpaper = localStorage.getItem("user") && (localStorage.getItem("user.selectedWallpaper") || "Ahri_0");
    const navigate = useNavigate();
    const formRef = useRef(null);
    const { user, profile, loading, error: profileError, saveMainAccount, saveTrackedAccount } = useContext(ProfileContext);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    function searchValues() {
        const form = formRef.current;
        const parts = form.elements.riotId.value.split("#");
        const gameName = parts[0]?.trim();
        const tagLine = parts[1]?.trim();
        if (parts.length !== 2 || !gameName || !tagLine) {
            throw new Error("Enter a Riot ID in the format name#tag.");
        }
        return { gameName, tagLine, region: form.elements.region.value };
    }

    function onSearchSubmit(event) {
        event.preventDefault();
        setError("");
        setMessage("");
        try {
            const { gameName, tagLine, region } = searchValues();
            navigate(`/account/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}/${encodeURIComponent(region)}`);
        } catch (err) {
            setError(err.message);
        }
    }

    async function addAccount(type) {
        setError("");
        setMessage("");
        let search;
        try {
            search = searchValues();
        } catch (err) {
            setError(err.message);
            return;
        }
        setSaving(true);
        try {
            const response = await findAccountApi(search.gameName, search.tagLine, search.region);
            if (!response.ok) {
                throw new Error(response.status === 404 ? "Account not found." : `Could not find the account (HTTP ${response.status}).`);
            }
            const { accountIdentity } = await response.json();
            if (!accountIdentity?.puuid || !accountIdentity.gameName || !accountIdentity.tagLine || !accountIdentity.region) {
                throw new Error("The account response is missing identity information.");
            }
            if (type === "main") {
                if (profile.mainAccountPuuid && profile.mainAccountPuuid !== accountIdentity.puuid &&
                    !window.confirm("Replace your current main account?")) return;
                await saveMainAccount(accountIdentity.puuid);
                setMessage("Main account saved.");
            } else {
                await saveTrackedAccount({
                    gameName: accountIdentity.gameName,
                    tagLine: accountIdentity.tagLine,
                    region: accountIdentity.region,
                });
                setMessage("Account added to tracked accounts.");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className={`layer-container ${styles.clipBackground}`}>
        <div className="layer-back">
            {localStorageWallpaper && (
                <Background imageName={localStorageWallpaper} />
            )}
        </div>
        <div className="layer-front">
        <div className={styles.accountSearchPage}>
            <p className="GoldText">SEARCH AND LOOKUP</p>
            <h1>Looking for your League account?</h1>
            <p className="MutedText">Look up your League of Legends account to view your stats and progress.</p>
            <form ref={formRef} className={styles.accountSearchForm} onSubmit={onSearchSubmit}>
                <img
                    className={styles.accountSearchIcon}
                    src={searchIcon}
                    alt=""
                    aria-hidden="true"
                />
                <div className={styles.searchContent}>
                    <p className={`${styles.accountSearchSearchHeading} ${styles.searchLabel}`}>
                        Search Riot ID
                    </p>
                    <div className={styles.searchInput}>
                        <input type="text" name="riotId" placeholder="Enter your summoner name" />
                    </div>
                </div>
                <div className={styles.submitButtonContainer}>
                    <select id="region" name="region" aria-label="Region">
                        <RegionOptions />
                    </select>
                    <button className={styles.searchButton} type="submit">
                        <span>Search Account</span>
                        <span aria-hidden="true">→</span>
                    </button>
                </div>
            </form>
            <p className="MutedText">Use your Riot ID + tagline, e.g. Hide On Bush #KR1</p>
            {user?.token && (
                <div className={styles.accountActions}>
                    <button type="button" disabled={saving || loading || !profile} onClick={() => addAccount("main")}>Add Main Account</button>
                    <button type="button" disabled={saving || loading || !profile} onClick={() => addAccount("tracked")}>Add Tracked Account</button>
                </div>
            )}
            {user?.token && profileError && <p role="alert">{profileError}</p>}
            {error && <p role="alert">{error}</p>}
            {message && <p role="status">{message}</p>}
        </div>
        </div>
        </div>
    );
}