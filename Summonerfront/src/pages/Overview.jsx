import GuestOverview from "./GuestOverview";

function Overview() {
  const backgroundUrl =
    "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Ahri_0.jpg";

  return (
    <div className="layer-container">
      <img
        className="layer-back"
        src={backgroundUrl}
        alt=""
        aria-hidden="true"
        style={{
          "--layer-back-width": "70%",
          "--layer-back-height": "70%",
          "--layer-back-top": "-5%",
          "--layer-back-left": "40%",
          "--layer-back-opacity": "0.5",
          "--layer-back-mask": "radial-gradient(ellipse at center, #000 30%, transparent 70%)",
        }}
      />
      <GuestOverview />
    </div>
  );
}

export default Overview;
