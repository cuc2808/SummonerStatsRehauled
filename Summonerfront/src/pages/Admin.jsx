import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ProfileContext } from "../components/ProfileContext";

export default function Admin() {
    const { user } = useContext(ProfileContext);
    const [offset, setOffset] = useState(0);
    const [state, setState] = useState(null);
    useEffect(() => {
        if (!user?.token) return;
        const controller = new AbortController();
        fetch(`/api/admin/users?offset=${offset}&limit=25`, { signal: controller.signal, headers: { Authorization: `Bearer ${user.token}` } })
            .then(async response => {
                if (!response.ok) throw new Error(response.status === 403 ? "Administrator access is required." : response.status === 401 ? "Please log in again." : "Could not load users.");
                return response.json();
            }).then(data => { if (!controller.signal.aborted) setState({ offset, data }); })
            .catch(error => { if (!controller.signal.aborted) setState({ offset, error: error.message }); });
        return () => controller.abort();
    }, [user, offset]);
    if (!user?.token) return <p>Please <Link to="/login">log in</Link> with an administrator account.</p>;
    const current = state?.offset === offset ? state : null;
    return <section><h1>User administration</h1>
        {!current ? <p role="status">Loading users...</p> : current.error ? <p role="alert">{current.error}</p> : <>
            <p>{current.data.total} registered users</p>
            <div style={{ overflowX: "auto" }}><table><caption>Registered users and their roles</caption><thead><tr>{["ID", "Username", "Display name", "Roles"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
                <tbody>{current.data.users.map(account => <tr key={account.id}><td>{account.id}</td><th scope="row">{account.username}</th><td>{account.displayName || "—"}</td><td>{account.roles.join(", ")}</td></tr>)}</tbody></table></div>
            <button disabled={offset === 0} onClick={() => setOffset(n => Math.max(0, n - 25))}>Previous</button>
            <button disabled={offset + 25 >= current.data.total} onClick={() => setOffset(n => n + 25)}>Next</button>
        </>}
    </section>;
}
