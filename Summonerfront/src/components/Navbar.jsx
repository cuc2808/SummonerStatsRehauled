import { adminRequest } from "../services/AdminApi";
import logo from "../assets/logo.svg";
import userIcon from "../assets/icons/user.svg";
import { useState, useEffect, useRef, useContext } from "react";
import { NavLink } from "react-router-dom";
import styles from "../styles/Navbar.module.css";
import { ProfileContext, profileIconUrl } from "./ProfileContext";

function Navbar() {
    const { user } = useContext(ProfileContext);

        return (
        <header className={styles.navbar}>
            <a href="/" className={styles.logo}>
                <img className={styles.logoImg} src={logo} alt="Summoner Stats" />
            </a>

            <nav className={styles.navLinks}>
                <NavLink to="/">Overview</NavLink>
                <NavLink to="/champions">Champions</NavLink>
                <NavLink to="/leaderboards">Leaderboards</NavLink>
                <NavLink to="/community">Community</NavLink>
            </nav>
            <div className={styles.navAccount}>
                {user?.token ? (
                    <ProfileDropdown />
                ) : (
                    <NavLink className={styles.loginLink} to="/login">Login</NavLink>
                )}
            </div>
        </header>
    );
}

export default Navbar;

function ProfileDropdown() {
    const { user, profile } = useContext(ProfileContext);
    const [isOpen, setIsOpen] = useState(false);
    const [adminToken, setAdminToken] = useState(null);
    useEffect(() => {
        if (!user?.token) return;
        const controller = new AbortController();
        adminRequest(user.token, "/session", { signal: controller.signal }).then(
            () => { if (!controller.signal.aborted) setAdminToken(user.token); },
            () => { if (!controller.signal.aborted) setAdminToken(null); },
        );
        return () => controller.abort();
    }, [user]);
    const dropdownRef = useRef(null);

    const toggleDropdown = () => {
        setIsOpen(!isOpen);
    };

    const handleClickOutside = (event) => {
        if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
            setIsOpen(false);
        }
    };

    useEffect(() => {
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    return (
        <div className={styles.profileDropdown} ref={dropdownRef}>
            <button
                className={styles.profileButton}
                type="button"
                onClick={toggleDropdown}
                aria-expanded={isOpen}
            >
                <img
                    className={styles.profileIcon}
                    src={profile?.profilePicId != null ? profileIconUrl(profile.profilePicId) : userIcon}
                    onError={(event) => { event.currentTarget.src = userIcon; }}
                    alt=""
                    aria-hidden="true"
                />
                <span>{profile?.displayName || user?.username || "Profile"}</span>
            </button>
            {isOpen && (
                <ul className={styles.dropdownMenu}>
                    <li><NavLink to="/profile">Profile</NavLink></li>
                    <li><NavLink to="/settings">Settings</NavLink></li>
                    {adminToken === user?.token && <li><NavLink to="/admin">Administration</NavLink></li>}
                    <li><button type="button" onClick={async () => {
                        await fetch("/api/auth/logout", { method: "POST" });
                        localStorage.removeItem("user");
                        window.location.href = "/";
                    }}>Logout</button></li>
                </ul>
            )}
        </div>
    );
}