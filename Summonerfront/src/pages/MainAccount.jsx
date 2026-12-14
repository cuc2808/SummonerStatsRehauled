import { useContext } from "react";
import { Link } from "react-router-dom";
import { ProfileContext } from "../components/ProfileContext";

export default function MainAccount() {
    const { user, profile, loading, error } = useContext(ProfileContext);
    const account = profile?.mainAccount;

    return (
        <div>
            <h1>Main Account</h1>
            {!user?.token ? (
                <p>Please <Link to="/login">log in</Link> to view your main account.</p>
            ) : loading ? (
                <p>Loading main account...</p>
            ) : error ? (
                <p role="alert">{error}</p>
            ) : account ? (
                <>
                    <p>{account.gameName}#{account.tagLine} ({account.region.toUpperCase()})</p>
                    <Link to={`/account/${encodeURIComponent(account.gameName)}/${encodeURIComponent(account.tagLine)}/${encodeURIComponent(account.region)}`}>View account</Link>
                </>
            ) : (
                <p>No main account selected. Add one from <Link to="/account-search">Account Search</Link>.</p>
            )}
        </div>
    );
}
