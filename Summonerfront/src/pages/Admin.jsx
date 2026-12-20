import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ProfileContext } from "../components/ProfileContext";
import { adminRequest } from "../services/AdminApi";
import styles from "../styles/Admin.module.css";

export default function Admin() {
    const { user } = useContext(ProfileContext);
    const [offset, setOffset] = useState(0);
    const [revision, setRevision] = useState(0);
    const [state, setState] = useState(null);
    const [selected, setSelected] = useState(null);
    const [confirmation, setConfirmation] = useState("");
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState("");
    useEffect(() => {
        if (!user?.token) return;
        const controller = new AbortController();
        async function load() {
            try {
                const session = await adminRequest(user.token, "/session", { signal: controller.signal });
                const data = await adminRequest(user.token, `/users?offset=${offset}&limit=25`, { signal: controller.signal });
                if (!controller.signal.aborted) setState({ token: user.token, offset, revision, data, session });
            } catch (error) {
                if (!controller.signal.aborted) setState({ token: user.token, offset, revision, error: error.message });
            }
        }
        load();
        return () => controller.abort();
    }, [user, offset, revision]);
    if (!user?.token) return <p>Please <Link to="/login">log in</Link> with an administrator account.</p>;
    const current = state?.token === user.token && state.offset === offset && state.revision === revision ? state : null;
    const target = selected?.token === user.token && current?.data ? selected.account : null;
    async function remove() {
        if (!target || busy || confirmation !== target.username) return;
        setBusy(true); setNotice("");
        try {
            await adminRequest(user.token, `/users/${target.id}`, { method: "DELETE", body: JSON.stringify({ username: confirmation }) });
            setSelected(null); setConfirmation(""); setNotice("User deleted successfully.");
            if (current.data.users.length === 1 && offset > 0) setOffset(n => Math.max(0, n - 25));
            setRevision(n => n + 1);
        } catch (error) {
            setNotice(error.message);
            if (error.status === 401 || error.status === 403) {
                setSelected(null); setState({ token: user.token, offset, revision, error: error.message });
            }
        }
        finally { setBusy(false); }
    }
    return <section className={styles.page}>
        <header className={styles.heading}><div><p className="GoldText">ADMINISTRATION</p><h1>User management</h1></div>
            {current?.data && <p>{current.data.total} registered users</p>}
        </header>
        {notice && <p role="status">{notice}</p>}
        {!current ? <p role="status">Verifying administrator access...</p> : current.error ? <div role="alert" className={styles.error}><p>{current.error}</p><button className={styles.button} onClick={() => setRevision(n => n + 1)}>Retry verification</button></div> : <>
            {target && <section className={styles.confirm} aria-label="Confirm user deletion">
                <h2>Delete {target.username}?</h2>
                <p>This permanently deletes this user and their profile preferences and tracked-account list. Shared Riot accounts and match data are retained.</p>
                <label>Type {target.username} to confirm<input autoComplete="off" value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={busy} /></label>
                <div className={styles.actions}><button className={styles.button} disabled={busy} onClick={() => { setSelected(null); setConfirmation(""); }}>Cancel</button>
                    <button className={styles.danger} disabled={busy || confirmation !== target.username} onClick={remove}>{busy ? "Deleting..." : "Permanently delete user"}</button></div>
            </section>}
            <div className={styles.panel}><div className={styles.scroll}><table className={styles.table}>
                <caption>Registered users and their current roles</caption><thead><tr>{["ID", "Username", "Display name", "Roles", "Actions"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
                <tbody>{current.data.users.map(account => <tr key={account.id}><td>{account.id}</td><th scope="row">{account.username}{account.username === current.session.username && " (you)"}</th><td>{account.displayName || "—"}</td>
                    <td>{account.roles.map(role => <span className={styles.badge} key={role}>{role}</span>)}</td>
                    <td><button className={styles.danger} disabled={busy || account.username === current.session.username} aria-label={`Delete ${account.username}`} title={account.username === current.session.username ? "You cannot delete your own account" : undefined} onClick={() => { setSelected({ token: user.token, account }); setConfirmation(""); setNotice(""); }}>Delete</button></td></tr>)}</tbody>
            </table></div>
            <div className={styles.actions}><button className={styles.button} disabled={busy || offset === 0} onClick={() => { setSelected(null); setOffset(n => Math.max(0, n - 25)); }}>Previous</button>
                <button className={styles.button} disabled={busy || offset + 25 >= current.data.total} onClick={() => { setSelected(null); setOffset(n => n + 25); }}>Next</button></div></div>
        </>}
    </section>;
}
