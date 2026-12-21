import styles from "../styles/AccountSearch.module.css";
import searchIcon from "../assets/icons/search.svg";
import Background from "../components/common/Background.jsx";
import RegionOptions from "../components/common/RegionOptions.jsx";
import { useContext, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProfileContext } from "../context/ProfileContext.js";
import { findAccountIdentity } from "../api/accountApi.js";
import { riotSearchValues } from "../utils/accountIdentity.js";

export default function AccountSearch({ compact = false }) {
  const navigate = useNavigate();
  const formRef = useRef(null);
  const {
    user,
    profile,
    loading,
    error: profileError,
    saveMainAccount,
    saveTrackedAccount,
    splash,
    splashError,
  } = useContext(ProfileContext);
  const wallpaper =
    user?.token &&
    (splash
      ? `${splash.championId}_${splash.num}`
      : localStorage.getItem("user.selectedWallpaper") || "Ahri_0");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function searchValues() {
    const form = formRef.current;
    return riotSearchValues(form.elements.riotId.value, form.elements.region.value);
  }

  function onSearchSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const { gameName, tagLine, region } = searchValues();
      navigate(
        `/account/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}/${encodeURIComponent(region)}`,
      );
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
      const accountIdentity = await findAccountIdentity(search);
      if (type === "main") {
        if (
          profile.mainAccountPuuid &&
          profile.mainAccountPuuid !== accountIdentity.puuid &&
          !window.confirm("Replace your current main account?")
        )
          return;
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
        {wallpaper && <Background imageName={wallpaper} />}
      </div>
      <div className="layer-front">
        <div
          className={`${styles.accountSearchPage} ${compact ? styles.compactSearch : ""}`}
        >
          {!compact && <p className="GoldText">SEARCH AND LOOKUP</p>}
          <h1>
            {compact ? "Find your League account." : "Looking for your League account?"}
          </h1>
          {!compact && (
            <p className="MutedText">
              Look up your League of Legends account to view your stats and progress.
            </p>
          )}
          <form
            ref={formRef}
            className={styles.accountSearchForm}
            onSubmit={onSearchSubmit}
          >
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
                <input
                  type="text"
                  name="riotId"
                  aria-label="Riot ID"
                  placeholder="Name#TAG"
                />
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
          <p className="MutedText">Use your Riot ID with tagline, e.g. Name#TAG.</p>
          {user?.token && (
            <div className={styles.accountActions}>
              <button
                type="button"
                disabled={saving || loading || !profile}
                onClick={() => addAccount("main")}
              >
                Add Main Account
              </button>
              <button
                type="button"
                disabled={saving || loading || !profile}
                onClick={() => addAccount("tracked")}
              >
                Add Tracked Account
              </button>
            </div>
          )}
          {user?.token && profileError && <p role="alert">{profileError}</p>}
          {user?.token && splashError && <p role="alert">{splashError}</p>}
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
        </div>
      </div>
    </div>
  );
}
