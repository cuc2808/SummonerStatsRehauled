import styles from '../styles/Overview.css';

function Overview() {
    return <>
        <div className="overview-page">
            <h1>Overview</h1>
            <p>Welcome {localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user")).username : "Guest"}!</p>
            <p>This is the Overview page.</p>
        </div>  
    </>
}

export default Overview;