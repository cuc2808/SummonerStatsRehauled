import './styles/App.css'
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Overview from "./pages/Overview";
import Champions from "./pages/Champions";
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
            <Route path="/champions" element={<Champions />} />
            <Route path="/champions/tierlist" element={<ChampionsTierList />} />
            <Route path="/leaderboards" element={<Leaderboards />} />
            <Route path="/community" element={<Community />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/edit" element={<EditProfile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </>
  )
}

export default App
