import logo from "../assets/logo.svg";
import userIcon from "../assets/icons/user.svg";
import { useState, useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import styles from "../styles/Navbar.module.css";

function Navbar() {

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
                {localStorage.getItem("user") ? (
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
    const [isOpen, setIsOpen] = useState(false);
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
                    src={userIcon}
                    alt=""
                    aria-hidden="true"
                />
                <span>{JSON.parse(localStorage.getItem("user")).username || "Profile"}</span>
            </button>
            {isOpen && (
                <ul className={styles.dropdownMenu}>
                    <li><NavLink to="/profile">Profile</NavLink></li>
                    <li><NavLink to="/league-main-account">Main Account</NavLink></li>
                    <li><NavLink to="/settings">Settings</NavLink></li>
                    <li><button type="button" onClick={() => {
                        localStorage.removeItem("user");
                        window.location.href = "/";
                    }}>Logout</button></li>
                </ul>
            )}
        </div>
    );
}