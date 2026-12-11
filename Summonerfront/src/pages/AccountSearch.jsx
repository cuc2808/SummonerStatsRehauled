import styles from "../styles/AccountSearch.module.css";
import searchIcon from "../assets/icons/search.svg";
import Background from "../components/Background";
import RegionOptions from "../components/RegionOptions";

import { useNavigate } from "react-router-dom";

export default function AccountSearch() {
    const localStorageWallpaper = localStorage.getItem("user") && (localStorage.getItem("user.selectedWallpaper") || "Ahri_0");
    const navigate = useNavigate();
    
    function onSearchSubmit(event) {
        event.preventDefault();
        const form = event.target;
        const summonerNameAndTag = form[0].value;
        const summonerName = summonerNameAndTag.split('#')[0];
        const summonerTag = summonerNameAndTag.split('#')[1];
        const summonerRegion = form[1].value;

        navigate(`/account/${encodeURIComponent(summonerName)}/${encodeURIComponent(summonerTag)}/${encodeURIComponent(summonerRegion)}`);
    }

    const handleSubmit = onSearchSubmit;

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
            <form className={styles.accountSearchForm} onSubmit={handleSubmit}>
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
                        <input type="text" placeholder="Enter your summoner name" />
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
        </div>
        </div>
        </div>
    );
}