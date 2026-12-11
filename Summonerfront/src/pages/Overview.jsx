import GuestOverview from "./GuestOverview";
import UserOverview from "./UserOverview";
import styles from "../styles/Overview.module.css";
import Background from "../components/Background";

function Overview() {
  const defaultWallpaper = "Ahri_0";
  const selectedWallpaper = localStorage.getItem("user.selectedWallpaper") || defaultWallpaper;

  return (
    <div className={`layer-container ${styles.clipBackground}`}>
      {!localStorage.getItem("user") && (
        <>
          <Background imageName={defaultWallpaper} />
          <GuestOverview />
        </>
      )}
      {localStorage.getItem("user") && (
        <>
        <Background imageName={selectedWallpaper} />
        <UserOverview />
        </>
      )}
    </div>
  );
}

export default Overview;
