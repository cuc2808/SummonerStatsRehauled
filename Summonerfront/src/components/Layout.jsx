import { Outlet, useLocation, useNavigate, NavLink } from "react-router";
import Navbar from "./Navbar";
import BurgerMenu from "./BurgerMenu";

function Layout() {
const location = useLocation();

    return (
        <>
            <Navbar/>

            <div className="pageLayout">
                <BurgerMenu location={ location }/>
                <main className="main-window">
                    <Outlet />
                </main>
            </div>


            <footer>This is a footer</footer>
        </>
    );

}

export default Layout;