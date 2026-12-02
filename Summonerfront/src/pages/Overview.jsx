import styles from '../styles/Overview.module.css';
import searchIcon from "../assets/icons/search.svg";

function Overview() {
    return <>
        <div className="overview-page">
            <h1>Overview</h1>
            <p>Welcome {localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user")).username : "Guest"}!</p>
            <p>This is the Overview page.</p>A
            <br />
            <p>Search for a summoner by entering their name and tag in the format "name#tag".</p>
            <form onSubmit={handleSubmit} className="search-form">
                <input type="text" placeholder="name#tag" />
                <button type="submit" className={styles.searchButton}>
                    <img src={searchIcon} alt="Search" />
                </button>
            </form>

        </div>  
    </>
}

export default Overview;