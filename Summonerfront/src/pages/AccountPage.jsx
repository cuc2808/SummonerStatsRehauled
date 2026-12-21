import { useContext } from "react";
import { useLocation, useParams } from "react-router-dom";
import { ProfileContext } from "../context/ProfileContext.js";
import AccountOverview from "../components/accounts/AccountOverview.jsx";

export default function AccountPage({ mainAccount, mainAccountPuuid, mainSplash }) {
  const user = useContext(ProfileContext)?.user;
  const params = useParams();
  const { pathname } = useLocation();
  const summonerName = mainAccount?.gameName ?? params.summonerName;
  const summonerTag = mainAccount?.tagLine ?? params.summonerTag;
  const summonerRegion = mainAccount?.region ?? params.summonerRegion;
  const recentSearchPath = !mainAccount && user?.token ? pathname : null;

  return (
    <AccountOverview
      key={JSON.stringify([
        summonerName,
        summonerTag,
        summonerRegion,
        mainAccountPuuid,
        recentSearchPath,
      ])}
      summonerName={summonerName}
      summonerTag={summonerTag}
      summonerRegion={summonerRegion}
      recentSearchPath={recentSearchPath}
      expectedPuuid={mainAccountPuuid}
      mainSplash={mainSplash}
    />
  );
}
