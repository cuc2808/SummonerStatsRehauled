import { Outlet, useLocation, useNavigate, NavLink } from "react-router";
import Navbar from "./Navbar";
import BurgerMenu from "./BurgerMenu";

function Layout() {
const location = useLocation();

    return (
        <>
            <Navbar/>

            <BurgerMenu location={ location }/>

                <div className="main-window">
                    <Outlet />
                </div>

            <footer>This is a footer</footer>
        </>
    );

}

export default Layout;