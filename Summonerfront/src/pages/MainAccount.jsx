import { useContext } from "react";
import { Link } from "react-router-dom";
import { ProfileContext } from "../components/ProfileContext";
import AccountPage from "./AccountPage";
import useMainAccountSplash from "../components/useMainAccountSplash";
import styles from "../styles/Profile.module.css";

export default function MainAccount() {
    const { user, profile, loading, error } = useContext(ProfileContext);
    const account = profile?.mainAccount;
    const mainSplash = useMainAccountSplash(account && profile?.mainAccountPuuid ? user?.token : null);

    if (user?.token && !loading && !error && account && profile.mainAccountPuuid) {
        if (mainSplash.loading) return <p>Loading main account...</p>;
        return (
            <>
                {mainSplash.error && <p role="alert">{mainSplash.error}</p>}
                {!mainSplash.error && !mainSplash.splash && profile.mainAccountSplashSkinId && (
                    <p role="alert">Your saved main account splash art is no longer available.</p>
                )}
                <AccountPage mainAccount={account} mainAccountPuuid={profile.mainAccountPuuid} mainSplash={mainSplash.splash} />
                <div className={styles.mainAccountEditLink}>
                    <Link className={styles.button} to="/main-account/edit">Edit Main Account</Link>
                </div>
            </>
        );
    }
    return (
        <div>
            <h1>Main Account</h1>
            {!user?.token ? (
                <p>Please <Link to="/login">log in</Link> to view your main account.</p>
            ) : loading ? (
                <p>Loading main account...</p>
            ) : error ? (
                <p role="alert">{error}</p>
            ) : account || profile?.mainAccountPuuid ? (
                <p role="alert">Your saved main account could not be found.</p>
            ) : (
                <p>No main account selected. Add one from <Link to="/main-account/edit">Customize Main Account</Link>.</p>
            )}
        </div>
    );
}
