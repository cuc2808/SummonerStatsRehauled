import { useContext } from "react";
import { NavLink } from "react-router-dom";
import { ProfileContext } from "../../context/ProfileContext.js";
import ProfileDropdown from "./ProfileDropdown.jsx";
import logo from "../../assets/logo.svg";
import styles from "../../styles/Navbar.module.css";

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
          <NavLink className={styles.loginLink} to="/login">
            Login
          </NavLink>
        )}
      </div>
    </header>
  );
}

export default Navbar;
