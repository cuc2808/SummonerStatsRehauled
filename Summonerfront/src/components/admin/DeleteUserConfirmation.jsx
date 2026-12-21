import styles from "../../styles/Admin.module.css";

export default function DeleteUserConfirmation({
  target,
  confirmation,
  busy,
  onChange,
  onCancel,
  onConfirm,
}) {
  return (
    <section className={styles.confirm} aria-label="Confirm user deletion">
      <h2>Delete {target.username}?</h2>
      <p>
        This permanently deletes this user and their profile preferences and
        tracked-account list. Shared Riot accounts and match data are retained.
      </p>
      <label>
        Type {target.username} to confirm
        <input
          autoComplete="off"
          value={confirmation}
          onChange={(event) => onChange(event.target.value)}
          disabled={busy}
        />
      </label>
      <div className={styles.actions}>
        <button className={styles.button} disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button
          className={styles.danger}
          disabled={busy || confirmation !== target.username}
          onClick={onConfirm}
        >
          {busy ? "Deleting..." : "Permanently delete user"}
        </button>
      </div>
    </section>
  );
}
