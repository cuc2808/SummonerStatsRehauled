import GuestOverview from "./GuestOverview";
import UserOverview from "./UserOverview";
import styles from "../styles/Overview.module.css";
import Background from "../components/Background";
import { useContext } from "react";
import { ProfileContext } from "../components/ProfileContext";

function Overview() {
  const defaultWallpaper = "Ahri_0";
  const isLoggedIn = Boolean(localStorage.getItem("user"));
  const { splash } = useContext(ProfileContext);
  const selectedWallpaper = splash
    ? `${splash.championId}_${splash.num}`
    : localStorage.getItem("user.selectedWallpaper") || defaultWallpaper;

  return (
    <div className={`layer-container ${styles.clipBackground} ${isLoggedIn ? styles.userOverview : ""}`}>
      {!isLoggedIn && (
        <>
          <Background imageName={defaultWallpaper} height="70vh" />
          <GuestOverview />
        </>
      )}
      {isLoggedIn && (
        <>
        <Background imageName={selectedWallpaper} opacity="0.85" height="70vh" positionTop="-7vh"  />
        <UserOverview />
        </>
      )}
    </div>
  );
}

export default Overview;
