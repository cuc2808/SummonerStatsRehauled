import { Outlet, useLocation } from "react-router";
import Footer from "./Footer";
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


            <Footer />
        </ProfileProvider>
    );

}

export default Layout;
