import GuestOverview from "./GuestOverview.jsx";
import UserOverview from "./UserOverview.jsx";
import styles from "../styles/Overview.module.css";
import Background from "../components/common/Background.jsx";
import { useContext } from "react";
import { ProfileContext } from "../context/ProfileContext.js";

function Overview() {
  const defaultWallpaper = "Ahri_0";
  const { user, splash } = useContext(ProfileContext);
  const isLoggedIn = Boolean(user?.token);
  const selectedWallpaper = splash
    ? `${splash.championId}_${splash.num}`
    : localStorage.getItem("user.selectedWallpaper") || defaultWallpaper;

  return (
    <div
      className={`layer-container ${styles.clipBackground} ${isLoggedIn ? styles.userOverview : ""}`}
    >
      {!isLoggedIn && (
        <>
          <Background imageName={defaultWallpaper} height="70vh" />
          <GuestOverview />
        </>
      )}
      {isLoggedIn && (
        <>
          <Background
            imageName={selectedWallpaper}
            opacity="0.85"
            height="70vh"
            positionTop="-7vh"
          />
          <UserOverview />
        </>
      )}
    </div>
  );
}

export default Overview;
