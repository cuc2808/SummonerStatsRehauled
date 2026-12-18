import { useEffect, useRef, useState } from "react";
import { refreshAccount } from "../services/AccountRefresh";
import styles from "../styles/AccountRefresh.module.css";

export default function AccountRefreshControl({ account, expectedPuuid, onUpdated }) {
    const request = useRef(null);
    const [updating, setUpdating] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => () => request.current?.abort(), [account.gameName, account.tagLine, account.region]);

    async function update() {
        if (request.current) return;
        const controller = new AbortController();
        request.current = controller;
        setUpdating(true);
        setError("");
        setMessage("");
        try {
            const data = await refreshAccount(account, expectedPuuid, controller.signal);
            if (!controller.signal.aborted) {
                onUpdated(data);
                setMessage("Account data updated.");
            }
        } catch (error) {
            if (!controller.signal.aborted) setError(error.message);
        } finally {
            if (request.current === controller) request.current = null;
            if (!controller.signal.aborted) setUpdating(false);
        }
    }

    return (
        <div className={styles.control}>
            <button type="button" className={styles.button} onClick={update} disabled={updating} aria-busy={updating}
                    aria-label={`Refresh ${account.gameName}#${account.tagLine} (${account.region.toUpperCase()})`}>
                <span aria-hidden="true">↻</span> {updating ? "Updating..." : "Refresh data"}
            </button>
            {error && <p className={styles.error} role="alert">{error}</p>}
            {message && <p className={styles.message} role="status">{message}</p>}
        </div>
    );
}
