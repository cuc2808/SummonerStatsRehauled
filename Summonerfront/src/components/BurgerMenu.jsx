import { matchPath, NavLink } from "react-router-dom";
import { ProfileContext } from "./ProfileContext";
import { useState, useContext } from "react";
import { useEffect } from "react";
import styles from "../styles/BurgerMenu.module.css";

const pageNames = {
    "/": "Overview",
    "/login": "Login",
    "/register": "Register",
    "/main-account": "Main Account",
    "/account-search": "Account Search",
    "/champions": "Champions",
    "/champions/tierlist": "Champions Tier List",
    "/leaderboards": "Leaderboards",
    "/community": "Community",
    "/profile": "Profile",
    "/profile/edit": "Edit profile",
    "/main-account/edit": "Customize Main",
    "/settings": "Settings",
};


function BurgerMenu({ location }) {
    const user = useContext(ProfileContext)?.user;
    const signedIn = Boolean(user?.token);
    const [isOpen, setIsOpen] = useState(!window.matchMedia("(max-width: 768px)").matches);

    const handleChange = (event) => {
        if (event.matches) {
            setIsOpen(false);
        }
    };
    
    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 768px)");
        mediaQuery.addEventListener("change", handleChange);
        return () => mediaQuery.removeEventListener("change", handleChange);
    }, []);

    const toggleBurgerMenu = () => {
        setIsOpen(!isOpen);
    };

    const menuItems = {
        "/": signedIn
        ? [
            { label: "Home", to: "/" },
            { label: "Main Account", to: "/main-account" },
            { label: "Account Search", to: "/account-search" },
        ]
        : [
            { label: "Home", to: "/" },
            { label: "Login", to: "/login" },
            { label: "Register", to: "/register" },
        ],
        "/login": [{ label: "Home", to: "/" }, { label: "Login", to: "/login" }, { label: "Register", to: "/register" }],
        "/register": [{ label: "Home", to: "/" }, { label: "Login", to: "/login" }, { label: "Register", to: "/register" }],
        "/champions": [{label: "Champion List", to: "/champions"}, {label: "Champion TierList", to: "/champions/tierlist"}],
        "/champions/tierlist": [{label: "Champion List", to: "/champions"}, {label: "Champion TierList", to: "/champions/tierlist"}],
        "/leaderboards": [{label: "Challenger Leaderboards", to: "/leaderboards/challenger"}, {label: "Friend Leaderboards", to: "/leaderboards/friends"}, {label: "Your League", to: "/leaderboards/own-league"}],
        "/community": [{label: "Forums", to: "/community/forums"}, {label: "Events", to: "/community/events"}, {label: "Guides", to: "/community/guides"}],
        "/profile": [{label: "Profile", to: "/profile"}, {label: "Edit Profile", to: "/profile/edit"}, {label: "Customize Main Account", to: "/main-account/edit"}],
        "/profile/edit": [{label: "Profile", to: "/profile"}, {label: "Edit Profile", to: "/profile/edit"}, {label: "Customize Main Account", to: "/main-account/edit"}],
        "/main-account/edit": [{label: "Profile", to: "/profile"}, {label: "Edit Profile", to: "/profile/edit"}, {label: "Customize Main Account", to: "/main-account/edit"}],
        "/main-account": [{label: "Home", to: "/"}, {label: "Main Account", to: "/main-account"}, {label: "Account Search", to: "/account-search"}],
        "/settings": [{label: "General Settings", to: "/settings"}, {label: "Privacy Settings", to: "/settings/privacy"}],
        "/account-search": [{label: "Home", to: "/"}, {label: "Main Account", to: "/main-account"}, {label: "Account Search", to: "/account-search"}],
    }

    const parentPath = ["/community", "/leaderboards", "/settings"].find(path => location.pathname.startsWith(path + "/"));

    const isAccountPage = matchPath(
        "/account/:summonerName/:summonerTag/:summonerRegion",
        location.pathname
    );
    const recentSearch = signedIn && ["/", "/main-account", "/account-search"].includes(location.pathname)
        && localStorage.getItem("recentSearch");
    if (recentSearch) {
        menuItems[location.pathname].push({label: "Recent Search", to: recentSearch});
    }

    const isChampionPage = !matchPath("/champions/tierlist", location.pathname)
        && matchPath("/champions/:championId", location.pathname);
    const guestItems = [{ label: "Home", to: "/" }, { label: "Login", to: "/login" }, { label: "Register", to: "/register" }];
    const privateMenu = isAccountPage || ["/main-account", "/account-search", "/profile", "/settings"].some(path => location.pathname === path || location.pathname.startsWith(path + "/"));
    const currentMenuItems = !signedIn && privateMenu ? guestItems : isChampionPage ? menuItems["/champions"] : isAccountPage
        ? [{label: "Home", to: "/"}, {label: "Main Account", to: "/main-account"}, {label: "Account Search", to: "/account-search"}, {label: "Recent Search", to: location.pathname}]
        : menuItems[location.pathname] || menuItems[parentPath];

    return (
            <div className={`${styles.burgerMenu} ${isOpen ? styles.open : styles.closed}`}
                 data-burger-open={isOpen}
            >
                <div className={styles.menuHeader}>
                    {isOpen && (
                        <p className={styles.pageName}>
                            {!signedIn && privateMenu ? "Account" : isChampionPage ? "Champion Details" : isAccountPage ? (signedIn ? "Recent Search" : "Account") : (pageNames[location.pathname] ?? pageNames[parentPath] ?? "")}
                        </p>
                    )}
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
                </div>

                {isOpen && (
                    <nav className={styles.burgerNavLinks}>
                        {currentMenuItems?.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end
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
