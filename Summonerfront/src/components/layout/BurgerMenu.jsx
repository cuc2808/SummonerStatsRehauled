import { NavLink } from "react-router-dom";
import { useState, useContext, useEffect } from "react";
import { ProfileContext } from "../../context/ProfileContext.js";
import { getNavigation } from "../../config/navigation.js";
import styles from "../../styles/BurgerMenu.module.css";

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

  const recentSearch = signedIn ? localStorage.getItem("recentSearch") : null;
  const { title, items } = getNavigation(location.pathname, signedIn, recentSearch);

  return (
    <div
      className={`${styles.burgerMenu} ${isOpen ? styles.open : styles.closed}`}
      data-burger-open={isOpen}
    >
      <div className={styles.menuHeader}>
        {isOpen && <p className={styles.pageName}>{title}</p>}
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
          {items.map((item) => (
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
