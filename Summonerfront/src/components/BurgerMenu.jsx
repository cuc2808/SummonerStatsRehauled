import React from "react";
import { NavLink } from "react-router-dom";
import { useState } from "react";
import { useEffect } from "react";
import styles from "../styles/BurgerMenu.module.css";

const pageNames = {
    "/": "Overview",
    "/champions": "Champions",
    "/leaderboards": "Leaderboards",
    "/community": "Community",
    "/profile": "Profile",
    "/settings": "Settings",
};


function BurgerMenu({ location }) {
    const [isOpen, setIsOpen] = useState(true);

    const toggleBurgerMenu = () => {
        setIsOpen(!isOpen);
    };

    const menuItems = {
        "/": [{label: "Home", to: "/"}, {label: "Main Account", to: "/main-account"}, {label: "Tracked Accounts", to: "/tracked-accounts"}],
        "/champions": [{label: "Champion List", to: "/champions/list"}, {label: "Champion TierList", to: "/champions/tierlist"}],
        "/leaderboards": [{label: "Challenger Leaderboards", to: "/leaderboards/challenger"}, {label: "Friend Leaderboards", to: "/leaderboards/friends"}, {label: "Your League", to: "/leaderboards/own-league"}],
        "/community": [{label: "Forums", to: "/community/forums"}, {label: "Events", to: "/community/events"}, {label: "Guides", to: "/community/guides"}],
        "/profile": [{label: "Overview", to: "/profile/overview"}, {label: "Edit Profile", to: "/profile/edit"}, {label: "Account Settings", to: "/profile/settings"}],
        "/league-main-account": [{label: "Main Account Overview", to: "/league-main-account"}, {label: "Edit Main Account", to: "/league-main-account/edit"}, {label: "Tracked Accounts", to: "/tracked-lol-accounts"}],
        "/tracked-lol-accounts": [{label: "Main Account Overview", to: "/league-main-account"}, {label: "Edit Main Account", to: "/league-main-account/edit"}, {label: "Tracked Accounts", to: "/tracked-lol-accounts"}],
        "/settings": [{label: "General Settings", to: "/settings/general"}, {label: "Privacy Settings", to: "/settings/privacy"}],
    }

    return (
            <div className={`${styles.burgerMenu} ${isOpen ? styles.open : styles.closed}`}>
                <div className={styles.menuHeader}>
                    {isOpen && (
                        <p className={styles.pageName}>
                            {pageNames[location.pathname] ?? ""}
                        </p>
                    )}
                    {location.pathname !== "/login" && location.pathname !== "/register" && (
                        <button
                            className={styles.burgerButton}
                            onClick={toggleBurgerMenu}
                            aria-expanded={isOpen}
                            aria-label={isOpen ? "Close menu" : "Open menu"}
                            type="button"
                        >
                            <span className={styles.burgerIcon} aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </span>
                        </button>
                    )}
                </div>

                {isOpen && (
                    <nav className={styles.burgerNavLinks}>
                        {menuItems[location.pathname]?.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) =>
                                    isActive
                                        ? `${styles.burgerNavLink} ${styles.active}`
                                        : styles.burgerNavLink
                                }
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>
                )}
            </div>
    );
}

export default BurgerMenu;