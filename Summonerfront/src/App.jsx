import './styles/App.css'
import ComingSoon from "./components/ComingSoon";
import Admin from './pages/Admin';
import AccountPage from "./pages/AccountPage";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Overview from "./pages/Overview";
import Champions from "./pages/Champions";
import ChampionDetail from "./pages/ChampionDetail";
import ChampionsTierList from "./pages/ChampionsTierList";
import Leaderboards from "./pages/Leaderboards";
import Community from "./pages/Community";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import Register from "./pages/Register";
import MainAccount from "./pages/MainAccount";
import AccountSearch from "./pages/AccountSearch";
import EditProfile from "./pages/ProfileEdit";
import MainAccountEdit from "./pages/MainAccountEdit";

import Layout from "./components/Layout";

function App() {

  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Overview />} />
            <Route path="/main-account" element={<MainAccount />} />
            <Route path="/main-account/edit" element={<MainAccountEdit />} />
            <Route path="/account-search" element={<AccountSearch />} />
            <Route path="/account/:summonerName/:summonerTag/:summonerRegion" element={<AccountPage />} />
            <Route path="/champions" element={<Champions />} />
            <Route path="/champions/tierlist" element={<ChampionsTierList />} />
            <Route path="/champions/:championId" element={<ChampionDetail />} />
            <Route path="/leaderboards" element={<Leaderboards />} />
            <Route path="/community" element={<Community />} />
            <Route path="/community/forums" element={<ComingSoon title="Forums" description="Player discussions and shared experiences are on the way." />} />
            <Route path="/community/events" element={<ComingSoon title="Events" description="Discover community events and opportunities to play together." />} />
            <Route path="/community/guides" element={<ComingSoon title="Guides" description="Champion guides and gameplay advice are on the way." />} />
            <Route path="/leaderboards/challenger" element={<ComingSoon title="Challenger leaderboards" description="Explore the highest ranked players when this feature becomes available." />} />
            <Route path="/leaderboards/friends" element={<ComingSoon title="Friend leaderboards" description="Compare your progress with friends." />} />
            <Route path="/leaderboards/own-league" element={<ComingSoon title="Your league" description="Explore players competing in your league." />} />
            <Route path="/settings/privacy" element={<ComingSoon title="Privacy settings" description="Additional privacy preferences are under development." />} />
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
    </>
  )
}

export default App
