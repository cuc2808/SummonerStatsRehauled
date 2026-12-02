import React from "react";
import { NavLink } from "react-router-dom";
import { useState } from "react";
import { useEffect } from "react";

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
            <div className="burger-menu">
                {location.pathname !== "/login" && location.pathname !== "/register" && (
                    <button className="burger-button" onClick={toggleBurgerMenu} aria-expanded={isOpen}>
                        &#9776;
                    </button>
                )}

            {isOpen && (
                <>
                    <p>{pageNames[location.pathname] ?? ""}</p>
                    <nav className="burger-nav-links">
                        {menuItems[location.pathname]?.map((item, index) => (
                            <NavLink key={index} to={item.to}>
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>
                </>
            )}
            </div>
    );
}

export default BurgerMenu;