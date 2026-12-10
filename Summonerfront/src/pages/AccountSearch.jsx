import styles from "../styles/AccountSearch.module.css";
import searchIcon from "../assets/icons/search.svg";
import Background from "../components/Background";

export default function AccountSearch() {
    const localStorageWallpaper = localStorage.getItem("user") && (localStorage.getItem("user.selectedWallpaper") || "Ahri_0");
    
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
            <form className={styles.accountSearchForm}>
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
                        <option value="na">NA</option>
                        <option value="euw">EUW</option>
                        <option value="eune">EUNE</option>
                        <option value="kr">KR</option>
                        <option value="jp">JP</option>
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