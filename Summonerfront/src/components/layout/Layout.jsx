import { Outlet, useLocation } from "react-router";
import Footer from "./Footer.jsx";
import Navbar from "./Navbar.jsx";
import BurgerMenu from "./BurgerMenu.jsx";
import ProfileProvider from "../../context/ProfileProvider.jsx";

function Layout() {
  const location = useLocation();

  return (
    <ProfileProvider>
      <Navbar />

      <div className="pageLayout">
        <BurgerMenu location={location} />
        <main className="main-window">
          <Outlet />
        </main>
      </div>

      <Footer />
    </ProfileProvider>
  );
}

export default Layout;
