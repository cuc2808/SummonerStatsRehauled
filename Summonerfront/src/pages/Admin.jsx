import AdminUsersTable from "../components/admin/AdminUsersTable.jsx";
import DeleteUserConfirmation from "../components/admin/DeleteUserConfirmation.jsx";
import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ProfileContext } from "../context/ProfileContext.js";
import { adminRequest } from "../api/adminApi.js";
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
        const session = await adminRequest(user.token, "/session", {
          signal: controller.signal,
        });
        const data = await adminRequest(user.token, `/users?offset=${offset}&limit=25`, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted)
          setState({ token: user.token, offset, revision, data, session });
      } catch (error) {
        if (!controller.signal.aborted)
          setState({ token: user.token, offset, revision, error: error.message });
      }
    }
    load();
    return () => controller.abort();
  }, [user, offset, revision]);
  if (!user?.token)
    return (
      <p>
        Please <Link to="/login">log in</Link> with an administrator account.
      </p>
    );
  const current =
    state?.token === user.token && state.offset === offset && state.revision === revision
      ? state
      : null;
  const target =
    selected?.token === user.token && current?.data ? selected.account : null;
  async function remove() {
    if (!target || busy || confirmation !== target.username) return;
    setBusy(true);
    setNotice("");
    try {
      await adminRequest(user.token, `/users/${target.id}`, {
        method: "DELETE",
        body: JSON.stringify({ username: confirmation }),
      });
      setSelected(null);
      setConfirmation("");
      setNotice("User deleted successfully.");
      if (current.data.users.length === 1 && offset > 0)
        setOffset((n) => Math.max(0, n - 25));
      setRevision((n) => n + 1);
    } catch (error) {
      setNotice(error.message);
      if (error.status === 401 || error.status === 403) {
        setSelected(null);
        setState({ token: user.token, offset, revision, error: error.message });
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className="GoldText">ADMINISTRATION</p>
          <h1>User management</h1>
        </div>
        {current?.data && <p>{current.data.total} registered users</p>}
      </header>
      {notice && <p role="status">{notice}</p>}
      {!current ? (
        <p role="status">Verifying administrator access...</p>
      ) : current.error ? (
        <div role="alert" className={styles.error}>
          <p>{current.error}</p>
          <button className={styles.button} onClick={() => setRevision((n) => n + 1)}>
            Retry verification
          </button>
        </div>
      ) : (
        <>
          {target && (
            <DeleteUserConfirmation
              target={target}
              confirmation={confirmation}
              busy={busy}
              onChange={setConfirmation}
              onCancel={() => {
                setSelected(null);
                setConfirmation("");
              }}
              onConfirm={remove}
            />
          )}
          <AdminUsersTable
            users={current.data.users}
            total={current.data.total}
            currentUsername={current.session.username}
            offset={offset}
            busy={busy}
            onSelect={(account) => {
              setSelected({ token: user.token, account });
              setConfirmation("");
              setNotice("");
            }}
            onPageChange={(page) => {
              setSelected(null);
              setOffset(page);
            }}
          />
        </>
      )}
    </section>
  );
}
