import styles from "../../styles/Admin.module.css";

export default function AdminUsersTable({
  users,
  total,
  currentUsername,
  offset,
  busy,
  onSelect,
  onPageChange,
}) {
  return (
    <div className={styles.panel}>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <caption>Registered users and their current roles</caption>
          <thead>
            <tr>
              {["ID", "Username", "Display name", "Roles", "Actions"].map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((account) => (
              <tr key={account.id}>
                <td>{account.id}</td>
                <th scope="row">
                  {account.username}
                  {account.username === currentUsername && " (you)"}
                </th>
                <td>{account.displayName || "—"}</td>
                <td>
                  {account.roles.map((role) => (
                    <span className={styles.badge} key={role}>
                      {role}
                    </span>
                  ))}
                </td>
                <td>
                  <button
                    className={styles.danger}
                    disabled={busy || account.username === currentUsername}
                    aria-label={`Delete ${account.username}`}
                    title={
                      account.username === currentUsername
                        ? "You cannot delete your own account"
                        : undefined
                    }
                    onClick={() => onSelect(account)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.actions}>
        <button
          className={styles.button}
          disabled={busy || offset === 0}
          onClick={() => onPageChange(Math.max(0, offset - 25))}
        >
          Previous
        </button>
        <button
          className={styles.button}
          disabled={busy || offset + 25 >= total}
          onClick={() => onPageChange(offset + 25)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
