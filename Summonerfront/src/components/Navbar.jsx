import logo from "../assets/logo.svg";
import { useState, useEffect, useRef } from "react";
//import { getChampionIcon } from "../services/riotApi";
import { NavLink } from "react-router-dom";

function Navbar() {

        return (
        <header className="navbar">
            <a href="/" className="logo">
                <img src={logo} alt="Summoner Stats" />
            </a>

            <nav className="nav-links">
                <NavLink to="/">Overview</NavLink>
                <NavLink to="/champions">Champions</NavLink>
                <NavLink to="/leaderboards">Leaderboards</NavLink>
                <NavLink to="/community">Community</NavLink>
            </nav>
            {localStorage.getItem("user") ? <ProfileDropdown /> : (
                <>
                    <NavLink to="/login">Login</NavLink>
                </>
            )}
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
        <div className="profile-dropdown" ref={dropdownRef}>
            <button onClick={toggleDropdown}>
                {JSON.parse(localStorage.getItem("user")).username || "Profile"}
            </button>
            {isOpen && (
                <ul className="dropdown-menu">
                    <li><NavLink to="/profile">Profile</NavLink></li>
                    <NavLink to="/league-main-account">Main Account</NavLink>
                    <li><NavLink to="/settings">Settings</NavLink></li>
                    <li><button onClick={() => {
                        localStorage.removeItem("user");
                        window.location.href = "/";
                    }}>Logout</button></li>
                </ul>
            )}
        </div>
    );
}