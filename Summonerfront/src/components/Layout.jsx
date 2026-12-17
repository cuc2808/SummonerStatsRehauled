import { Outlet, useLocation, useNavigate, NavLink } from "react-router";
import Navbar from "./Navbar";
import BurgerMenu from "./BurgerMenu";
import ProfileProvider from "./ProfileProvider";

function Layout() {
const location = useLocation();

    return (
        <ProfileProvider>
            <Navbar/>

            <div className="pageLayout">
                <BurgerMenu location={ location }/>
                <main className="main-window">
                    <Outlet />
                </main>
            </div>


            <footer>This is a footer</footer>
        </ProfileProvider>
    );

}

export default Layout;