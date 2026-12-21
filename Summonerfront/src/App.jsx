import { comingSoonPages } from "./config/comingSoonPages.js";
import "./styles/App.css";
import ComingSoon from "./components/common/ComingSoon.jsx";
import Admin from "./pages/Admin.jsx";
import AccountPage from "./pages/AccountPage.jsx";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Overview from "./pages/Overview.jsx";
import Champions from "./pages/Champions.jsx";
import ChampionDetail from "./pages/ChampionDetail.jsx";
import ChampionsTierList from "./pages/ChampionsTierList.jsx";
import Leaderboards from "./pages/Leaderboards.jsx";
import Community from "./pages/Community.jsx";
import Profile from "./pages/Profile.jsx";
import Settings from "./pages/Settings.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import MainAccount from "./pages/MainAccount.jsx";
import AccountSearch from "./pages/AccountSearch.jsx";
import EditProfile from "./pages/ProfileEdit.jsx";
import MainAccountEdit from "./pages/MainAccountEdit.jsx";

import Layout from "./components/layout/Layout.jsx";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Overview />} />
          <Route path="/main-account" element={<MainAccount />} />
          <Route path="/main-account/edit" element={<MainAccountEdit />} />
          <Route path="/account-search" element={<AccountSearch />} />
          <Route
            path="/account/:summonerName/:summonerTag/:summonerRegion"
            element={<AccountPage />}
          />
          <Route path="/champions" element={<Champions />} />
          <Route path="/champions/tierlist" element={<ChampionsTierList />} />
          <Route path="/champions/:championId" element={<ChampionDetail />} />
          <Route path="/leaderboards" element={<Leaderboards />} />
          <Route path="/community" element={<Community />} />
          {comingSoonPages.map(({ path, title, description }) => (
            <Route
              key={path}
              path={path}
              element={<ComingSoon title={title} description={description} />}
            />
          ))}

          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/edit" element={<EditProfile />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<h1>404 – Siden blev ikke fundet</h1>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
